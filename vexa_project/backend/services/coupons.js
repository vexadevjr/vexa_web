'use strict'
const Coupon = require('../models/Coupon')
const Order = require('../models/Order')

const clean = (v) => String(typeof v === 'string' ? v : '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30)

// Kodu doğrular (aktif, süresi dolmamış, kullanım hakkı var, kullanıcı daha önce kullanmamış).
async function findValid(rawCode, userId) {
  const code = clean(rawCode)
  if (code.length < 3) return { error: 'Geçerli bir kupon kodu girin.' }
  const c = await Coupon.findOne({ code, active: true }).lean()
  if (!c) return { error: 'Kupon kodu geçersiz.' }
  if (c.expiresAt && new Date(c.expiresAt).getTime() < Date.now()) return { error: 'Bu kuponun süresi dolmuş.' }
  if (c.maxUses > 0 && c.usedCount >= c.maxUses) return { error: 'Bu kuponun kullanım hakkı dolmuş.' }
  if (c.oncePerUser && userId && (await Order.exists({ user: userId, couponCode: c.code, status: { $ne: 'iptal' } }))) return { error: 'Bu kuponu daha önce kullandınız.' }
  return { coupon: c }
}

// Kullanım hakkını atomik olarak düşer (eşzamanlı siparişlerde sınırı aşmamak için).
async function consume(code) {
  const now = new Date()
  const r = await Coupon.findOneAndUpdate(
    { code, active: true, $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }, { $or: [{ maxUses: 0 }, { $expr: { $lt: ['$usedCount', '$maxUses'] } }] }] },
    { $inc: { usedCount: 1 } },
    { new: true }
  ).lean()
  return Boolean(r)
}
const release = (code) => Coupon.updateOne({ code, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }).catch(() => {})

module.exports = { clean, findValid, consume, release }
