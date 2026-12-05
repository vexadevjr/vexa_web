'use strict'

const crypto = require('crypto')
const express = require('express')
const router = express.Router()

const User = require('../models/User')
const Order = require('../models/Order')
const db = require('../config/db')

const STATUS_TR = {
  yeni: 'Yeni Sipariş',
  onaylandi: 'Onaylandı',
  hazirlaniyor: 'Hazırlanıyor',
  'teslim-edildi': 'Teslim Edildi',
  iptal: 'İptal Edildi',
}

const PAY_TR = {
  bekliyor: 'Ödeme Bekliyor',
  odendi: 'Ödendi',
  iade: 'İade Edildi',
}

const money = (val, cur = 'TRY') => {
  const num = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(val) || 0)
  return cur === 'TRY' ? `${num} TL` : `${num} ${cur}`
}

function requireBotKey(req, res, next) {
  const expected = (process.env.BOT_API_KEY || '').trim()
  if (!expected) return res.status(503).json({ error: 'BOT_API_KEY tanımlı değil' })

  const auth = req.headers.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  const a = Buffer.from(token)
  const b = Buffer.from(expected)

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Yetkisiz erişim' })
  }
  next()
}

router.use(requireBotKey)

router.get('/status', (req, res) => {
  res.json({
    ok: true,
    status: 'active',
    database: db.isConnected() ? 'connected' : 'unavailable',
    timestamp: new Date().toISOString(),
  })
})

router.get('/users/:discordId/summary', async (req, res) => {
  try {
    const { discordId } = req.params
    if (!/^\d{17,20}$/.test(discordId)) return res.status(400).json({ error: 'Geçersiz Discord ID' })

    const user = await User.findOne({ discordId }).lean()
    if (!user) return res.status(404).json({ found: false })

    const orders = await Order.find({
      $or: [{ user: user._id }, { 'customer.discord': discordId }],
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean()

    const totalSpent = orders
      .filter((o) => o.paymentStatus === 'odendi')
      .reduce((acc, o) => acc + (Number(o.price) || 0), 0)

    const accountStatus = user.disabled ? 'suspended' : user.emailVerified ? 'active' : 'pending'

    res.json({
      found: true,
      account: {
        id: String(user._id),
        username: user.name,
        email: user.email,
        avatar: user.avatar || '',
        status: accountStatus,
        verified: Boolean(user.emailVerified),
        providers: [
          user.discordId ? 'Discord' : null,
          user.googleId ? 'Google' : null,
          user.passwordHash ? 'E-posta' : null,
        ].filter(Boolean),
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt || user.updatedAt || user.createdAt,
      },
      stats: {
        totalOrders: orders.length,
        activeOrders: orders.filter((o) => !['teslim-edildi', 'iptal'].includes(o.status)).length,
        totalSpent: money(totalSpent),
      },
      orders: orders.map((o) => ({
        orderNo: o.orderNo,
        product: o.productName,
        status: STATUS_TR[o.status] || o.status,
        rawStatus: o.status,
        amount: money(o.price, o.currency),
        term: `${o.termMonths || 1} Ay`,
        createdAt: o.createdAt,
      })),
      payments: orders
        .filter((o) => o.paymentStatus === 'odendi' || o.paidAt)
        .map((o) => ({
          orderNo: o.orderNo,
          amount: money(o.price, o.currency),
          method: 'Site Ödemesi',
          status: PAY_TR[o.paymentStatus] || o.paymentStatus,
          paidAt: o.paidAt || o.updatedAt || o.createdAt,
        })),
    })
  } catch (err) {
    console.error('[botApi] summary error:', err)
    res.status(500).json({ error: 'Sunucu hatası' })
  }
})

module.exports = router
