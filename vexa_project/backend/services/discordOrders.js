'use strict'

const https = require('https')
const config = require('../config/appConfig')

const IS_COMPONENTS_V2 = 1 << 15 // 32768

const safe = (value, max = 1024) =>
  String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max) || '—'

const money = (value) =>
  `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(value) || 0)} TL`

function validDiscordButtonUrl(raw) {
  if (!raw || typeof raw !== 'string') return ''
  try {
    const cleaned = raw.trim()
    if (!cleaned || /\s/.test(cleaned)) return ''
    const parsed = new URL(cleaned)
    if (parsed.protocol !== 'https:') return ''
    return parsed.toString()
  } catch (_) {
    return ''
  }
}

function postToDiscord(channelId, token, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload)
    const req = https.request(
      {
        hostname: 'discord.com',
        port: 443,
        path: `/api/v10/channels/${channelId}/messages`,
        method: 'POST',
        family: 4,
        timeout: 10000,
        headers: {
          Authorization: `Bot ${token}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          'User-Agent': 'DiscordBot (https://vexstar.com.tr, 1.0)',
        },
      },
      (res) => {
        let data = ''
        res.on('data', (chunk) => {
          data += chunk
        })
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data)
          } else {
            reject(new Error(`Discord API ${res.statusCode}: ${safe(data, 400)}`))
          }
        })
      }
    )

    req.on('timeout', () => req.destroy(new Error('Discord API zaman aşımı (10sn)')))
    req.on('error', (err) => reject(err))
    req.write(body)
    req.end()
  })
}

function bannerBlock(emoji, title) {
  return {
    type: 10,
    content: `\`\`\`\n${emoji} ${title}\n\`\`\``,
  }
}

async function sendOrderDelivered(order) {
  const token = config.discordBot.token
  const channelId = config.discordBot.orderChannelId
  if (!token || !/^\d{17,20}$/.test(channelId)) {
    console.warn('[discord:orders] skipped: DISCORD_BOT_TOKEN or DISCORD_ORDER_CHANNEL_ID is not configured')
    return false
  }

  const customer = order.customer || {}
  const fieldsList = Array.isArray(order.fields) ? order.fields : []

  const inviteField = fieldsList.find((f) => f && f.key === 'serverInvite' && !f.secret)
  const inviteVal = inviteField && typeof inviteField.value === 'string' ? inviteField.value.trim() : ''
  const serverUrl = /^https:\/\/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/.test(inviteVal)
    ? validDiscordButtonUrl(inviteVal)
    : ''

  let discordId = ''
  try {
    if (order.user) {
      const User = require('../models/User')
      const u = await User.findById(order.user).select('discordId').lean()
      if (u && /^\d{17,20}$/.test(String(u.discordId || ''))) {
        discordId = String(u.discordId)
      }
    }
  } catch (_) {}

  const profileUrl = discordId ? `https://discord.com{discordId}` : ''
  const siteBase = (config.siteUrl || 'https://vexstar.com.tr').replace(/\/+$/, '')
  let productImage = ''
  try {
    let rawImg = order.productImage || ''
    if (!rawImg && order.productSlug) {
      const Product = require('../models/Product')
      const prod = await Product.findOne({ slug: order.productSlug }).select('images').lean()
      if (prod && Array.isArray(prod.images) && prod.images[0]) {
        rawImg = prod.images[0]
      }
    }
    if (rawImg) {
      const candidate = rawImg.startsWith('http')
        ? rawImg
        : `${siteBase}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`
      productImage = validDiscordButtonUrl(candidate)
    }
  } catch (_) {}
  const orderNo = safe(order.orderNo, 40)
  const customerName = safe(customer.name, 40)
  const discordHandle = safe(customer.discord, 40)
  const productName = safe(order.productName, 120)
  const term = `${Math.max(1, Number(order.termMonths) || 1)} Ay`
  const amount = money(order.price)
  const logoUrl = validDiscordButtonUrl(`${siteBase}/vexstar-logo.png`)

  const cardComponents = []

  if (logoUrl) {
    cardComponents.push({
      type: 9,
      components: [{ type: 10, content: '## Vexstar | Satın Alım Sistemi\n🎉 Yeni bir ürün başarıyla teslim edildi.' }],
      accessory: { type: 11, media: { url: logoUrl } },
    })
  } else {
    cardComponents.push({ type: 10, content: '## Vexstar | Satın Alım Sistemi\n🎉 Yeni bir ürün başarıyla teslim edildi.' })
  }

  cardComponents.push(bannerBlock('📋', 'Sipariş Detayları'))

  cardComponents.push({
    type: 9,
    components: [{ type: 10, content: '🔗 **Sipariş No:**' }],
    accessory: { type: 2, style: 5, label: orderNo, url: `${siteBase}/hesabim` },
  })

  cardComponents.push({
    type: 9,
    components: [{ type: 10, content: '🛒 **İşlem Türü:**' }],
    accessory: { type: 2, style: 3, custom_id: `vx_delivered_${orderNo}`, label: 'TESLİM EDİLDİ' },
  })

  cardComponents.push({ type: 14, divider: true, spacing: 1 })
  cardComponents.push(bannerBlock('👤', 'Müşteri Bilgileri'))

  if (profileUrl) {
    cardComponents.push({
      type: 9,
      components: [{ type: 10, content: `👑 **Müşteri:**\n🆔 **ID:** \`${discordId}\`` }],
      accessory: {
        type: 2,
        style: 5,
        label: discordHandle !== '—' ? discordHandle.slice(0, 30) : customerName.slice(0, 30),
        url: profileUrl,
      },
    })
  } else {
    cardComponents.push({ type: 10, content: `👑 **Müşteri:** \`${customerName}\`\n💬 **Discord:** \`${discordHandle}\`` })
  }

  if (serverUrl) {
    cardComponents.push({
      type: 9,
      components: [{ type: 10, content: '🌐 **Sunucu:**' }],
      accessory: { type: 2, style: 5, label: 'Sunucuya Git', url: serverUrl },
    })
  }

  cardComponents.push({ type: 14, divider: true, spacing: 1 })
  cardComponents.push(bannerBlock('📦', 'Ürün Detayları'))

  cardComponents.push({
    type: 10,
    content: [`🛠️ **Paket:** \`${productName}\``, `⏳ **Süre:** \`${term}\``, `💰 **Tutar:** \`${amount}\``].join('\n'),
  })

  if (productImage) {
    cardComponents.push({ type: 12, items: [{ media: { url: productImage } }] })
  }

  cardComponents.push(
    { type: 14, divider: true, spacing: 1 },
    { type: 10, content: '-# VEXSTAR DEVELOPMENT • vexstar.com.tr' }
  )

  const v2Payload = {
    flags: IS_COMPONENTS_V2,
    components: [{ type: 17, accent_color: 0x8b5cf6, components: cardComponents }],
    allowed_mentions: { parse: [] },
  }

  try {
    await postToDiscord(channelId, token, v2Payload)
    return true
  } catch (v2Error) {
    console.warn('[discord:orders] V2 gönderilemedi, yedek tasarıma geçiliyor:', v2Error.message)
  }

  const fallbackEmbed = {
    title: 'Vexstar | Satın Alım Sistemi',
    description: '🎉 Yeni bir ürün başarıyla teslim edildi.\nSipariş teslimat işlemi başarıyla tamamlandı.',
    color: 0x8b5cf6,
    fields: [
      { name: '📋  Sipariş Detayları', value: `🔗 **Sipariş No:** \`${orderNo}\`\n🛒 **İşlem Türü:** \`SATIN ALIM\`\n✅ **Durum:** \`TESLİM EDİLDİ\``, inline: false },
      { name: '👤  Müşteri Bilgileri', value: `👑 **Müşteri:** \`${customerName}\`\n${discordId ? `🆔 **Discord:** <@${discordId}> (\`${discordId}\`)` : `💬 **Discord:** \`${discordHandle}\``}`, inline: false },
      { name: '📦  Ürün Detayları', value: `🛠️ **Paket:** \`${productName}\`\n⏳ **Süre:** \`${term}\`\n💰 **Tutar:** \`${amount}\``, inline: false },
    ],
    footer: { text: 'VEXSTAR DEVELOPMENT · vexstar.com.tr' },
    timestamp: new Date().toISOString(),
  }

  if (logoUrl) fallbackEmbed.thumbnail = { url: logoUrl }
  if (productImage) fallbackEmbed.image = { url: productImage }

  const fallbackButtons = []
  if (profileUrl) fallbackButtons.push({ type: 2, style: 5, label: discordHandle !== '—' ? discordHandle.slice(0, 30) : 'Müşteri Profili', url: profileUrl })
  if (serverUrl) fallbackButtons.push({ type: 2, style: 5, label: 'Sunucuya Git', url: serverUrl })

  const fallbackPayload = { embeds: [fallbackEmbed], allowed_mentions: { parse: [] } }
  if (fallbackButtons.length) fallbackPayload.components = [{ type: 1, components: fallbackButtons }]

  await postToDiscord(channelId, token, fallbackPayload)
  return true
}

module.exports = { sendOrderDelivered }
