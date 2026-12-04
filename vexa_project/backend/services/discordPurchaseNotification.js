'use strict'

const config = require('../config/appConfig')
const Order = require('../models/Order')
const User = require('../models/User')

const DISCORD_API = 'https://discord.com/api/v10'
const CLAIM_TTL_MS = 5 * 60 * 1000

function absoluteImageUrl(image) {
  if (!image) return ''
  try {
    const url = new URL(image, `${config.siteUrl}/`)
    return ['https:', 'http:'].includes(url.protocol) ? url.toString() : ''
  } catch (_) { return '' }
}

function fieldValue(order, key) {
  const field = (order.fields || []).find((item) => item && item.key === key && !item.secret)
  return field && typeof field.value === 'string' ? field.value.trim() : ''
}

function safeText(value, fallback, max = 200) {
  const text = String(value == null ? '' : value).trim()
  return (text || fallback).slice(0, max)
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
    const discordUser = order.user
      ? await User.findById(order.user).select('discordId').lean()
      : null
    const customerName = safeText(order.customer && order.customer.name, 'Belirtilmedi')
    const discordName = safeText(order.customer && order.customer.discord, 'Belirtilmedi')
    const productName = safeText(order.productName, 'Ürün')
    const term = Number(order.termMonths) > 1
      ? `${order.termMonths} Ay`
      : (Number(order.termMonths) === 1 ? '1 Ay' : safeText(order.delivery, 'Tek seferlik', 60))
    const amount = `${Number(order.price || 0).toLocaleString('tr-TR')} ${order.currency === 'TRY' ? 'TL' : safeText(order.currency, '')}`.trim()
    const discordId = discordUser && /^\d{17,20}$/.test(String(discordUser.discordId || ''))
      ? String(discordUser.discordId)
      : ''
    const invite = fieldValue(order, 'serverInvite')
    const serverId = fieldValue(order, 'discordServerId')
    const serverUrl = /^https:\/\/(discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/.test(invite)
      ? invite
      : (/^\d{17,20}$/.test(serverId) ? `https://discord.com/channels/${serverId}` : '')

    const fields = [
      { name: '📋  SİPARİŞ DETAYLARI', value: '\u200b', inline: false },
      { name: '🔗 Sipariş No', value: `\`${safeText(order.orderNo, '-', 80)}\``, inline: true },
      { name: '🛒 İşlem Türü', value: '**SATIN ALIM**', inline: true },
      { name: '👤  MÜŞTERİ BİLGİLERİ', value: '\u200b', inline: false },
      { name: '👑 Müşteri', value: customerName, inline: true },
      { name: '💬 Discord', value: discordName, inline: true },
      { name: '📦  ÜRÜN DETAYLARI', value: '\u200b', inline: false },
      { name: '🛍️ Ürün', value: productName, inline: true },
      { name: '⏳ Süre', value: term, inline: true },
      { name: '💰 Tutar', value: `**${amount}**`, inline: true },
      { name: '✅ Durum', value: '**TESLİM EDİLDİ**', inline: true },
    ]

    const productImage = absoluteImageUrl(order.productImage)
    const logo = absoluteImageUrl('/vexstar-logo.png')
    const embed = {
      title: 'Vexstar | Satın Alım Sistemi',
      url: config.siteUrl,
      description: '🎉 **Yeni bir ürün başarıyla teslim edildi!**\nSipariş teslimat işlemi başarıyla tamamlandı.',
      color: 0x7650E8,
      fields,
      footer: { text: 'VEXSTAR DEVELOPMENT  •  vexstar.com.tr' },
      timestamp: new Date().toISOString(),
    }
    if (logo) embed.thumbnail = { url: logo }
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
      { $set: { discordPurchaseNotifiedAt: new Date(), discordPurchaseMessageId: data.id || '' }, $unset: { discordPurchaseNotificationClaimedAt: 1 } }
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
