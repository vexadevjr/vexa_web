'use strict'

const config = require('../config/appConfig')

const DISCORD_API = 'https://discord.com'
const DISCORD_ID = /^\d{17,20}$/
const INVITE_URL = /^https:\/\/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/
const IS_COMPONENTS_V2 = 1 << 15 // 32768

const safe = (value, max = 180) =>
  String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max) || 'Belirtilmedi'

const money = (value) =>
  `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(value) || 0)} TL`

function absoluteImageUrl(value) {
  if (!value || typeof value !== 'string') return ''
  try {
    const base = config.publicUrl || config.siteUrl || ''
    if (!base && !value.startsWith('http')) return ''
    const url = new URL(value, base ? `${base.replace(/\/$/, '')}/` : undefined)
    if (url.protocol !== 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      return ''
    }
    return url.toString()
  } catch (_) {
    return ''
  }
}

function fieldValue(order, key) {
  const fields = Array.isArray(order.fields) ? order.fields : []
  const field = fields.find((item) => item && item.key === key && !item.secret)
  return field && typeof field.value === 'string' ? field.value.trim() : ''
}

function sectionHeader(title) {
  return [
    { type: 14, divider: true, spacing: 2 },
    { type: 10, content: `### ${title}` },
  ]
}

async function sendOrderDelivered(order) {
  console.log('[discord:orders] tetiklendi -> sipariş:', order && order.orderNo)

  const token = config.discordBot && config.discordBot.token
  const channelId = String((config.discordBot && config.discordBot.orderChannelId) || '')
  if (!token || !DISCORD_ID.test(channelId)) {
    console.warn('[discord:orders] atlandı: DISCORD_BOT_TOKEN veya DISCORD_ORDER_CHANNEL_ID geçersiz.')
    return false
  }

  // Veritabanı sorgularını güvenli şekilde yap (hata olursa fonksiyonu çökertmesin)
  let discordId = ''
  let productImage = absoluteImageUrl(order.productImage)

  try {
    if (order.user) {
      const User = require('../models/User')
      const user = await User.findById(order.user).select('discordId').lean()
      if (user && DISCORD_ID.test(String(user.discordId || ''))) {
        discordId = String(user.discordId)
      }
    }
  } catch (e) {
    console.warn('[discord:orders] User sorgusu atlandı:', e.message)
  }

  try {
    if (!productImage && order.productSlug) {
      const Product = require('../models/Product')
      const product = await Product.findOne({ slug: order.productSlug }).select('images').lean()
      if (product && Array.isArray(product.images) && product.images[0]) {
        productImage = absoluteImageUrl(product.images[0])
      }
    }
  } catch (e) {
    console.warn('[discord:orders] Product sorgusu atlandı:', e.message)
  }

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
  const orderNo = safe(order.orderNo, 40)
  const months = Math.max(1, Number(order.termMonths) || 1)
  const term = `${months} Ay`
  const amount = money(order.price)
  const brandLogo = absoluteImageUrl('/vexstar-logo.png')

  // --- 1. YÖNTEM: COMPONENTS V2 (3. Görseldeki Tasarım) ---
  const containerComponents = []

  if (brandLogo) {
    containerComponents.push({
      type: 9,
      components: [
        {
          type: 10,
          content: '## Vexstar | Satın Alım Sistemi\n🎉 Yeni bir ürün başarıyla teslim edildi!',
        },
      ],
      accessory: {
        type: 11,
        media: { url: brandLogo },
      },
    })
  } else {
    containerComponents.push({
      type: 10,
      content: '## Vexstar | Satın Alım Sistemi\n🎉 Yeni bir ürün başarıyla teslim edildi!',
    })
  }

  containerComponents.push(...sectionHeader('📋 Sipariş Detayları'))

  containerComponents.push({
    type: 9,
    components: [{ type: 10, content: '🔗 **Sipariş No:**' }],
    accessory: {
      type: 2,
      style: 2,
      custom_id: `vx_ord_${orderNo}`,
      label: orderNo,
    },
  })

  containerComponents.push({
    type: 9,
    components: [{ type: 10, content: '🛒 **İşlem Türü:**' }],
    accessory: {
      type: 2,
      style: 3,
      custom_id: `vx_sts_${orderNo}`,
      label: 'SATIN ALIM • TESLİM EDİLDİ',
    },
  })

  containerComponents.push(...sectionHeader('👤 Müşteri Bilgileri'))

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
        style: 5,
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
        style: 5,
        label: 'Sunucuya Git',
        url: serverUrl,
      },
    })
  }

  containerComponents.push(...sectionHeader('📦 Ürün Detayları'))

  containerComponents.push({
    type: 10,
    content: [
      `🛠️ **Paket:** \`${productName}\``,
      `⏳ **Süre:** \`${term}\``,
      `💰 **Tutar:** \`${amount}\``,
    ].join('\n'),
  })

  if (productImage) {
    containerComponents.push({
      type: 12,
      items: [{ media: { url: productImage } }],
    })
  }

  containerComponents.push(
    { type: 14, divider: true, spacing: 1 },
    { type: 10, content: '-# VEXSTAR DEVELOPMENT • vexstar.com.tr' }
  )

  const v2Payload = {
    flags: IS_COMPONENTS_V2,
    components: [
      {
        type: 17,
        accent_color: 0x8b5cf6,
        components: containerComponents,
      },
    ],
    allowed_mentions: { parse: [] },
  }

  const endpoint = `${DISCORD_API}/channels/${channelId}/messages`
  const headers = { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' }

  const v2Res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(v2Payload),
    signal: AbortSignal.timeout(8000),
  })

  if (v2Res.ok) {
    const sent = await v2Res.json().catch(() => ({}))
    console.log(`[discord:orders] Başarılı! Kanal: ${sent.channel_id} | Mesaj ID: ${sent.id}`)
    return true
  }


  const v2Err = await v2Res.text().catch(() => '')
  console.error(`[discord:orders] V2 Hatası (${v2Res.status}), yedek tasarıma geçiliyor:`, v2Err)

  // --- 2. YÖNTEM: YEDEK EMBED TASARIMI (2. Görseldeki Yapı) ---
  const buttons = []
  if (discordId) {
    buttons.push({ type: 2, style: 5, label: 'Müşteri Profilini Aç', url: `https://discord.com{discordId}` })
  }
  if (serverUrl) {
    buttons.push({ type: 2, style: 5, label: 'Sunucuya Git', url: serverUrl })
  }

  const fallbackEmbed = {
    title: 'Vexstar | Satın Alım Sistemi',
    description: '🎉 **Yeni bir ürün başarıyla teslim edildi!**\nSipariş teslimat işlemi başarıyla tamamlandı.\n\n📋 **SİPARİŞ DETAYLARI**',
    color: 0x8b5cf6,
    fields: [
      { name: '🔗 Sipariş No', value: `\`${orderNo}\``, inline: true },
      { name: '🛒 İşlem Türü', value: '`SATIN ALIM`', inline: true },
      { name: '\u200B', value: '👤 **MÜŞTERİ BİLGİLERİ**', inline: false },
      { name: '👑 Müşteri', value: customerName, inline: true },
      { name: '💬 Discord', value: discordHandle, inline: true },
      { name: '\u200B', value: '📦 **ÜRÜN DETAYLARI**', inline: false },
      { name: '🛍️ Ürün', value: productName, inline: true },
      { name: '⏳ Süre', value: `\`${term}\``, inline: true },
      { name: '💰 Tutar', value: `\`${amount}\``, inline: true },
      { name: '✅ Durum', value: '`TESLİM EDİLDİ`', inline: false },
    ],
    footer: { text: 'VEXSTAR DEVELOPMENT • vexstar.com.tr' },
    timestamp: new Date().toISOString(),
  }

  if (brandLogo) fallbackEmbed.thumbnail = { url: brandLogo }
  if (productImage) fallbackEmbed.image = { url: productImage }

  const fallbackPayload = {
    embeds: [fallbackEmbed],
    allowed_mentions: { parse: [] },
  }
  if (buttons.length) fallbackPayload.components = [{ type: 1, components: buttons }]

  const fbRes = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(fallbackPayload),
    signal: AbortSignal.timeout(8000),
  })

  if (!fbRes.ok) {
    const detail = await fbRes.text().catch(() => '')
    throw new Error(`Discord API ${fbRes.status}: ${safe(detail, 300)}`)
  }

  console.log('[discord:orders] Yedek Embed mesajı başarıyla gönderildi!')
  return true
}

module.exports = { sendOrderDelivered }
