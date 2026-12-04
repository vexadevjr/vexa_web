'use strict'

const https = require('https')
const config = require('../config/appConfig')

const safe = (value, max = 1024) =>
  String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max) || '—'

const money = (value) =>
  `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(value) || 0)} TL`

// Discord butonlarının kabul edeceği %100 geçerli HTTPS URL doğrulaması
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
            reject(new Error(`Discord API ${res.statusCode}: ${safe(data, 300)}`))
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
  const serverIdField = fieldsList.find((f) => f && f.key === 'discordServerId' && !f.secret)
  const inviteVal = inviteField && typeof inviteField.value === 'string' ? inviteField.value.trim() : ''
  const serverIdVal = serverIdField && typeof serverIdField.value === 'string' ? serverIdField.value.trim() : ''

  const rawServerUrl = /^https:\/\/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/.test(inviteVal)
    ? inviteVal
    : (/^\d{17,20}$/.test(serverIdVal) ? `https://discord.com{serverIdVal}` : '')
  const serverUrl = validDiscordButtonUrl(rawServerUrl)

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

  const orderNo = safe(order.orderNo, 80)
  const customerName = safe(customer.name, 100)
  const discordHandle = safe(customer.discord, 100)
  const productName = safe(order.productName, 180)
  const term = `${Math.max(1, Number(order.termMonths) || 1)} Ay`
  const amount = money(order.price)

  const fields = [
    {
      name: '📋  Sipariş Detayları',
      value: [
        `🔗 **Sipariş No:** \`${orderNo}\``,
        `🛒 **İşlem Türü:** \`SATIN ALIM\``,
        `✅ **Durum:** \`TESLİM EDİLDİ\``,
      ].join('\n'),
      inline: false,
    },
    {
      name: '👤  Müşteri Bilgileri',
      value: [
        `👑 **Müşteri:** \`${customerName}\``,
        discordId ? `🆔 **ID:** \`${discordId}\`` : `💬 **Discord:** \`${discordHandle}\``,
        serverUrl ? `🌐 **Sunucu:** [Sunucuya Git](${serverUrl})` : null,
      ].filter(Boolean).join('\n'),
      inline: false,
    },
    {
      name: '📦  Ürün Detayları',
      value: [
        `🛠️ **Paket:** \`${productName}\``,
        `⏳ **Süre:** \`${term}\``,
        `💰 **Tutar:** \`${amount}\``,
      ].join('\n'),
      inline: false,
    },
  ]

  const logoUrl = validDiscordButtonUrl(`${siteBase}/vexstar-logo.png`)

  const embed = {
    title: 'Vexstar | Satın Alım Sistemi',
    description: '🎉 Yeni bir ürün başarıyla teslim edildi.\nSipariş teslimat işlemi başarıyla tamamlandı.',
    color: 0x8b5cf6,
    fields,
    footer: { text: 'VEXSTAR DEVELOPMENT · vexstar.com.tr' },
    timestamp: new Date().toISOString(),
  }

  if (logoUrl) embed.thumbnail = { url: logoUrl }
  if (productImage) embed.image = { url: productImage }

  const buttons = []
  const profileUrl = discordId ? validDiscordButtonUrl(`https://discord.com{discordId}`) : ''
  if (profileUrl) {
    buttons.push({
      type: 2,
      style: 5,
      label: discordHandle !== '—' ? discordHandle.slice(0, 30) : 'Müşteri Profili',
      url: profileUrl,
    })
  }
  if (serverUrl) {
    buttons.push({
      type: 2,
      style: 5,
      label: 'Sunucuya Git',
      url: serverUrl,
    })
  }

  const payload = {
    embeds: [embed],
    allowed_mentions: { parse: [] },
  }
  if (buttons.length) {
    payload.components = [{ type: 1, components: buttons }]
  }

  await postToDiscord(channelId, token, payload)
  return true
}

module.exports = { sendOrderDelivered }
