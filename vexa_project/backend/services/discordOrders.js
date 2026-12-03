'use strict'

const config = require('../config/appConfig')

const safe = (value, max = 1024) => String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) || '—'
const money = (value) => `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(value) || 0)} TL`

// Sends order-delivery notifications as the configured bot user (never as a webhook).
async function sendOrderDelivered(order) {
  const token = config.discordBot.token
  const channelId = config.discordBot.orderChannelId
  if (!token || !/^\d{17,20}$/.test(channelId)) {
    console.warn('[discord:orders] skipped: DISCORD_BOT_TOKEN or DISCORD_ORDER_CHANNEL_ID is not configured')
    return false
  }

  const customer = order.customer || {}
  const fields = [
    { name: '🧾 Sipariş No', value: `\`${safe(order.orderNo, 80)}\``, inline: true },
    { name: '🛒 İşlem Türü', value: 'Satın Alım', inline: true },
    { name: '📦 Ürün', value: safe(order.productName, 256), inline: false },
    { name: '👤 Müşteri', value: safe(customer.name, 256), inline: true },
    { name: '💬 Discord', value: safe(customer.discord, 256), inline: true },
    { name: '⏳ Süre', value: `${Math.max(1, Number(order.termMonths) || 1)} Ay`, inline: true },
    { name: '💰 Tutar', value: money(order.price), inline: true },
    { name: '✅ Durum', value: 'TESLİM EDİLDİ', inline: true },
  ]
  const embed = {
    title: 'Vexstar | Sipariş Teslimatı',
    description: '🎉 Yeni bir ürün başarıyla teslim edildi.\nSipariş teslimat işlemi başarıyla tamamlandı.',
    color: 0x8b5cf6,
    fields,
    footer: { text: 'VEXSTAR DEVELOPMENT · vexstar.com.tr' },
    timestamp: new Date().toISOString(),
  }
  const response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Discord API ${response.status}: ${safe(detail, 300)}`)
  }
  return true
}

module.exports = { sendOrderDelivered }
