'use strict'

// Siteden Discord botuna giden olaylar: ortak MongoDB kuyruğuna (discord_site_events) yazılır, bot okuyup işler.
// Hiçbir hata siteyi etkilemez (en iyi çaba): fonksiyonlar asla hata fırlatmaz.
const mongoose = require('mongoose')
const config = require('../config/appConfig')

const COLLECTION = 'discord_site_events'
const ID = /^\d{17,20}$/
const LOGIN_COOLDOWN_MS = 10 * 60 * 1000
const ORDER_EVENT = { onaylandi: 'order_confirmed', hazirlaniyor: 'order_preparing', 'teslim-edildi': 'order_delivered' }

const recentLogin = new Map()
let indexed = false

const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n)
const money = (v) => `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(v) || 0)} TL`

async function push(doc) {
  try {
    if (mongoose.connection.readyState !== 1) return false
    const col = mongoose.connection.collection(COLLECTION)
    if (!indexed) {
      indexed = true
      col.createIndex({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 3600 }).catch(() => {})
      col.createIndex({ status: 1, createdAt: 1 }).catch(() => {})
    }
    await col.insertOne({ ...doc, status: 'pending', createdAt: new Date() })
    return true
  } catch (e) {
    console.error('[discord:events]', e.message)
    return false
  }
}

// Yalnızca Discord OAuth ile bağlanmış (kimliği doğrulanmış) hesaplar için olay üretilir.
function authEvent(type, user) {
  try {
    const discordId = String((user && user.discordId) || '')
    if (!ID.test(discordId)) return
    if (type === 'login') {
      const last = recentLogin.get(discordId) || 0
      if (Date.now() - last < LOGIN_COOLDOWN_MS) return
      recentLogin.set(discordId, Date.now())
      if (recentLogin.size > 5000) recentLogin.clear()
    }
    push({ type, discordId, username: clip(user.name, 40), at: new Date() })
  } catch (e) {
    console.error('[discord:events]', e.message)
  }
}

async function orderEvent(status, order) {
  try {
    const type = ORDER_EVENT[status]
    if (!type || !order || !order.user) return
    const User = require('../models/User')
    const u = await User.findById(order.user).select('discordId').lean()
    const discordId = String((u && u.discordId) || '')
    if (!ID.test(discordId)) return
    await push({
      type,
      discordId,
      orderNo: clip(order.orderNo, 40),
      productName: clip(order.productName, 120),
      amount: money(order.price),
      orderUrl: `${config.siteUrl}/hesap/siparislerim`,
      digital: type === 'order_delivered',
    })
  } catch (e) {
    console.error('[discord:events]', e.message)
  }
}

module.exports = { authEvent, orderEvent, ORDER_EVENT }
