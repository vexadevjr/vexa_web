'use strict'

const crypto = require('crypto')
const express = require('express')
const router = express.Router()

const User = require('../models/User')
const Order = require('../models/Order')
const db = require('../config/db')

// Güvenlik Kontrolü (Bearer Token)
function requireBotKey(req, res, next) {
  const expected = (process.env.BOT_API_KEY || '').trim()
  if (!expected) {
    return res.status(503).json({ error: 'BOT_API_KEY sunucuda tanımlı değil' })
  }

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

// 1. Durum Kontrolü (Bot panelindeki "API Testi" butonu için)
router.get('/status', (req, res) => {
  res.json({
    ok: true,
    status: 'active',
    database: db.isConnected() ? 'connected' : 'unavailable',
    timestamp: new Date().toISOString(),
  })
})

// 2. Discord ID ile Kullanıcı ve Sipariş Özeti
router.get('/users/:discordId/summary', async (req, res) => {
  try {
    const { discordId } = req.params
    if (!/^\d{17,20}$/.test(discordId)) {
      return res.status(400).json({ error: 'Geçersiz Discord ID' })
    }

    const user = await User.findOne({ discordId }).lean()
    if (!user) {
      return res.status(404).json({ found: false })
    }

    const orders = await Order.find({
      $or: [{ user: user._id }, { 'customer.discord': discordId }],
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean()

    const activeOrders = orders.filter((o) => !['teslim-edildi', 'iptal'].includes(o.status))
    const paidOrders = orders.filter((o) => o.paymentStatus === 'odendi')

    res.json({
      found: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        discordId: user.discordId,
        emailVerified: user.emailVerified,
        disabled: user.disabled,
        createdAt: user.createdAt,
      },
      isCustomer: paidOrders.length > 0 || orders.length > 0,
      stats: {
        totalOrders: orders.length,
        activeOrders: activeOrders.length,
        paidOrders: paidOrders.length,
      },
      orders: orders.map((o) => ({
        orderNo: o.orderNo,
        productName: o.productName,
        productSlug: o.productSlug,
        price: o.price,
        currency: o.currency,
        termMonths: o.termMonths,
        status: o.status,
        paymentStatus: o.paymentStatus,
        createdAt: o.createdAt,
      })),
    })
  } catch (err) {
    console.error('[botApi] summary error:', err)
    res.status(500).json({ error: 'Sunucu hatası' })
  }
})

module.exports = router
