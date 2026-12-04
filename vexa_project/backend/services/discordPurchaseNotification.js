'use strict'

const config = require('../config/appConfig')
const Order = require('../models/Order')
const User = require('../models/User')
const Product = require('../models/Product')

const DISCORD_API = 'https://discord.com/api/v10'
const CLAIM_TTL_MS = 5 * 60 * 1000
const DISCORD_ID = /^\d{17,20}$/
const INVITE_URL = /^https:\/\/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/

function text(value, fallback = 'Belirtilmedi', max = 180) {
  const result = String(value == null ? '' : value).trim()
  return (result || fallback).slice(0, max)
}

function absoluteImageUrl(value) {
  if (!value) return ''
  try {
    const url = new URL(value, `${config.siteUrl}/`)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : ''
  } catch (_) {
    return ''
  }
}

function fieldValue(order, key) {
  const field = (order.fields || []).find((item) => item && item.key === key && !item.secret)
  return field && typeof field.value === 'string' ? field.value.trim() : ''
}

async function resolveProductImage(order) {
  // Prefer the immutable image snapshot stored with the order; older orders may not have it.
  let image = absoluteImageUrl(order.productImage)
  if (!image && order.productSlug) {
    const product = await Product.findOne({ slug: order.productSlug }).select('images').lean()
    image = absoluteImageUrl(product && Array.isArray(product.images) ? product.images[0] : '')
  }
  return image
}

async function sendDeliveredPurchaseNotification(orderNo) {
  const { token, channelId } = config.discordPurchase
  if (!token || !channelId) {
    console.warn('[discord-purchase] DISCORD_BOT_TOKEN veya DISCORD_PURCHASE_CHANNEL_ID ayarlı değil; bildirim atlandı.')
    return false
  }

  const now = new Date()
  const staleClaim = new Date(now.getTime() - CLAIM_TTL_MS)
  // Keep the existing atomic claim so concurrent admin updates cannot send duplicate notices.
  const order = await Order.findOneAndUpdate(
    {
      orderNo,
      status: 'teslim-edildi',
      discordPurchaseNotifiedAt: null,
      $or: [
        { discordPurchaseNotificationClaimedAt: null },
        { discordPurchaseNotificationClaimedAt: { $lt: staleClaim } },
      ],
    },
    { $set: { discordPurchaseNotificationClaimedAt: now } },
    { new: true }
  )
  if (!order) return false

  try {
    const user = order.user
      ? await User.findById(order.user).select('discordId').lean()
      : null
    const discordId = user && DISCORD_ID.test(String(user.discordId || '')) ? String(user.discordId) : ''
    const invite = fieldValue(order, 'serverInvite')
    const serverId = fieldValue(order, 'discordServerId')
    const serverUrl = INVITE_URL.test(invite)
      ? invite
      : (DISCORD_ID.test(serverId) ? `https://discord.com/channels/${serverId}` : '')

    const customerName = text(order.customer && order.customer.name)
    const discordName = text(order.customer && order.customer.discord)
    const productName = text(order.productName, 'Ürün')
    const months = Number(order.termMonths)
    const term = months > 1 ? `${months} Ay` : (months === 1 ? '1 Ay' : text(order.delivery, 'Tek seferlik', 60))
    const amountValue = Number(order.price)
    const amount = `${Number.isFinite(amountValue) ? amountValue.toLocaleString('tr-TR') : '0'} ${order.currency === 'TRY' ? 'TL' : text(order.currency, '', 12)}`.trim()

    // Real, readable section rows rather than empty spacer fields. This produces a clear
    // Kateshi-style hierarchy while keeping the embed within Discord's field limits.
    const fields = [
      {
        name: '📋  SİPARİŞ DETAYLARI',
        value: `**Sipariş No**\n\`${text(order.orderNo, '-', 80)}\`\n\n**İşlem Türü**\n🛒 SATIN ALIM`,
        inline: false,
      },
      {
        name: '👤  MÜŞTERİ BİLGİLERİ',
        value: `**Müşteri**\n${customerName}\n\n**Discord**\n${discordName}`,
        inline: true,
      },
      {
        name: '🔗  HESAP',
        value: discordId ? `[Discord profilini aç](https://discord.com/users/${discordId})` : 'Discord hesabı bağlı değil',
        inline: true,
      },
      {
        name: '📦  ÜRÜN DETAYLARI',
        value: `**Ürün**\n${productName}\n\n**Süre**\n⏳ ${term}\n\n**Tutar**\n💰 **${amount}**\n\n**Durum**\n✅ TESLİM EDİLDİ`,
        inline: false,
      },
    ]

    const productImage = await resolveProductImage(order)
    const embed = {
      author: {
        name: 'VEXSTAR  /  SATIN ALIM SİSTEMİ',
        url: config.siteUrl,
      },
      title: '🎉 Yeni Sipariş Başarıyla Teslim Edildi',
      url: config.siteUrl,
      description: 'Sipariş teslimat işlemi başarıyla tamamlandı. Aşağıda siparişin tüm detaylarını bulabilirsiniz.',
      color: 0x7650E8,
      fields,
      footer: { text: 'VEXSTAR DEVELOPMENT  •  vexstar.com.tr' },
      timestamp: new Date().toISOString(),
    }
    if (productImage) embed.image = { url: productImage }

    const buttons = []
    if (discordId) {
      buttons.push({ type: 2, style: 5, label: 'Müşteri Profilini Aç', url: `https://discord.com/users/${discordId}` })
    }
    if (serverUrl) {
      buttons.push({ type: 2, style: 5, label: 'Sunucuya Git', url: serverUrl })
    }

    const payload = { embeds: [embed], allowed_mentions: { parse: [] } }
    if (buttons.length) payload.components = [{ type: 1, components: buttons }]

    const response = await fetch(`${DISCORD_API}/channels/${encodeURIComponent(channelId)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(`Discord API ${response.status}: ${data.message || 'Mesaj gönderilemedi'}`)

    await Order.updateOne(
      { _id: order._id, discordPurchaseNotifiedAt: null },
      {
        $set: { discordPurchaseNotifiedAt: new Date(), discordPurchaseMessageId: data.id || '' },
        $unset: { discordPurchaseNotificationClaimedAt: 1 },
      }
    )
    console.log(`[discord-purchase] ${order.orderNo} teslimat bildirimi gönderildi.`)
    return true
  } catch (err) {
    await Order.updateOne(
      { _id: order._id, discordPurchaseNotifiedAt: null },
      { $unset: { discordPurchaseNotificationClaimedAt: 1 } }
    ).catch(() => {})
    console.error(`[discord-purchase] ${order.orderNo} bildirimi gönderilemedi:`, err.message)
    return false
  }
}

module.exports = { sendDeliveredPurchaseNotification }
