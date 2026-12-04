'use strict'

const config = require('../config/appConfig')
const User = require('../models/User')
const Product = require('../models/Product')

const DISCORD_API = 'https://discord.com'
const DISCORD_ID = /^\d{17,20}$/
const INVITE_URL = /^https:\/\/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/
const IS_COMPONENTS_V2 = 1 << 15 // 32768 - Modern kart ve satır içi butonlar için zorunlu bayrak

const safe = (value, max = 180) =>
  String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max) || 'Belirtilmedi'

const money = (value) =>
  `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(value) || 0)} TL`

function absoluteImageUrl(value) {
  if (!value) return ''
  try {
    const base = config.publicUrl || config.siteUrl || 'https://vexstar.com.tr'
    const url = new URL(value, `${base.replace(/\/$/, '')}/`)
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

// 3. görseldeki gibi koyu çerçeveli bölüm başlıkları oluşturur
function sectionBanner(title) {
  return {
    type: 17, // Container
    components: [
      {
        type: 10, // Text Display
        content: `**${title}**`,
      },
    ],
  }
}

// Sends order-delivery notifications using Discord Components V2
async function sendOrderDelivered(order) {
  const token = config.discordBot && config.discordBot.token
  const channelId = config.discordBot && config.discordBot.orderChannelId
  if (!token || !DISCORD_ID.test(String(channelId || ''))) {
    console.warn('[discord:orders] skipped: DISCORD_BOT_TOKEN or DISCORD_ORDER_CHANNEL_ID is not configured')
    return false
  }

  // Müşterinin Discord ID'sini bul
  const user = order.user ? await User.findById(order.user).select('discordId').lean() : null
  const discordId = user && DISCORD_ID.test(String(user.discordId || '')) ? String(user.discordId) : ''

  // Sipariş formundan sunucu davet linki veya ID'sini çek
  const invite = fieldValue(order, 'serverInvite')
  const serverId = fieldValue(order, 'discordServerId')
  const serverUrl = INVITE_URL.test(invite)
    ? invite
    : DISCORD_ID.test(serverId)
      ? `https://discord.com{serverId}`
      : ''

  const customer = order.customer || {}
  const customerName = safe(customer.name, 80)
  const discordHandle = safe(customer.discord, 80)
  const productName = safe(order.productName, 120)
  const months = Math.max(1, Number(order.termMonths) || 1)
  const term = `${months} Ay`
  const amount = money(order.price)

  const productImage = await resolveProductImage(order)
  // Sağ üst köşedeki marka logosu (public/vexstar-logo.png)
  const brandLogo = absoluteImageUrl('/vexstar-logo.png')

  const containerComponents = []

  // 1. ÜST BAŞLIK + SAĞ ÜST MARKA LOGOSU
  if (brandLogo) {
    containerComponents.push({
      type: 9, // Section
      components: [
        {
          type: 10,
          content: '## Vexstar | Satın Alım Sistemi\n🎉 Yeni bir ürün başarıyla teslim edildi!',
        },
      ],
      accessory: {
        type: 11, // Thumbnail
        media: { url: brandLogo },
      },
    })
  } else {
    containerComponents.push({
      type: 10,
      content: '## Vexstar | Satın Alım Sistemi\n🎉 Yeni bir ürün başarıyla teslim edildi!',
    })
  }

  // 2. SİPARİŞ DETAYLARI
  containerComponents.push(sectionBanner('📋  Sipariş Detayları'))

  containerComponents.push({
    type: 9,
    components: [{ type: 10, content: '🔗 **Sipariş No:**' }],
    accessory: {
      type: 2,
      style: 2, // Gri Buton
      custom_id: `order_no_${safe(order.orderNo, 40)}`,
      label: safe(order.orderNo, 40),
    },
  })

  containerComponents.push({
    type: 9,
    components: [{ type: 10, content: '🛒 **İşlem Türü:**' }],
    accessory: {
      type: 2,
      style: 3, // Yeşil Buton
      custom_id: `order_status_${safe(order.orderNo, 40)}`,
      label: 'SATIN ALIM • TESLİM EDİLDİ',
    },
  })

  // 3. MÜŞTERİ BİLGİLERİ
  containerComponents.push(sectionBanner('👤  Müşteri Bilgileri'))

  if (discordId) {
    containerComponents.push({
      type: 9,
      components: [
        {
          type: 10,
          content: `👑 **Müşteri:** \`${customerName}\`\n🆔 **ID:** \`${discordId}\``,
        },
      ],
      accessory: {
        type: 2,
        style: 5, // Link Butonu
        label: discordHandle !== 'Belirtilmedi' ? discordHandle.slice(0, 30) : 'Profili Aç',
        url: `https://discord.com{discordId}`,
      },
    })
  } else {
    containerComponents.push({
      type: 10,
      content: `👑 **Müşteri:** \`${customerName}\`\n💬 **Discord:** \`${discordHandle}\``,
    })
  }

  if (serverUrl) {
    containerComponents.push({
      type: 9,
      components: [{ type: 10, content: '🌐 **Sunucu:**' }],
      accessory: {
        type: 2,
        style: 5, // Link Butonu
        label: 'Sunucuya Git',
        url: serverUrl,
      },
    })
  }

  // 4. ÜRÜN DETAYLARI
  containerComponents.push(sectionBanner('📦  Ürün Detayları'))

  containerComponents.push({
    type: 10,
    content: [
      `🛠️ **Paket:** \`${productName}\``,
      `⏳ **Süre:** \`${term}\``,
      `💰 **Tutar:** \`${amount}\``,
    ].join('\n'),
  })

  // 5. ALT BÜYÜK ÜRÜN GÖRSELİ
  if (productImage) {
    containerComponents.push({
      type: 12, // Media Gallery
      items: [{ media: { url: productImage } }],
    })
  }

  // 6. ALT BİLGİ (Footer)
  containerComponents.push(
    { type: 14, spacing: 1 }, // İnce ayırıcı çizgi
    {
      type: 10,
      content: '-# VEXSTAR DEVELOPMENT • vexstar.com.tr',
    }
  )

  const payload = {
    flags: IS_COMPONENTS_V2,
    components: [
      {
        type: 17, // Ana Dış Kart
        accent_color: 0x8b5cf6, // Vexstar Moru
        components: containerComponents,
      },
    ],
    allowed_mentions: { parse: [] },
  }

  const response = await fetch(`${DISCORD_API}/channels/${channelId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Discord API ${response.status}: ${safe(detail, 300)}`)
  }
  return true
}

module.exports = { sendOrderDelivered }
