'use strict'

const config = require('../config/appConfig')

const DISCORD_API = 'https://discord.com'
const DISCORD_ID = /^\d{17,20}$/
const INVITE_URL = /^https:\/\/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/

const safe = (value, max = 256) =>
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

async function sendOrderDelivered(order) {
  const token = config.discordBot && config.discordBot.token
  const channelId = String((config.discordBot && config.discordBot.orderChannelId) || '')
  if (!token || !DISCORD_ID.test(channelId)) {
    console.warn('[discord:orders] skipped: DISCORD_BOT_TOKEN or DISCORD_ORDER_CHANNEL_ID is not configured')
    return false
  }

  // Müşteri Discord ID ve ürün görselini güvenli şekilde al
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
  } catch (_) {}

  try {
    if (!productImage && order.productSlug) {
      const Product = require('../models/Product')
      const product = await Product.findOne({ slug: order.productSlug }).select('images').lean()
      if (product && Array.isArray(product.images) && product.images[0]) {
        productImage = absoluteImageUrl(product.images[0])
      }
    }
  } catch (_) {}

  // Sipariş formundaki sunucu daveti veya sunucu ID bağlantısı
  const invite = fieldValue(order, 'serverInvite')
  const serverId = fieldValue(order, 'discordServerId')
  const serverUrl = INVITE_URL.test(invite)
    ? invite
    : DISCORD_ID.test(serverId)
      ? `https://discord.com{serverId}`
      : ''

  const customer = order.customer || {}
  const customerName = safe(customer.name, 100)
  const discordHandle = safe(customer.discord, 100)
  const productName = safe(order.productName, 180)
  const orderNo = safe(order.orderNo, 80)
  const months = Math.max(1, Number(order.termMonths) || 1)
  const term = `${months} Ay`
  const amount = money(order.price)
  const brandLogo = absoluteImageUrl('/vexstar-logo.png')

  // 3. görseldeki şık hiyerarşi ve bölüm ayrımı (Discord'un %100 desteklediği standart Embed yapısı)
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
      ]
        .filter(Boolean)
        .join('\n'),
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

  const embed = {
    title: 'Vexstar | Satın Alım Sistemi',
    description: '🎉 Yeni bir ürün başarıyla teslim edildi.\nSipariş teslimat işlemi başarıyla tamamlandı.',
    color: 0x8b5cf6,
    fields,
    footer: { text: 'VEXSTAR DEVELOPMENT · vexstar.com.tr' },
    timestamp: new Date().toISOString(),
  }

  if (brandLogo) embed.thumbnail = { url: brandLogo }
  if (productImage) embed.image = { url: productImage }

  // 3. görseldeki gibi müşteri profiline ve sunucuya doğrudan giden tıklanabilir link butonları
  const buttons = []
  if (discordId) {
    buttons.push({
      type: 2,
      style: 5,
      label: discordHandle !== 'Belirtilmedi' ? discordHandle.slice(0, 30) : 'Müşteri Profili',
      url: `https://discord.com{discordId}`,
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
