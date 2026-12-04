'use strict'

const config = require('../config/appConfig')
const Order = require('../models/Order')

const DISCORD_API = 'https://discord.com/api/v10'
const CLAIM_TTL_MS = 5 * 60 * 1000

function absoluteImageUrl(image) {
  if (!image) return ''
  try { return new URL(image, `${config.siteUrl}/`).toString() } catch (_) { return '' }
}

async function sendDeliveredPurchaseNotification(orderNo) {
  const { token, channelId } = config.discordPurchase
  if (!token || !channelId) {
    console.warn('[discord-purchase] DISCORD_BOT_TOKEN veya DISCORD_PURCHASE_CHANNEL_ID ayarlı değil; bildirim atlandı.')
    return false
  }

  const now = new Date()
  const staleClaim = new Date(now.getTime() - CLAIM_TTL_MS)
  // Atomic claim prevents duplicate messages if two admin requests update the same order together.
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
  // Pull the linked account's Discord ID when the order was placed by a registered customer.
  if (order.user && typeof order.populate === 'function') {
    await order.populate('user', 'discordId').catch(() => {})
  }

  const term = Number(order.termMonths) > 1
    ? `${order.termMonths} Ay`
    : (order.termMonths === 1 ? '1 Ay' : (order.delivery || 'Tek seferlik'))
  const customerName = String((order.customer && order.customer.name) || 'Belirtilmedi').slice(0, 200)
  const discordName = String((order.customer && order.customer.discord) || 'Belirtilmedi').slice(0, 200)
  const amount = `${Number(order.price).toLocaleString('tr-TR')} ${order.currency === 'TRY' ? 'TL' : String(order.currency || '')}`
  const productName = String(order.productName || 'Ürün').slice(0, 200)
  const orderFields = Array.isArray(order.fields) ? order.fields : []
  const fieldValue = (...keys) => {
    const found = orderFields.find((field) => keys.includes(field.key) && !field.secret && field.value)
    return found ? String(found.value).trim() : ''
  }
  const accountDiscordId = order.user && typeof order.user === 'object' ? String(order.user.discordId || '') : ''
  const discordId = fieldValue('discordUserId', 'discordId', 'customerDiscordId') || accountDiscordId || (/^\d{17,20}$/.test(discordName) ? discordName : '')
  const serverId = fieldValue('discordServerId', 'guildId', 'serverId')
  const serverInvite = fieldValue('serverInvite', 'discordServerInvite')
  const discordProfileUrl = /^\d{17,20}$/.test(discordId) ? `https://discord.com/users/${discordId}` : ''
  const serverUrl = /^https:\/\/(discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/.test(serverInvite)
    ? serverInvite
    : (/^\d{17,20}$/.test(serverId) ? `https://discord.com/channels/${serverId}` : '')

  // Keep the content compact and scannable like a polished Discord order card.
  const fields = [
    { name: '📋  SİPARİŞ DETAYLARI', value: '\u200b', inline: false },
    { name: '🔗 Sipariş No', value: `\`${String(order.orderNo).slice(0, 80)}\``, inline: true },
    { name: '🛒 İşlem Türü', value: '`SATIN ALIM`', inline: true },
    { name: '👤 MÜŞTERİ BİLGİLERİ', value: '\u200b', inline: false },
    { name: '👑 Müşteri', value: `**${customerName}**`, inline: true },
    { name: '💬 Discord', value: discordId ? `<@${discordId}>` : `**${discordName}**`, inline: true },
    { name: '📦 ÜRÜN DETAYLARI', value: '\u200b', inline: false },
    { name: '🛍️ Ürün', value: `**${productName}**`, inline: false },
    { name: '⏳ Süre', value: `\`${term}\``, inline: true },
    { name: '💰 Tutar', value: `**${amount}**`, inline: true },
    { name: '✅ Durum', value: '`TESLİM EDİLDİ`', inline: true },
  ]

  const productImage = absoluteImageUrl(order.productImage)
  const logo = absoluteImageUrl('/vexstar-logo.png')
  const embed = {
    title: 'Vexstar | Satın Alım Sistemi',
    url: config.siteUrl,
    description: '🎉 **Yeni bir ürün başarıyla teslim edildi!**\nSipariş teslimat işlemi başarıyla tamamlandı.',
    color: 0x8657F5,
    fields,
    footer: { text: 'VEXSTAR DEVELOPMENT  •  vexstar.com.tr' },
    timestamp: new Date().toISOString(),
  }
  if (logo) embed.thumbnail = { url: logo }
  if (productImage) embed.image = { url: productImage }

  // Discord link buttons are only shown when the order actually contains a valid destination.
  const buttons = []
  if (discordProfileUrl) buttons.push({ type: 2, style: 5, label: 'Müşteri Profilini Aç', url: discordProfileUrl })
  if (serverUrl) buttons.push({ type: 2, style: 5, label: 'Sunucuya Git', url: serverUrl })
  if (buttons.length) buttons.splice(0, buttons.length, { type: 1, components: buttons })

  try {
    const response = await fetch(`${DISCORD_API}/channels/${encodeURIComponent(channelId)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed], components: buttons, allowed_mentions: { parse: [] } }),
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
