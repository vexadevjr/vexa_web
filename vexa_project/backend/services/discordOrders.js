'use strict'

const mongoose = require('mongoose')
const config = require('../config/appConfig')

const safe = (value, max = 1024) =>
  String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max) || '—'

const money = (value) =>
  `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(value) || 0)} TL`

async function sendOrderDelivered(order) {
  const channelId = String((config.discordBot && config.discordBot.orderChannelId) || '').trim()
  if (!/^\d{17,20}$/.test(channelId)) {
    console.warn('[discord:orders] DISCORD_ORDER_CHANNEL_ID ayarlı değil.')
    return false
  }

  const customer = order.customer || {}
  const fieldsList = Array.isArray(order.fields) ? order.fields : []

  const inviteField = fieldsList.find((f) => f && f.key === 'serverInvite' && !f.secret)
  const inviteVal = inviteField && typeof inviteField.value === 'string' ? inviteField.value.trim() : ''
  const serverUrl = /^https:\/\/(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/.test(inviteVal)
    ? inviteVal
    : ''

  let discordId = ''
  try {
    if (order.user) {
      const User = require('../models/User')
      const u = await User.findById(order.user).select('discordId').lean()
      if (u && /^\d{17,20}$/.test(String(u.discordId || '').trim())) {
        discordId = String(u.discordId).trim()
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
      productImage = rawImg.startsWith('http')
        ? rawImg
        : `${siteBase}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`
    }
  } catch (_) {}

  const slug = String(order.productSlug || '').trim()

  // Botun okuyacağı ortak MongoDB kuyruğuna ekle
  await mongoose.connection.collection('discord_order_queue').insertOne({
    status: 'pending',
    channelId,
    orderNo: safe(order.orderNo, 40),
    discordId,
    fallbackName: safe(customer.name || customer.discord, 30),
    serverUrl,
    productName: safe(order.productName, 120),
    productUrl: slug ? `${siteBase}/urunler/${encodeURIComponent(slug)}` : siteBase,
    term: `${Math.max(1, Number(order.termMonths) || 1)} Ay`,
    amount: money(order.price),
    logoUrl: `${siteBase}/vexstar-logo.png`,
    productImage,
    createdAt: new Date(),
  })

  return true
}

module.exports = { sendOrderDelivered }
