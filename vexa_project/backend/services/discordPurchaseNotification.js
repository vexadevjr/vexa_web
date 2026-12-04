'use strict'

const config = require('../config/appConfig')
const Order = require('../models/Order')
const User = require('../models/User')
const Product = require('../models/Product')

const DISCORD_API = 'https://discord.com'
const CLAIM_TTL_MS = 5 * 60 * 1000
const DISCORD_ID = /^\d{17,20}$/
const INVITE_URL = /^https:\/\/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/
const IS_COMPONENTS_V2 = 1 << 15 // 32768 - Modern kart ve satır içi butonlar için zorunlu bayrak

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
  let image = absoluteImageUrl(order.productImage)
  if (!image && order.productSlug) {
    const product = await Product.findOne({ slug: order.productSlug }).select('images').lean()
    image = absoluteImageUrl(product && Array.isArray(product.images) ? product.images[0] : '')
  }
  return image
}

// 3. görseldeki gibi gri çerçeveli alt başlık kutusu oluşturur
function sectionBanner(title) {
  return {
    type: 17, // Container
    components: [
      {
        type: 10, // Text Display
        content: `**${title}**`
      }
    ]
  }
}

async function sendDeliveredPurchaseNotification(orderNo) {
  const { token, channelId } = config.discordPurchase
  if (!token || !channelId) {
    console.warn('[discord-purchase] DISCORD_BOT_TOKEN veya DISCORD_PURCHASE_CHANNEL_ID ayarlı değil; bildirim atlandı.')
    return false
  }

  const now = new Date()
  const staleClaim = new Date(now.getTime() - CLAIM_TTL_MS)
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
      : (DISCORD_ID.test(serverId) ? `https://discord.com{serverId}` : '')

    const customerName = text(order.customer && order.customer.name)
    const productName = text(order.productName, 'Ürün')
    const months = Number(order.termMonths)
    const term = months > 1 ? `${months} Ay` : (months === 1 ? '1 Ay' : text(order.delivery, 'Tek seferlik', 60))
    const amountValue = Number(order.price)
    const amount = `${Number.isFinite(amountValue) ? amountValue.toLocaleString('tr-TR') : '0'} ${order.currency === 'TRY' ? 'TL' : text(order.currency, '', 12)}`.trim()
    const productImage = await resolveProductImage(order)

    // Marka logonuzun URL'sini buraya ekleyebilirsiniz (Sağ üst köşe küçük görseli)
    const brandThumbnail = absoluteImageUrl('/images/logo.png') || productImage

    const containerComponents = []

    // 1. ÜST BAŞLIK ALANI (Sağda marka logosu ile)
    if (brandThumbnail) {
      containerComponents.push({
        type: 9, // Section (Metin + Sağda Thumbnail)
        components: [
          {
            type: 10,
            content: '## Vexstar | Satın Alım Sistemi\n🎉 Yeni bir ürün başarıyla teslim edildi!'
          }
        ],
        accessory: {
          type: 11, // Thumbnail
          media: { url: brandThumbnail }
        }
      })
    } else {
      containerComponents.push({
        type: 10,
        content: '## Vexstar | Satın Alım Sistemi\n🎉 Yeni bir ürün başarıyla teslim edildi!'
      })
    }

    // 2. SİPARİŞ DETAYLARI BÖLÜMÜ
    containerComponents.push(sectionBanner('📋  Sipariş Detayları'))

    // Sipariş No + Sağda Kopyalanabilir/Görsel Buton
    containerComponents.push({
      type: 9, // Section
      components: [{ type: 10, content: '🔗 **Sipariş No:**' }],
      accessory: {
        type: 2, // Button
        style: 2, // Gri (Secondary)
        custom_id: `copy_order_${order.orderNo}`,
        label: text(order.orderNo, '-', 40)
      }
    })

    // İşlem Türü + Sağda Yeşil Durum Butonu
    containerComponents.push({
      type: 9,
      components: [{ type: 10, content: '🛒 **İşlem Türü:**' }],
      accessory: {
        type: 2,
        style: 3, // Yeşil (Success)
        custom_id: `status_delivered_${order.orderNo}`,
        label: 'SATIN ALIM • TESLİM EDİLDİ'
      }
    })

    // 3. MÜŞTERİ BİLGİLERİ BÖLÜMÜ
    containerComponents.push(sectionBanner('👤  Müşteri Bilgileri'))

    // Müşteri Adı + Sağda Profile Git Butonu (Link varsa)
    if (discordId) {
      containerComponents.push({
        type: 9,
        components: [
          {
            type: 10,
            content: `👑 **Müşteri:**\n🆔 **ID:** \`${discordId}\``
          }
        ],
        accessory: {
          type: 2,
          style: 5, // Link Butonu
          label: customerName.slice(0, 30),
          url: `https://discord.com{discordId}`
        }
      })
    } else {
      containerComponents.push({
        type: 10,
        content: `👑 **Müşteri:** \`${customerName}\``
      })
    }

    // Sunucu Satırı + Sağda Sunucuya Git Butonu (Link varsa)
    if (serverUrl) {
      containerComponents.push({
        type: 9,
        components: [{ type: 10, content: '🌐 **Sunucu:**' }],
        accessory: {
          type: 2,
          style: 5, // Link Butonu
          label: 'Sunucuya Git',
          url: serverUrl
        }
      })
    }

    // 4. ÜRÜN DETAYLARI BÖLÜMÜ
    containerComponents.push(sectionBanner('📦  Ürün Detayları'))

    containerComponents.push({
      type: 10,
      content: [
        `🛠️ **Paket:** \`${productName}\``,
        `⏳ **Süre:** \`${term}\``,
        `💰 **Tutar:** \`${amount}\``
      ].join('\n')
    })

    // 5. ALT BÜYÜK ÜRÜN GÖRSELİ (Media Gallery)
    if (productImage) {
      containerComponents.push({
        type: 12, // Media Gallery
        items: [{ media: { url: productImage } }]
      })
    }

    // 6. ALT BİLGİ (Footer)
    containerComponents.push(
      { type: 14, spacing: 1 }, // İnce ayırıcı çizgi (Separator)
      {
        type: 10,
        content: '-# VEXSTAR DEVELOPMENT • vexstar.com.tr'
      }
    )

    const payload = {
      flags: IS_COMPONENTS_V2, // Modern V2 arayüzünü aktif eder
      components: [
        {
          type: 17, // Ana Dış Kart (Container)
          accent_color: 0x7650E8, // Vexstar Moru sol şerit
          components: containerComponents
        }
      ],
      allowed_mentions: { parse: [] }
    }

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
