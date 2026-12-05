'use strict'

// Discord botu için salt-okunur API. Yalnızca BOT_API_KEY (Bearer) ile erişilir; müşteriye açık değildir.
const crypto = require('crypto')
const router = require('express').Router()
const rateLimit = require('express-rate-limit')
const config = require('../config/appConfig')
const db = require('../config/db')
const User = require('../models/User')
const Order = require('../models/Order')
const Setting = require('../models/Setting')
const requireDb = require('../middleware/requireDb')
const { clientIp } = require('../utils/clientIp')

const ID = /^\d{17,20}$/
const KEY_HASH = config.botApiKey.length >= 32 ? crypto.createHash('sha256').update(config.botApiKey).digest() : null
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n)
const maskEmail = (e) => { const [u = '', d = ''] = String(e).split('@'); return `${u.slice(0, 2)}${'*'.repeat(Math.max(2, Math.min(6, u.length - 2)))}@${d}` }

// yanlış anahtar denemeleri: IP başına 15 dakikada 10
const failures = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => clientIp(req),
  validate: { ip: false, trustProxy: false, xForwardedForHeader: false },
  message: { message: 'Çok fazla hatalı deneme.' },
})

function botAuth(req, res, next) {
  if (!KEY_HASH) return res.status(503).json({ message: 'Bot API kapalı.' })
  const [scheme, token] = (req.headers.authorization || '').split(' ')
  const given = crypto.createHash('sha256').update(String(token || '')).digest()
  if (scheme !== 'Bearer' || !crypto.timingSafeEqual(given, KEY_HASH)) return res.status(401).json({ message: 'Yetkisiz.' })
  next()
}

router.use(failures, botAuth)

router.get('/status', async (req, res, next) => {
  try {
    const dbUp = db.isConnected()
    const components = [{ name: 'Veritabanı', status: dbUp ? 'operational' : 'outage' }]
    const notices = []
    let maintenance = false
    if (dbUp) {
      const rows = await Setting.find({ key: { $in: ['content:maintenance', 'content:announcement'] } }).lean()
      const val = (k) => (rows.find((r) => r.key === k) || {}).value || {}
      const m = val('content:maintenance')
      const a = val('content:announcement')
      if (m.enabled) {
        maintenance = true
        notices.push({ type: 'maintenance', title: clip(m.title || 'Bakım Çalışması', 80), message: clip(m.text, 200), at: new Date() })
      }
      const now = Date.now()
      const live = a.enabled && (!a.startsAt || new Date(a.startsAt) <= now) && (!a.endsAt || new Date(a.endsAt) >= now)
      if (live) notices.push({ type: 'update', title: clip(a.title || 'Duyuru', 80), message: clip(a.text, 200), at: a.startsAt || new Date() })
    }
    components.unshift({ name: 'Web Sitesi', status: maintenance ? 'maintenance' : 'operational' })
    res.json({ components, notices })
  } catch (err) {
    next(err)
  }
})

router.get('/users/:discordId/summary', requireDb, async (req, res, next) => {
  try {
    const discordId = String(req.params.discordId || '')
    if (!ID.test(discordId)) return res.status(400).json({ message: 'Geçersiz Discord ID.' })
    const user = await User.findOne({ discordId }).select('name email emailVerified disabled createdAt').lean()
    if (!user) return res.status(404).json({ message: 'Kayıt yok.' })

    const [stats, active, pays] = await Promise.all([
      Order.aggregate([
        { $match: { user: user._id } },
        { $group: { _id: null, count: { $sum: 1 }, pending: { $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'bekliyor'] }, { $ne: ['$status', 'iptal'] }] }, 1, 0] } }, paid: { $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'odendi'] }, { $ne: ['$status', 'iptal'] }] }, '$price', 0] } } } },
      ]),
      Order.find({ user: user._id, status: { $in: ['yeni', 'onaylandi', 'hazirlaniyor'] } }).sort({ createdAt: -1 }).limit(5).select('orderNo productName status paymentStatus price termMonths createdAt -_id').lean(),
      Order.find({ user: user._id, paymentStatus: { $in: ['odendi', 'iade'] } }).sort({ updatedAt: -1 }).limit(5).select('orderNo productName paymentStatus price paidAt updatedAt -_id').lean(),
    ])
    const s = stats[0] || { count: 0, pending: 0, paid: 0 }

    res.json({
      account: {
        username: clip(user.name, 80),
        emailMasked: maskEmail(user.email),
        status: user.disabled ? 'suspended' : user.emailVerified ? 'active' : 'pending',
        verified: Boolean(user.emailVerified),
        createdAt: user.createdAt,
        orderCount: s.count,
        pendingPayments: s.pending,
        totalPaid: s.paid,
      },
      orders: active.map((o) => ({ orderNo: o.orderNo, product: clip(o.productName, 80), status: o.status, paymentStatus: o.paymentStatus, amount: o.price, termMonths: o.termMonths, createdAt: o.createdAt })),
      payments: pays.map((o) => ({ orderNo: o.orderNo, product: clip(o.productName, 80), status: o.paymentStatus, amount: o.price, paidAt: o.paidAt || o.updatedAt })),
    })
  } catch (err) {
    next(err)
  }
})

module.exports = router
