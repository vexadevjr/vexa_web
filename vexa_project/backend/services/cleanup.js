'use strict'
const Media = require('../models/Media')
const Product = require('../models/Product')
const Order = require('../models/Order')
const Message = require('../models/Message')
const Setting = require('../models/Setting')
const { isConnected } = require('../config/db')

const GRACE_MS = 24 * 60 * 60 * 1000 // yeni yüklenen görsel (henüz bir kayda bağlanmamış olabilir) 24 saat korunur
const RX = /\/api\/media\/([a-f0-9]{24})/g

// Hiçbir üründe, içerikte, siparişte veya destek talebinde kullanılmayan görseller "yetim" sayılır.
async function usedMediaIds() {
  const ids = new Set()
  const scan = (v) => { for (const m of String(typeof v === 'string' ? v : JSON.stringify(v || '')).matchAll(RX)) ids.add(m[1]) }
  for await (const p of Product.find().select('images').lean().cursor()) scan(p.images)
  for (const r of await Setting.find({ key: { $regex: '^content:' } }).lean()) scan(r.value)
  for await (const o of Order.find({ 'fields.key': 'botLogo' }).select('fields').lean().cursor()) (o.fields || []).forEach((f) => f.key === 'botLogo' && scan(f.value))
  for await (const t of Message.find({ $or: [{ 'images.0': { $exists: true } }, { 'replies.images.0': { $exists: true } }] }).select('images replies').lean().cursor()) {
    scan(t.images)
    ;(t.replies || []).forEach((r) => scan(r.images))
  }
  return ids
}

async function report() {
  const used = await usedMediaIds()
  const old = await Media.find({ createdAt: { $lt: new Date(Date.now() - GRACE_MS) } }).select('_id size').lean()
  const orphans = old.filter((m) => !used.has(String(m._id)))
  const [total, totalBytes] = await Promise.all([Media.estimatedDocumentCount(), Media.aggregate([{ $group: { _id: null, n: { $sum: '$size' } } }])])
  return { total, totalBytes: totalBytes[0] ? totalBytes[0].n : 0, orphanCount: orphans.length, orphanBytes: orphans.reduce((a, m) => a + (m.size || 0), 0), orphanIds: orphans.map((m) => m._id) }
}

async function run() {
  const r = await report()
  if (r.orphanIds.length) await Media.deleteMany({ _id: { $in: r.orphanIds } })
  return { deleted: r.orphanIds.length, freedBytes: r.orphanBytes }
}

// günde bir kez (ve açılıştan 5 dk sonra) otomatik temizlik; birden fazla sunucuda da güvenlidir
function schedule() {
  const tick = async () => {
    if (!isConnected()) return
    try {
      const r = await run()
      if (r.deleted) console.log(`[cleanup] ${r.deleted} kullanılmayan görsel silindi (${Math.round(r.freedBytes / 1024)} KB)`)
    } catch (e) {
      console.error('[cleanup] failed:', e.message)
    }
  }
  setTimeout(tick, 5 * 60 * 1000).unref()
  setInterval(tick, 24 * 60 * 60 * 1000).unref()
}

module.exports = { report, run, schedule }
