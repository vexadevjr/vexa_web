'use strict'

const crypto = require('crypto')
const router = require('express').Router()
const Order = require('../models/Order')
const requireDb = require('../middleware/requireDb')
const { requireAuth } = require('../middleware/auth')
const live = require('../utils/live')

const SHOPIER_API = 'https://api.shopier.com/v1'
const MAX_ORDERS_PER_PAYMENT = 30

function shopierHeaders() {
  return {
    Authorization: `Bearer ${process.env.SHOPIER_PAT}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
}

async function readShopierResponse(response) {
  const text = await response.text()
  let data = {}
  if (text) {
    try {
      data = JSON.parse(text)
    } catch (err) {
      throw new Error('Shopier geçerli bir JSON yanıtı döndürmedi.')
    }
  }
  if (!response.ok) {
    const message = data && (data.message || data.error || data.detail)
    throw new Error(typeof message === 'string' ? message : `Shopier API isteği başarısız oldu (HTTP ${response.status}).`)
  }
  return data
}

async function shopierRequest(url, options) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(url, { ...options, signal: controller.signal })
    return await readShopierResponse(response)
  } finally {
    clearTimeout(timeout)
  }
}

async function deleteShopierProduct(productId) {
  if (!productId || !process.env.SHOPIER_PAT) return
  try {
    await shopierRequest(`${SHOPIER_API}/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      headers: shopierHeaders(),
    })
  } catch (err) {
    // Cleanup is best-effort. A failed deletion must not undo a confirmed payment.
    console.warn(`[Shopier] Geçici ürün silinemedi (${productId}): ${err.message}`)
  }
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ''))
  const b = Buffer.from(String(right || ''))
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b)
}

function verifyWebhookSignature(req) {
  const secret = process.env.SHOPIER_WEBHOOK_SECRET
  const signatureHeader = req.get('shopier-signature')
  if (!secret || !signatureHeader || !req.rawBody) return false

  const signature = String(signatureHeader).trim().replace(/^sha256=/i, '')
  const digest = crypto.createHmac('sha256', secret).update(req.rawBody).digest()
  const expectedHex = digest.toString('hex')
  const expectedBase64 = digest.toString('base64')
  const expectedBase64Url = digest.toString('base64url')

  return safeEqual(signature.toLowerCase(), expectedHex) ||
    safeEqual(signature, expectedBase64) ||
    safeEqual(signature, expectedBase64Url)
}

function collectProductIds(value, found = new Set()) {
  if (!value || typeof value !== 'object') return found

  const add = (candidate) => {
    if (candidate !== undefined && candidate !== null && String(candidate).trim()) {
      found.add(String(candidate).trim())
    }
  }

  add(value.productId)
  add(value.product_id)
  add(value.productid)
  add(value.productID)

  if (value.product && typeof value.product === 'object') {
    add(value.product.id)
    add(value.product.productId)
  }

  if (Array.isArray(value.lineItems)) {
    value.lineItems.forEach((item) => collectProductIds(item, found))
  }
  if (Array.isArray(value.items)) {
    value.items.forEach((item) => collectProductIds(item, found))
  }
  if (Array.isArray(value.line_items)) {
    value.line_items.forEach((item) => collectProductIds(item, found))
  }
  if (value.data && typeof value.data === 'object') {
    collectProductIds(value.data, found)
  }
  if (value.order && typeof value.order === 'object') {
    collectProductIds(value.order, found)
  }

  return found
}

// Create one private Shopier product for the selected, already-created local orders.
// The authoritative amounts are read only from Order documents, never from the browser.
router.post('/create-link', requireDb, requireAuth, async (req, res) => {
  let unlinkedProductId = ''
  try {
    if (!process.env.SHOPIER_PAT) {
      return res.status(503).json({ ok: false, message: 'Shopier ödeme hizmeti şu anda yapılandırılmamış. Siparişleriniz bekliyor durumunda kaydedildi; lütfen daha sonra tekrar deneyin.' })
    }

    const rawOrderNos = req.body && req.body.orderNos
    if (!Array.isArray(rawOrderNos) || rawOrderNos.length < 1 || rawOrderNos.length > MAX_ORDERS_PER_PAYMENT) {
      return res.status(400).json({ ok: false, message: 'Ödeme için geçerli sipariş numaraları gönderilmelidir.' })
    }

    const orderNos = [...new Set(rawOrderNos
      .filter((value) => typeof value === 'string')
      .map((value) => value.trim().toUpperCase())
      .filter((value) => value.length > 0))]

    if (!orderNos.length || orderNos.length !== rawOrderNos.length) {
      return res.status(400).json({ ok: false, message: 'Sipariş numaraları geçersiz veya tekrarlı.' })
    }

    const orders = await Order.find({
      orderNo: { $in: orderNos },
      user: req.auth.sub,
    })

    if (orders.length !== orderNos.length) {
      return res.status(404).json({ ok: false, message: 'Siparişlerden biri bulunamadı veya hesabınıza ait değil.' })
    }

    if (orders.some((order) => order.paymentStatus !== 'bekliyor' || order.status === 'iptal')) {
      return res.status(409).json({ ok: false, message: 'Yalnızca iptal edilmemiş ve ödemesi bekleyen siparişler için ödeme bağlantısı oluşturulabilir.' })
    }

    if (orders.some((order) => String(order.currency || 'TRY').toUpperCase() !== 'TRY')) {
      return res.status(400).json({ ok: false, message: 'Shopier bağlantısı yalnızca TRY para birimindeki siparişler için oluşturulabilir.' })
    }

    const total = Math.round(orders.reduce((sum, order) => sum + Number(order.price || 0), 0) * 100) / 100
    if (!Number.isFinite(total) || total <= 0) {
      return res.status(400).json({ ok: false, message: 'Sipariş toplamı geçersiz.' })
    }

    const title = orders.length === 1
      ? `Vexstar - ${orders[0].productName}`.slice(0, 120)
      : `Vexstar - ${orders.length} sipariş`.slice(0, 120)
    const description = `Vexstar siparişleri: ${orders.map((order) => order.orderNo).join(', ')}`.slice(0, 500)

    // Shopier REST API requires priceData, media and shippingPayer fields.
    // For digital/custom listings, the product is hidden from the public storefront.
    
    // Shopier REST API requires priceData, media and shippingPayer fields.
    // For digital/custom listings, the product is hidden from the public storefront.
    const payload = {
      title,
      description,
      type: 'digital',
      media: [
      {
      type: 'image',
      url: 'https://vexstar.com.tr/og-image.jpg',
      placement: 1,
        },
      ],
      priceData: {
        currency: 'TRY',
        price: total.toFixed(2),
      },
      stockQuantity: 1,
      shippingPayer: 'sellerPays',
      customListing: true,
    }

    const responseData = await shopierRequest(`${SHOPIER_API}/products`, {
      method: 'POST',
      headers: shopierHeaders(),
      body: JSON.stringify(payload),
    })

    const product = responseData && responseData.data ? responseData.data : responseData
    const productId = product && product.id != null ? String(product.id) : ''
    unlinkedProductId = productId
    const paymentUrl = product && product.url

    if (!productId || typeof paymentUrl !== 'string' || !/^https:\/\/(www\.)?shopier\.com\//i.test(paymentUrl)) {
      if (productId) await deleteShopierProduct(productId)
      throw new Error('Shopier ürün yanıtında geçerli ürün numarası veya ödeme bağlantısı bulunamadı.')
    }

    const oldProductIds = [...new Set(orders.map((order) => order.shopierProductId).filter(Boolean))]
    const updateResult = await Order.updateMany(
      { _id: { $in: orders.map((order) => order._id) }, user: req.auth.sub, paymentStatus: 'bekliyor' },
      { $set: { shopierProductId: productId } }
    )
    if (updateResult.modifiedCount !== orders.length) {
      throw new Error('Siparişlerin ödeme bağlantısı kaydedilemedi.')
    }
    unlinkedProductId = ''

    // A previous failed/retried checkout link is no longer needed.
    for (const oldId of oldProductIds) {
      if (oldId !== productId) await deleteShopierProduct(oldId)
    }

    return res.json({ ok: true, paymentUrl })
  } catch (err) {
    if (unlinkedProductId) await deleteShopierProduct(unlinkedProductId)
    console.error('[Shopier] Ödeme bağlantısı oluşturulamadı:', err.message)
    return res.status(502).json({
      ok: false,
      message: 'Shopier ödeme bağlantısı şu anda oluşturulamadı. Siparişleriniz bekliyor durumunda kaydedildi; lütfen tekrar deneyin.',
    })
  }
})

// Shopier sends this server-to-server notification after the order event.
// Signature validation uses the original raw JSON bytes captured by express.json's verify hook.
router.post('/webhook', requireDb, async (req, res) => {
  try {
    if (!verifyWebhookSignature(req)) {
      return res.status(401).json({ ok: false, message: 'Geçersiz Shopier webhook imzası.' })
    }

    const event = String(
      req.get('shopier-event') ||
      req.get('x-shopier-event') ||
      req.body?.event ||
      req.body?.type ||
      req.body?.eventType ||
      ''
    ).toLowerCase()

    if (event !== 'order.created') {
      return res.status(200).json({ ok: true, ignored: true })
    }

    const payload = req.body && (req.body.data || req.body.order || req.body)
    const productIds = [...collectProductIds(payload)]
    if (!productIds.length) {
      console.warn('[Shopier] order.created webhook içinde ürün kimliği bulunamadı.')
      return res.status(200).json({ ok: true, matched: 0 })
    }

    const linkedOrders = await Order.find({
      shopierProductId: { $in: productIds },
      paymentStatus: { $ne: 'odendi' },
    }).select('_id orderNo user productName customer shopierProductId')

    const paidAt = new Date()
    const paidOrders = []

    for (const order of linkedOrders) {
      const updated = await Order.findOneAndUpdate(
        { _id: order._id, paymentStatus: { $ne: 'odendi' } },
        { $set: { paymentStatus: 'odendi', paidAt } },
        { new: true }
      )
      if (updated) paidOrders.push(updated)
    }

    for (const order of paidOrders) {
      live.toAdmin('order', {
        action: 'payment',
        id: order.orderNo,
        label: `${order.productName} · ${order.customer.name}`,
        status: 'odendi',
      })
      live.toUser(order.user, 'order', {
        action: 'payment',
        id: order.orderNo,
        label: order.productName,
        status: 'odendi',
      })
    }

    // Delete each temporary Shopier product once its linked local orders are marked paid.
    const paidProductIds = [...new Set(paidOrders.map((order) => order.shopierProductId).filter(Boolean))]
    for (const productId of paidProductIds) {
      await deleteShopierProduct(productId)
    }

    return res.status(200).json({ ok: true, matched: paidOrders.length })
  } catch (err) {
    console.error('[Shopier] Webhook işlenemedi:', err.message)
    return res.status(500).json({ ok: false, message: 'Webhook işlenemedi.' })
  }
})

module.exports = router
