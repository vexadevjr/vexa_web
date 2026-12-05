'use strict'
const router = require('express').Router()
const crypto = require('crypto')
const cookies = require('../utils/cookies')
const Product = require('../models/Product')
const Order = require('../models/Order')
const Message = require('../models/Message')
const Review = require('../models/Review')
const Visit = require('../models/Visit')
const User = require('../models/User')
const Setting = require('../models/Setting')
const config = require('../config/appConfig')
const requireDb = require('../middleware/requireDb')
const limiters = require('../middleware/limiters')
const adminAuth = require('../middleware/adminAuth')
const { seedCatalogIfNeeded } = require('../services/products')
const Media = require('../models/Media')
const { validators, CONTENT_KEYS, MEDIA_URL } = require('../utils/contentSchema')
const { normalizeDefs, publicFields } = require('../utils/orderFields')
const { decrypt, encrypt } = require('../utils/secretBox')
const { getCategories } = require('../services/categories')
const { text, bool, num, arr } = require('../utils/sanitize')
const { str } = require('../utils/validate')
const AuditLog = require('../models/AuditLog')
const audit = require('../services/audit')
const live = require('../utils/live')
const Coupon = require('../models/Coupon')
const mailer = require('../services/mailer')
const { sendOrderDelivered } = require('../services/discordOrders')
const discordEvents = require('../services/discordEvents')
const cleanup = require('../services/cleanup')
const { toCsv } = require('../utils/csv')

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

// ───────── secure Discord administrator OAuth ─────────
const ADMIN_DISCORD_STATE = 'vx_admin_discord_state'
const adminDiscordCallback = `${config.publicUrl}/api/admin/discord/callback`
router.get('/discord', limiters.adminLogin, (req, res) => {
  if (!adminAuth.discordEnabled) return res.status(404).send('Not found')
  const state = crypto.randomBytes(32).toString('hex')
  res.setHeader('Set-Cookie', cookies.serialize(ADMIN_DISCORD_STATE, state, { maxAge: 600, path: '/api/admin/discord', sameSite: 'Lax', secure: config.isProd, httpOnly: true }))
  const query = new URLSearchParams({ client_id: config.oauth.discord.id, redirect_uri: adminDiscordCallback, response_type: 'code', scope: 'identify', state, prompt: 'select_account' })
  res.redirect(`https://discord.com/oauth2/authorize?${query}`)
})

router.get('/discord/callback', limiters.adminLogin, async (req, res) => {
  const saved = cookies.parse(req.headers.cookie)[ADMIN_DISCORD_STATE] || ''
  res.setHeader('Set-Cookie', cookies.serialize(ADMIN_DISCORD_STATE, '', { maxAge: 0, path: '/api/admin/discord', sameSite: 'Lax', secure: config.isProd, httpOnly: true }))
  const fail = () => res.redirect('/admin?discord_error=unauthorized')
  try {
    const state = typeof req.query.state === 'string' ? req.query.state : ''
    const code = typeof req.query.code === 'string' ? req.query.code.slice(0, 2048) : ''
    const validState = saved.length === state.length && state.length >= 32 && crypto.timingSafeEqual(Buffer.from(saved), Buffer.from(state))
    if (!adminAuth.discordEnabled || !validState || !code || req.query.error) return fail()
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ client_id: config.oauth.discord.id, client_secret: config.oauth.discord.secret, grant_type: 'authorization_code', code, redirect_uri: adminDiscordCallback }),
      signal: AbortSignal.timeout(8000),
    })
    if (!tokenResponse.ok) return fail()
    const token = await tokenResponse.json()
    if (!token.access_token) return fail()
    const profileResponse = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(8000) })
    if (!profileResponse.ok) return fail()
    const profile = await profileResponse.json()
    const discordId = String(profile.id || '')
    if (!/^\d{17,20}$/.test(discordId) || !config.adminDiscordIds.includes(discordId)) return fail()
    adminAuth.issue(res, profile)
    const display = String(profile.global_name || profile.username || 'Discord yöneticisi').slice(0, 64)
    await audit.record(req, 'oturum', 'GIRIS', `${display} Discord hesabıyla yönetim paneline giriş yaptı`, { discordId, username: String(profile.username || '').slice(0, 64) }, `${display} (@${String(profile.username || '').slice(0, 64)}) · ${discordId}`)
    res.redirect('/admin')
  } catch (err) {
    console.error('[admin:discord-oauth]', err.message)
    fail()
  }
})

// ───────── session ─────────
router.post('/login', limiters.adminLogin, async (req, res, next) => {
  try {
    if (!adminAuth.enabled) return res.status(404).json({ message: 'Not found' })
    const ip = require('../utils/clientIp').clientIp(req)
    const result = await adminAuth.checkCredentials(req.body || {}, ip)
    const tried = String((req.body && req.body.email) || '').trim().toLowerCase().slice(0, 80)
    if (result === 'locked') await audit.record(req, 'oturum', 'GIRIS_ENGEL', `Kilitli IP giriş denedi (${tried || '-'})`, {}, tried || 'bilinmiyor')
    if (result === 'locked') return res.status(429).json({ message: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' })
    if (!result) {
      await audit.record(req, 'oturum', 'GIRIS_BASARISIZ', `Başarısız giriş denemesi (${tried || '-'})`, {}, tried || 'bilinmiyor')
      return res.status(401).json({ message: 'Giriş bilgileri hatalı.' }) // same message for every failure
    }
    adminAuth.issue(res)
    await audit.record(req, 'oturum', 'GIRIS', 'Yönetim paneline giriş yapıldı')
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.get('/config', (req, res) => {
  // tells the login form whether a 2FA code field is needed; reveals nothing else
  res.json({ enabled: adminAuth.passwordEnabled, discordEnabled: adminAuth.discordEnabled, totp: adminAuth.requiresTotp })
})

router.post('/logout', adminAuth.requireAdmin, async (req, res) => {
  adminAuth.clear(res)
  await audit.record(req, 'oturum', 'CIKIS', 'Yönetim panelinden çıkış yapıldı')
  res.json({ ok: true })
})

// everything below needs a valid admin session
router.use(adminAuth.requireAdmin, limiters.admin)

router.get('/me', (req, res) => {
  const d = req.adminSession && req.adminSession.discord
  const avatarUrl = d && d.avatar && /^[a-zA-Z0-9_]+$/.test(d.avatar) ? `https://cdn.discordapp.com/avatars/${d.id}/${d.avatar}.${d.avatar.startsWith('a_') ? 'gif' : 'png'}?size=128` : ''
  res.json({ ok: true, email: d ? (d.globalName || d.username || 'Discord yöneticisi') : config.admin.email, discordId: req.adminSession && req.adminSession.discordId || '', discord: d ? { ...d, avatarUrl } : null })
})

// canlı akış: yönetici oturumu (çerez) ile bağlanır; sipariş / destek / yorum / müşteri olaylarını anında alır
router.get('/events', (req, res) => live.open(req, res, { kind: 'admin' }))

// ───────── Discord team lookup (admin session required; no database required) ─────────
router.get('/team/discord/:id', async (req, res) => {
  const id = String(req.params.id || '')
  if (!/^\d{17,20}$/.test(id)) return res.status(400).json({ message: 'Geçerli bir Discord kullanıcı ID’si girin.' })
  if (!config.discordBot.token || !config.discordGuildId) return res.status(503).json({ message: 'Discord bot tokeni veya Discord sunucu ID’si yapılandırılmamış.' })
  const headers = { Authorization: `Bot ${config.discordBot.token}`, Accept: 'application/json' }
  const get = async (path) => {
    const response = await fetch(`https://discord.com/api/v10${path}`, { headers, signal: AbortSignal.timeout(8000) })
    if (response.status === 404) return null
    if (response.status === 403) throw new Error('Botun sunucu üyelerini veya rollerini görme yetkisi yok. Server Members Intent ve rol izinlerini kontrol edin.')
    if (!response.ok) throw new Error(`Discord API isteği başarısız (${response.status}).`)
    return response.json()
  }
  try {
    const [user, member, guildRoles] = await Promise.all([
      get(`/users/${id}`),
      get(`/guilds/${encodeURIComponent(config.discordGuildId)}/members/${id}`),
      get(`/guilds/${encodeURIComponent(config.discordGuildId)}/roles`),
    ])
    if (!user && !member?.user) return res.status(404).json({ message: 'Discord kullanıcısı bulunamadı.' })
    const account = (member && member.user) || user
    const avatarHash = account.avatar || ''
    const avatar = avatarHash ? `https://cdn.discordapp.com/avatars/${id}/${avatarHash}.${avatarHash.startsWith('a_') ? 'gif' : 'png'}?size=256` : ''
    const assigned = new Set(Array.isArray(member?.roles) ? member.roles : [])
    const roles = (Array.isArray(guildRoles) ? guildRoles : []).filter((role) => role && role.id && role.name !== '@everyone')
      .sort((a, b) => (b.position || 0) - (a.position || 0))
      .map((role) => ({ id: String(role.id), name: String(role.name || 'Rol'), color: Number(role.color) ? `#${Number(role.color).toString(16).padStart(6, '0').slice(-6)}` : '#9b7bff', assigned: assigned.has(String(role.id)), position: Number(role.position) || 0 }))
    const assignedRole = roles.find((role) => role.assigned && role.color !== '#9b7bff') || roles.find((role) => role.assigned)
    res.json({ profile: { id, username: String(account.global_name || account.username || 'Discord üyesi'), avatar }, roles, assignedRoleId: assignedRole?.id || '' })
  } catch (error) {
    res.status(502).json({ message: error.message || 'Discord bilgileri alınamadı.' })
  }
})

router.use(requireDb)

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const page = (req) => Math.max(1, Math.min(500, parseInt(req.query.page, 10) || 1))
const PER = 25

// ───────── overview ─────────
router.get('/overview', async (req, res, next) => {
  try {
    const [openTickets, newOrders, pendingReviews, users, products, recentOrders, recentTickets, legal, revenue] = await Promise.all([
      Message.countDocuments({ status: { $ne: 'kapali' }, unreadByAdmin: true }),
      Order.countDocuments({ status: 'yeni' }),
      Review.countDocuments({ status: 'pending' }),
      User.estimatedDocumentCount(),
      Product.estimatedDocumentCount(),
      Order.find().sort({ createdAt: -1 }).limit(5).select('orderNo productName price status createdAt customer.name -_id').lean(),
      Message.find().sort({ updatedAt: -1 }).limit(5).select('ticketNo subject name status unreadByAdmin updatedAt -_id').lean(),
      Setting.findOne({ key: 'content:legal' }).lean(),
      Order.aggregate([{ $match: { status: { $ne: 'iptal' } } }, { $group: { _id: '$paymentStatus', total: { $sum: '$price' }, count: { $sum: 1 } } }]),
    ])
    const l = (legal && legal.value) || {}
    res.json({
      openTickets, newOrders, pendingReviews, users, products, recentOrders, recentTickets,
      revenue: (() => {
        const g = Object.fromEntries(revenue.map((r) => [r._id || 'bekliyor', r]))
        const v = (k) => ({ total: (g[k] && g[k].total) || 0, count: (g[k] && g[k].count) || 0 })
        const all = revenue.filter((r) => r._id !== 'iade').reduce((a, r) => ({ total: a.total + r.total, count: a.count + r.count }), { total: 0, count: 0 })
        return { total: all.total, count: all.count, paid: v('odendi'), pending: v('bekliyor') }
      })(),
      legalMissing: !(l.unvan && l.adres && (l.vergiNo || l.mersis)),
    })
  } catch (err) {
    next(err)
  }
})

// ───────── visitor analytics ─────────
const TZ = config.timezone
const partsFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false })
function keyOf(date, unit) {
  const p = Object.fromEntries(partsFmt.formatToParts(date).map((x) => [x.type, x.value]))
  const h = p.hour === '24' ? '00' : p.hour
  if (unit === 'hour') return `${p.year}-${p.month}-${p.day} ${h}`
  if (unit === 'day') return `${p.year}-${p.month}-${p.day}`
  return `${p.year}-${p.month}`
}
const FORMAT = { hour: '%Y-%m-%d %H', day: '%Y-%m-%d', month: '%Y-%m' }

function buckets(range) {
  const now = Date.now()
  const out = []
  if (range === 'day') for (let i = 23; i >= 0; i--) out.push(new Date(now - i * 3600000))
  else if (range === 'week') for (let i = 6; i >= 0; i--) out.push(new Date(now - i * 86400000))
  else if (range === 'month') for (let i = 29; i >= 0; i--) out.push(new Date(now - i * 86400000))
  else {
    const [y, m] = keyOf(new Date(now), 'month').split('-').map(Number)
    for (let i = 11; i >= 0; i--) out.push(new Date(Date.UTC(y, m - 1 - i, 15)))
  }
  const unit = range === 'day' ? 'hour' : range === 'year' ? 'month' : 'day'
  return { unit, list: out.map((d) => ({ key: keyOf(d, unit), label: label(d, unit) })), since: sinceOf(range) }
}
function label(d, unit) {
  const k = keyOf(d, unit)
  if (unit === 'hour') return `${k.slice(11)}:00`
  if (unit === 'day') return `${k.slice(8)}.${k.slice(5, 7)}`
  return k
}
function sinceOf(range) {
  const now = Date.now()
  if (range === 'day') return new Date(now - 24 * 3600000)
  if (range === 'week') return new Date(now - 7 * 86400000)
  if (range === 'month') return new Date(now - 30 * 86400000)
  return new Date(now - 366 * 86400000)
}
const RANGES = ['day', 'week', 'month', 'year']
const rangeOf = (v) => (RANGES.includes(v) ? v : 'week')

async function totalsSince(since) {
  const [a] = await Visit.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: '$ip', hits: { $sum: 1 } } },
    { $group: { _id: null, unique: { $sum: 1 }, views: { $sum: '$hits' } } },
  ])
  return { views: a ? a.views : 0, unique: a ? a.unique : 0 }
}

async function totalsBetween(from, to) {
  const [a] = await Visit.aggregate([
    { $match: { createdAt: { $gte: from, $lt: to } } },
    { $group: { _id: '$ip', hits: { $sum: 1 } } },
    { $group: { _id: null, unique: { $sum: 1 }, views: { $sum: '$hits' } } },
  ])
  return { views: a ? a.views : 0, unique: a ? a.unique : 0 }
}

// device / browser family from the user-agent string
function classify(ua) {
  const device = /ipad|tablet|(android(?!.*mobile))/i.test(ua) ? 'Tablet' : /mobi|iphone|android/i.test(ua) ? 'Mobil' : 'Masaüstü'
  let browser = 'Diğer'
  if (/edg\//i.test(ua)) browser = 'Edge'
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera'
  else if (/samsungbrowser/i.test(ua)) browser = 'Samsung'
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox'
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome'
  else if (/safari/i.test(ua)) browser = 'Safari'
  return { device, browser }
}

router.get('/analytics', async (req, res, next) => {
  try {
    const range = rangeOf(req.query.range)
    const { unit, list, since } = buckets(range)
    const fmt = FORMAT[unit]

    const span = Date.now() - since.getTime()
    const [series, totals, pages, previous, uaRows] = await Promise.all([
      Visit.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { k: { $dateToString: { format: fmt, date: '$createdAt', timezone: TZ } }, ip: '$ip' }, hits: { $sum: 1 } } },
        { $group: { _id: '$_id.k', views: { $sum: '$hits' }, unique: { $sum: 1 } } },
      ]),
      Promise.all(RANGES.map((r) => totalsSince(sinceOf(r)))),
      Visit.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$path', views: { $sum: 1 } } },
        { $sort: { views: -1 } },
        { $limit: 8 },
      ]),
      totalsBetween(new Date(since.getTime() - span), since),
      Visit.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$ua', hits: { $sum: 1 } } },
        { $sort: { hits: -1 } },
        { $limit: 400 },
      ]),
    ])
    const devices = {}
    const browsers = {}
    for (const r of uaRows) {
      const c = classify(r._id || '')
      devices[c.device] = (devices[c.device] || 0) + r.hits
      browsers[c.browser] = (browsers[c.browser] || 0) + r.hits
    }
    const byKey = new Map(series.map((s) => [s._id, s]))
    res.json({
      range,
      series: list.map((b) => ({ label: b.label, views: (byKey.get(b.key) || {}).views || 0, unique: (byKey.get(b.key) || {}).unique || 0 })),
      totals: Object.fromEntries(RANGES.map((r, i) => [r, totals[i]])),
      topPages: pages.map((p) => ({ path: p._id, views: p.views })),
      previous,
      devices: Object.entries(devices).map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views),
      browsers: Object.entries(browsers).map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views).slice(0, 6),
    })
  } catch (err) {
    next(err)
  }
})

router.get('/visitors', async (req, res, next) => {
  try {
    const q = str(req.query.q, 45).replace(/[^0-9a-fA-F:.]/g, '')
    const match = {}
    if (q) match.ip = { $regex: `^${esc(q)}` }
    const p = page(req)

    const [out] = await Visit.aggregate([
      { $match: match },
      { $sort: { createdAt: 1 } },
      { $group: { _id: '$ip', hits: { $sum: 1 }, firstSeen: { $first: '$createdAt' }, lastSeen: { $last: '$createdAt' }, lastPath: { $last: '$path' }, ua: { $last: '$ua' }, pages: { $addToSet: '$path' } } },
      { $sort: { lastSeen: -1 } },
      {
        $facet: {
          rows: [{ $skip: (p - 1) * PER }, { $limit: PER }, { $project: { _id: 0, ip: '$_id', hits: 1, firstSeen: 1, lastSeen: 1, lastPath: 1, ua: 1, pageCount: { $size: '$pages' } } }],
          total: [{ $count: 'n' }],
        },
      },
    ]).allowDiskUse(true)
    res.json({ rows: out.rows, total: out.total[0] ? out.total[0].n : 0, page: p, perPage: PER })
  } catch (err) {
    next(err)
  }
})

// ───────── products & categories ─────────

function productInput(b, { creating }) {
  const o = b && typeof b === 'object' ? b : {}
  const out = {}
  const errors = []
  const set = (k, v, bad) => (bad ? errors.push(k) : (out[k] = v))

  if (creating || 'slug' in o) {
    const slug = str(o.slug, 60).toLowerCase()
    set('slug', slug, !/^[a-z0-9-]{2,60}$/.test(slug))
  }
  if ('category' in o || creating) set('category', o.category, !/^[a-z0-9-]{2,40}$/.test(String(o.category || '')))
  if ('subCategory' in o || creating) out.subCategory = text(o.subCategory, 40)
  if ('name' in o || creating) {
    const name = text(o.name, 120)
    set('name', name, !name)
  }
  if ('tagline' in o) out.tagline = text(o.tagline, 200)
  if ('description' in o) out.description = text(o.description, 1000, true)
  if ('features' in o) out.features = arr(o.features, 15, (f) => text(f, 200) || undefined) || []
  if ('tags' in o) out.tags = arr(o.tags, 15, (f) => text(f, 30) || undefined) || []
  if ('price' in o) {
    const n = num(o.price, { min: 0, max: 10000000, nullable: true })
    set('price', n, Number.isNaN(n))
  }
  if ('oldPrice' in o) {
    const n = num(o.oldPrice, { min: 0, max: 10000000, nullable: true })
    set('oldPrice', n, Number.isNaN(n))
  }
  if (out.oldPrice != null && out.price != null && out.oldPrice <= out.price) errors.push('oldPrice (eski fiyat, satış fiyatından yüksek olmalı)')
  if ('delivery' in o) out.delivery = text(o.delivery, 60)
  if ('images' in o) out.images = arr(o.images, 6, (m) => (typeof m === 'string' && MEDIA_URL.test(m) ? m : undefined)) || []
  if ('specs' in o) out.specs = arr(o.specs, 20, (r) => { const k = r && text(r.k, 60); const v = r && text(r.v, 200); return k && v ? { k, v } : undefined }) || []
  if ('orderFields' in o) {
    const defs = normalizeDefs(o.orderFields)
    set('orderFields', defs, defs === null)
  }
  if ('details' in o) out.details = text(o.details, 4000, true)
  if ('requirements' in o) out.requirements = arr(o.requirements, 12, (r) => text(r, 200) || undefined) || []
  if ('metaTitle' in o) out.metaTitle = text(o.metaTitle, 70)
  if ('metaDescription' in o) out.metaDescription = text(o.metaDescription, 170)
  if ('priceFrom' in o) out.priceFrom = bool(o.priceFrom)
  if ('period' in o) out.period = text(o.period, 40)
  if ('terms' in o) out.terms = (Array.isArray(o.terms) ? [...new Set(o.terms.map(Number).filter((n) => [1, 3, 6, 12].includes(n)))] : []).sort((a, b) => a - b)
  if ('deliveryDays' in o) {
    const n = num(o.deliveryDays, { min: 0, max: 365, nullable: true, int: true })
    set('deliveryDays', n, Number.isNaN(n))
  }
  if ('popular' in o) out.popular = bool(o.popular)
  if ('active' in o) out.active = bool(o.active)
  if ('sort' in o) {
    const n = num(o.sort, { min: 0, max: 10000, int: true })
    set('sort', n, Number.isNaN(n))
  }
  return { out, errors }
}

router.get('/products', async (req, res, next) => {
  try {
    await seedCatalogIfNeeded()
    const products = await Product.find().sort({ sort: 1, createdAt: 1 }).select('-__v').lean()
    res.json({ products: products.map((p) => ({ ...p, id: String(p._id), _id: undefined })), categories: await getCategories() })
  } catch (err) {
    next(err)
  }
})

router.post('/products', async (req, res, next) => {
  try {
    await seedCatalogIfNeeded()
    const { out, errors } = productInput(req.body, { creating: true })
    if (errors.length) return res.status(400).json({ message: `Geçersiz alan: ${errors.join(', ')}` })
    if (!(await getCategories()).some((c) => c.id === out.category)) return res.status(400).json({ message: 'Geçersiz kategori.' })
    if (await Product.exists({ slug: out.slug })) return res.status(409).json({ message: 'Bu kısa ad (slug) zaten kullanılıyor.' })
    const count = await Product.estimatedDocumentCount()
    const product = await Product.create({ sort: count, ...out })
    await audit.record(req, 'urun', 'URUN_EKLE', `"${out.name}" ürünü eklendi (${out.price == null ? 'teklif' : out.price + ' ₺'})`, { slug: out.slug, kategori: out.category, fiyat: out.price ?? null })
    res.status(201).json({ id: String(product._id) })
  } catch (err) {
    next(err)
  }
})

router.put('/products/:slug', async (req, res, next) => {
  try {
    const slug = str(req.params.slug, 60)
    const { out, errors } = productInput(req.body, { creating: false })
    if (errors.length) return res.status(400).json({ message: `Geçersiz alan: ${errors.join(', ')}` })
    if (out.category && !(await getCategories()).some((c) => c.id === out.category)) return res.status(400).json({ message: 'Geçersiz kategori.' })
    if (out.slug && out.slug !== slug && (await Product.exists({ slug: out.slug }))) return res.status(409).json({ message: 'Bu kısa ad (slug) başka bir üründe kullanılıyor.' })
    const before = await Product.findOne({ slug }).lean()
    const r = await Product.updateOne({ slug }, { $set: out }, { runValidators: true })
    if (!r.matchedCount) return res.status(404).json({ message: 'Ürün bulunamadı.' })
    const d = audit.diff(before, out)
    if (Object.keys(d).length) {
      const L = { price: 'fiyat', oldPrice: 'eski fiyat', name: 'ad', category: 'kategori', popular: 'popüler', active: 'yayında', slug: 'kısa ad', delivery: 'teslim süresi', priceFrom: 'başlangıç fiyatı', subCategory: 'alt kategori' }
      await audit.record(req, 'urun', d.price ? 'FIYAT_DUZENLE' : 'URUN_DUZENLE', `"${before.name}" ürünü düzenlendi → ${audit.diffText(d, L)}`, { slug, degisiklik: d })
    }
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.delete('/products/:slug', async (req, res, next) => {
  try {
    const gone = await Product.findOne({ slug: str(req.params.slug, 60) }).lean()
    const r = await Product.deleteOne({ slug: str(req.params.slug, 60) })
    if (!r.deletedCount) return res.status(404).json({ message: 'Ürün bulunamadı.' })
    await audit.record(req, 'urun', 'URUN_SIL', `"${gone.name}" ürünü silindi`, { slug: gone.slug, kategori: gone.category, fiyat: gone.price, eskiFiyat: gone.oldPrice })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// reorder the products of one category: body { category, order: [slug, ...] } (the new order of that category)
router.post('/products-reorder', async (req, res, next) => {
  try {
    const category = req.body && req.body.category
    const order = arr(req.body && req.body.order, 200, (s) => str(s, 60) || undefined)
    const ids = (await getCategories()).map((c) => c.id)
    if (!ids.includes(category) || !order || !order.length) return res.status(400).json({ message: 'Geçersiz istek.' })
    const all = await Product.find().sort({ sort: 1, createdAt: 1 }).select('slug category').lean()
    const mine = new Set(all.filter((p) => p.category === category).map((p) => p.slug))
    const wanted = order.filter((s) => mine.has(s))
    const rest = [...mine].filter((s) => !wanted.includes(s))
    const queue = [...wanted, ...rest]
    // keep the category's slots, fill them in the new order, then renumber everything
    const slugs = all.map((p) => (p.category === category ? queue.shift() : p.slug))
    await Product.bulkWrite(slugs.map((slug, i) => ({ updateOne: { filter: { slug }, update: { $set: { sort: i } } } })))
    await audit.record(req, 'urun', 'SIRALAMA', `"${category}" kategorisinde ürün sırası değiştirildi`, { yeniSira: wanted })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// rename a sub-category on every product at once
router.post('/products-rename-sub', async (req, res, next) => {
  try {
    const category = req.body && req.body.category
    const from = text(req.body && req.body.from, 40)
    const to = text(req.body && req.body.to, 40)
    const ids = (await getCategories()).map((c) => c.id)
    if (!ids.includes(category) || !from || !to) return res.status(400).json({ message: 'Geçersiz istek.' })
    const r = await Product.updateMany({ category, subCategory: from }, { $set: { subCategory: to } })
    await audit.record(req, 'urun', 'ALT_KATEGORI', `Alt kategori adı "${from}" → "${to}" (${r.modifiedCount} ürün)`, { kategori: category, onceki: from, yeni: to })
    res.json({ updated: r.modifiedCount })
  } catch (err) {
    next(err)
  }
})

// ───────── subscription term discounts ─────────
router.get('/term-discounts', async (req, res, next) => {
  try {
    const row = await Setting.findOne({ key: 'pricing:term-discounts' }).lean()
    res.json({ discounts: (row && row.value) || { 1: 0, 3: 0, 6: 0, 12: 0 } })
  } catch (err) { next(err) }
})

router.put('/term-discounts', async (req, res, next) => {
  try {
    const input = req.body && req.body.discounts || {}
    const discounts = {}
    for (const months of [1, 3, 6, 12]) {
      const value = Number(input[months] ?? 0)
      if (!Number.isFinite(value) || value < 0 || value > 90) return res.status(400).json({ message: 'İndirim oranları 0 ile 90 arasında olmalıdır.' })
      discounts[months] = Math.round(value * 100) / 100
    }
    await Setting.updateOne({ key: 'pricing:term-discounts' }, { $set: { value: discounts } }, { upsert: true })
    await audit.record(req, 'indirim', 'SURE_INDIRIM_DUZENLE', 'Abonelik sürelerine göre indirim oranları güncellendi', { discounts })
    res.json({ ok: true, discounts })
  } catch (err) { next(err) }
})

// ───────── discounts (per product or per category) ─────────
// percent > 0: the current price becomes the "old price" (or keeps the existing one) and the sale price is lowered.
// percent = 0: the discount is removed and the original price is restored. Quote-only products (no price) are skipped.
router.post('/discounts', async (req, res, next) => {
  try {
    const scope = req.body && req.body.scope
    const target = str(req.body && req.body.target, 60)
    const pct = Math.round(Number(req.body && req.body.percent))
    if (!['product', 'category'].includes(scope) || !target || !Number.isFinite(pct) || pct < 0 || pct > 90) return res.status(400).json({ message: 'İndirim 0 ile 90 arasında olmalı ve bir hedef seçilmelidir.' })
    const products = await Product.find(scope === 'product' ? { slug: target } : { category: target }).lean()
    if (!products.length) return res.status(404).json({ message: 'Bu hedefte ürün bulunamadı.' })
    const ops = []
    const changes = []
    let skipped = 0
    for (const p of products) {
      if (p.price == null) { skipped += 1; continue }
      const base = p.oldPrice && p.oldPrice > p.price ? p.oldPrice : p.price
      const price = pct === 0 ? base : Math.round(base * (1 - pct / 100))
      if (pct > 0 && price >= base) { skipped += 1; continue }
      const oldPrice = pct === 0 ? null : base
      if (price === p.price && (oldPrice || null) === (p.oldPrice || null)) continue
      ops.push({ updateOne: { filter: { slug: p.slug }, update: { $set: { price, oldPrice } } } })
      changes.push({ urun: p.name, slug: p.slug, fiyatOnceki: p.price, fiyatYeni: price, eskiFiyat: oldPrice })
    }
    if (ops.length) await Product.bulkWrite(ops)
    const what = scope === 'product' ? `"${products[0].name}" ürününe` : `"${target}" kategorisindeki ${products.length} ürüne`
    await audit.record(req, 'indirim', pct ? 'INDIRIM_UYGULA' : 'INDIRIM_KALDIR', pct ? `${what} %${pct} indirim uygulandı (${ops.length} ürün güncellendi)` : `${what} ait indirim kaldırıldı (${ops.length} ürün)`, { kapsam: scope, hedef: target, yuzde: pct, degisenler: changes.slice(0, 100), atlanan: skipped })
    res.json({ ok: true, updated: ops.length, skipped })
  } catch (err) {
    next(err)
  }
})

// ───────── activity log (read-only; there is intentionally no way to edit or delete entries) ─────────
router.get('/audit', async (req, res, next) => {
  try {
    const p = page(req)
    const AP = 40
    const filter = {}
    const cat = str(req.query.category, 20)
    if (cat) filter.category = cat
    const q = str(req.query.q, 60)
    if (q) {
      const rx = new RegExp(esc(q), 'i')
      filter.$or = [{ summary: rx }, { actor: rx }, { ip: rx }, { action: rx }]
    }
    const [rows, total] = await Promise.all([AuditLog.find(filter).sort({ seq: -1 }).skip((p - 1) * AP).limit(AP).select('-_id -prevHash').lean(), AuditLog.countDocuments(filter)])
    res.json({ rows: rows.map((r) => { let d = null; try { d = r.details ? JSON.parse(r.details) : null } catch (e) { d = null } return { ...r, details: d } }), total, page: p, perPage: AP })
  } catch (err) {
    next(err)
  }
})

router.get('/audit/verify', async (req, res, next) => {
  try {
    res.json(await audit.verify())
  } catch (err) {
    next(err)
  }
})

// ───────── photo uploads ─────────
function sniff(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length > 12 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp'
  return null
}

router.post('/media', async (req, res, next) => {
  try {
    const raw = req.body && req.body.data
    if (typeof raw !== 'string' || raw.length < 100 || raw.length > 2200000 || !/^[A-Za-z0-9+/=]+$/.test(raw)) return res.status(400).json({ message: 'Geçersiz görsel.' })
    const buf = Buffer.from(raw, 'base64')
    if (buf.length > 1600000) return res.status(400).json({ message: 'Görsel çok büyük (en fazla 1,5 MB).' })
    const mime = sniff(buf) // type comes from the file's real bytes, never from the client
    if (!mime) return res.status(400).json({ message: 'Yalnızca JPG, PNG veya WebP yüklenebilir.' })
    if ((await Media.estimatedDocumentCount()) > 600) return res.status(400).json({ message: 'Görsel depolama sınırına ulaşıldı.' })
    const doc = await Media.create({ data: buf, mime, size: buf.length })
    await audit.record(req, 'icerik', 'GORSEL_YUKLE', `Görsel yüklendi (${Math.round(buf.length / 1024)} KB, ${mime})`, { url: `/api/media/${doc._id}` })
    res.status(201).json({ url: `/api/media/${doc._id}` })
  } catch (err) {
    next(err)
  }
})

// ───────── site content (FAQ, portfolio, contact info, links, ...) ─────────
router.get('/content', async (req, res, next) => {
  try {
    const rows = await Setting.find({ key: { $in: CONTENT_KEYS.map((k) => `content:${k}`) } }).lean()
    const content = {}
    for (const r of rows) content[r.key.slice(8)] = r.value
    res.json({ content, keys: CONTENT_KEYS })
  } catch (err) {
    next(err)
  }
})

router.put('/content/:key', async (req, res, next) => {
  try {
    const key = req.params.key
    if (!CONTENT_KEYS.includes(key)) return res.status(404).json({ message: 'Bilinmeyen içerik.' })
    const value = validators[key](req.body && req.body.value)
    if (value === undefined || value === null) return res.status(400).json({ message: 'Geçersiz içerik. (Bağlantılar yalnızca https:// ile başlamalıdır.)' })
    if (key === 'categories') {
      const used = await Product.distinct('category')
      const missing = used.filter((id) => !value.some((c) => c.id === id))
      if (missing.length) return res.status(400).json({ message: `Bu kategorilerde ürün var, önce ürünleri taşıyın veya silin: ${missing.join(', ')}` })
    }
    const prevRow = await Setting.findOne({ key: `content:${key}` }).lean()
    await Setting.updateOne({ key: `content:${key}` }, { $set: { value } }, { upsert: true })
    const was = prevRow ? prevRow.value : null
    const det = Array.isArray(value) ? { oncekiAdet: Array.isArray(was) ? was.length : 0, yeniAdet: value.length } : { degisiklik: audit.diff(was || {}, value) }
    await audit.record(req, 'icerik', key === 'announcement' ? 'DUYURU' : 'ICERIK_DUZENLE', key === 'announcement' ? `Duyuru güncellendi: "${audit.clip(value.text || '', 80)}" (${value.enabled ? 'yayında' : 'kapalı'})` : `"${key}" içeriği güncellendi${Array.isArray(value) ? ` (${det.oncekiAdet} → ${det.yeniAdet} öğe)` : ''}`, { icerik: key, ...det })
    res.json({ ok: true, value })
  } catch (err) {
    next(err)
  }
})

router.delete('/content/:key', async (req, res, next) => {
  try {
    if (!CONTENT_KEYS.includes(req.params.key)) return res.status(404).json({ message: 'Bilinmeyen içerik.' })
    await Setting.deleteOne({ key: `content:${req.params.key}` })
    await audit.record(req, 'icerik', 'ICERIK_SIFIRLA', `"${req.params.key}" içeriği varsayılana döndürüldü`, { icerik: req.params.key })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ───────── support tickets ─────────
const TICKET_STATUS = ['acik', 'yanitlandi', 'kapali']

router.get('/tickets', async (req, res, next) => {
  try {
    const filter = {}
    if (TICKET_STATUS.includes(req.query.status)) filter.status = req.query.status
    const q = str(req.query.q, 60)
    if (q) {
      const rx = new RegExp(esc(q), 'i')
      filter.$or = [{ ticketNo: rx }, { name: rx }, { email: rx }, { subject: rx }, { message: rx }]
    }
    const p = page(req)
    const [rows, total, unread] = await Promise.all([
      Message.find(filter).sort({ unreadByAdmin: -1, updatedAt: -1 }).skip((p - 1) * PER).limit(PER).lean(),
      Message.countDocuments(filter),
      Message.countDocuments({ unreadByAdmin: true }),
    ])
    res.json({ tickets: rows.map((t) => ({ ...t, _id: undefined, __v: undefined, user: t.user ? String(t.user) : null })), total, unread, page: p, perPage: PER })
  } catch (err) {
    next(err)
  }
})

router.get('/tickets/:ticketNo', async (req, res, next) => {
  try {
    const t = await Message.findOneAndUpdate({ ticketNo: str(req.params.ticketNo, 40) }, { $set: { unreadByAdmin: false } }, { new: true }).lean()
    if (!t) return res.status(404).json({ message: 'Talep bulunamadı.' })
    res.json({ ticket: { ...t, _id: undefined, __v: undefined, user: t.user ? String(t.user) : null } })
  } catch (err) {
    next(err)
  }
})

router.post('/tickets/:ticketNo/reply', async (req, res, next) => {
  try {
    const body = str(req.body && req.body.text, 3000, true)
    if (body.length < 2) return res.status(400).json({ message: 'Yanıt boş olamaz.' })
    const t = await Message.findOne({ ticketNo: str(req.params.ticketNo, 40) })
    if (!t) return res.status(404).json({ message: 'Talep bulunamadı.' })
    if (t.replies.length >= 100) return res.status(400).json({ message: 'Mesaj sınırına ulaşıldı.' })
    const imgs = arr(req.body && req.body.images, 3, (m) => (typeof m === 'string' && MEDIA_URL.test(m) ? m : undefined)) || []
    t.replies.push({ from: 'admin', text: body, images: imgs })
    t.status = 'yanitlandi'
    t.unreadByUser = true // the customer sees a "new reply" marker in their panel
    t.unreadByAdmin = false
    await t.save()
    await audit.record(req, 'destek', 'TALEP_YANIT', `${t.ticketNo} numaralı talebe yanıt verildi`, { talep: t.ticketNo, yanit: audit.clip(body, 400) })
    live.toUser(t.user, 'ticket', { action: 'reply', id: t.ticketNo, label: t.subject })
    live.toAdmin('ticket', { action: 'reply-admin', id: t.ticketNo, label: t.subject })
    mailer.ticketReply(t)
    res.status(201).json({ ok: true, replies: t.replies })
  } catch (err) {
    next(err)
  }
})

router.patch('/tickets/:ticketNo', async (req, res, next) => {
  try {
    if (!TICKET_STATUS.includes(req.body && req.body.status)) return res.status(400).json({ message: 'Geçersiz durum.' })
    const r = await Message.updateOne({ ticketNo: str(req.params.ticketNo, 40) }, { $set: { status: req.body.status } })
    if (!r.matchedCount) return res.status(404).json({ message: 'Talep bulunamadı.' })
    const tk = await Message.findOne({ ticketNo: str(req.params.ticketNo, 40) }).select('user subject ticketNo').lean()
    if (tk) live.toUser(tk.user, 'ticket', { action: 'status', id: tk.ticketNo, label: tk.subject, status: req.body.status })
    live.toAdmin('ticket', { action: 'status', id: str(req.params.ticketNo, 40) })
    await audit.record(req, 'destek', 'TALEP_DURUM', `${str(req.params.ticketNo, 40)} talebinin durumu "${req.body.status}" yapıldı`, { talep: str(req.params.ticketNo, 40), durum: req.body.status })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.delete('/tickets/:ticketNo', async (req, res, next) => {
  try {
    const gone = await Message.findOne({ ticketNo: str(req.params.ticketNo, 40) }).lean()
    await Message.deleteOne({ ticketNo: str(req.params.ticketNo, 40) })
    if (gone) { live.toUser(gone.user, 'ticket', { action: 'deleted', id: gone.ticketNo }); live.toAdmin('ticket', { action: 'deleted', id: gone.ticketNo }) }
    if (gone) await audit.record(req, 'destek', 'TALEP_SIL', `${gone.ticketNo} numaralı destek talebi silindi (${gone.name}, "${audit.clip(gone.subject || '', 80)}")`, { talep: gone.ticketNo, ad: gone.name, eposta: gone.email, konu: gone.subject, yanitSayisi: (gone.replies || []).length })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ───────── orders ─────────
const ORDER_STATUS = ['yeni', 'onaylandi', 'hazirlaniyor', 'teslim-edildi', 'iptal']

router.get('/orders', async (req, res, next) => {
  try {
    const filter = ORDER_STATUS.includes(req.query.status) ? { status: req.query.status } : {}
    const q = str(req.query.q, 60)
    if (q) {
      const rx = new RegExp(esc(q), 'i')
      filter.$or = [{ orderNo: rx }, { productName: rx }, { 'customer.name': rx }, { 'customer.email': rx }, { 'customer.discord': rx }]
    }
    const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? new Date(`${v}T00:00:00`) : null)
    const from = day(req.query.from)
    const to = day(req.query.to)
    if (from || to) filter.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lt: new Date(to.getTime() + 86400000) } : {}) }
    const prod = str(req.query.product, 60)
    if (/^[a-z0-9-]{2,60}$/.test(prod)) filter.productSlug = prod
    if (PAYMENT.includes(req.query.payment)) filter.paymentStatus = req.query.payment
    const SORTS = { new: { createdAt: -1 }, old: { createdAt: 1 }, price_desc: { price: -1, createdAt: -1 }, price_asc: { price: 1, createdAt: -1 } }
    const sort = SORTS[req.query.sort] || SORTS.new
    const p = page(req)
    const [rows, total, counts] = await Promise.all([
      Order.find(filter).sort(sort).skip((p - 1) * PER).limit(PER).select('-__v').lean(),
      Order.countDocuments(filter),
      Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ])
    res.json({ orders: rows.map((o) => ({ ...o, _id: undefined, user: o.user ? String(o.user) : null, fields: publicFields(o.fields) })), total, page: p, perPage: PER, counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) })
  } catch (err) {
    next(err)
  }
})

// Reveal a stored secret (decrypted only on request; every access is logged without the value)
router.get('/orders/:orderNo/secret', async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNo: str(req.params.orderNo, 40) }).select('orderNo fields')
    const f = order && order.fields.find((x) => x.secret && x.key === str(req.query.key, 30))
    if (!f || !f.value) return res.status(404).json({ message: 'Kayıtlı gizli bilgi yok (silinmiş olabilir).' })
    console.warn(`[audit] admin viewed secret "${f.key}" of order ${order.orderNo}`)
    await audit.record(req, 'siparis', 'GIZLI_GORUNTULE', `${order.orderNo} siparişinin gizli bilgisi görüntülendi (${f.key})`, { siparis: order.orderNo, alan: f.key })
    res.json({ value: decrypt(f.value) })
  } catch (err) {
    next(err)
  }
})

router.delete('/orders/:orderNo/secret', async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNo: str(req.params.orderNo, 40) })
    if (!order) return res.status(404).json({ message: 'Sipariş bulunamadı.' })
    order.fields.forEach((f) => { if (f.secret) f.value = '' })
    order.secretsPurgedAt = new Date()
    await order.save()
    console.warn(`[audit] admin purged secrets of order ${order.orderNo}`)
    await audit.record(req, 'siparis', 'GIZLI_SIL', `${order.orderNo} siparişinin gizli bilgileri kalıcı silindi`, { siparis: order.orderNo })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.patch('/orders/:orderNo', async (req, res, next) => {
  try {
    if (!ORDER_STATUS.includes(req.body && req.body.status)) return res.status(400).json({ message: 'Geçersiz durum.' })
    const order = await Order.findOne({ orderNo: str(req.params.orderNo, 40) })
    if (!order) return res.status(404).json({ message: 'Sipariş bulunamadı.' })
    if (order.status !== req.body.status) {
      const was = order.status
      order.status = req.body.status
      await audit.record(req, 'siparis', 'SIPARIS_DURUM', `${order.orderNo} siparişi (${order.productName}, ${order.customer.name}) durumu ${was} → ${req.body.status}`, { siparis: order.orderNo, urun: order.productName, tutar: order.price, onceki: was, yeni: req.body.status })
      order.history.push({ status: req.body.status })
      if (req.body.status === 'iptal' && !order.cancelledBy) order.cancelledBy = 'admin'
      // delivered or cancelled: the customer's bot token is no longer needed, so it is wiped
      if (['teslim-edildi', 'iptal'].includes(req.body.status)) {
        order.fields.forEach((f) => { if (f.secret) f.value = '' })
        order.secretsPurgedAt = new Date()
      }
      await order.save()
      if (req.body.status === 'teslim-edildi' && was !== 'teslim-edildi') {
        try { await sendOrderDelivered(order) } catch (discordError) { console.error('[discord:orders] delivery notification failed:', discordError.message) }
      }
      discordEvents.orderEvent(req.body.status, order)
      live.toUser(order.user, 'order', { action: 'status', id: order.orderNo, label: order.productName, status: order.status })
      live.toAdmin('order', { action: 'status', id: order.orderNo, label: order.productName, status: order.status })
      mailer.orderStatus(order)
    }
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// Sipariş silme (test siparişlerini temizlemek için). Her silme, silinen siparişin özetiyle işlem kaydına yazılır.
async function removeOrders(req, orderNos) {
  const orders = await Order.find({ orderNo: { $in: orderNos } }).select('orderNo productName price status user customer createdAt').lean()
  if (!orders.length) return 0
  await Order.deleteMany({ _id: { $in: orders.map((o) => o._id) } })
  const line = (o) => `${o.orderNo} · ${o.productName} · ${o.price} ₺ · ${o.status} · ${(o.customer && o.customer.name) || '-'}`
  const one = orders.length === 1
  await audit.record(
    req,
    'siparis',
    one ? 'SIPARIS_SIL' : 'SIPARIS_TOPLU_SIL',
    one ? `${orders[0].orderNo} siparişi silindi (${orders[0].productName}, ${(orders[0].customer && orders[0].customer.name) || '-'}, ${orders[0].status})` : `${orders.length} sipariş silindi (${audit.clip(orders.map((o) => o.orderNo).join(', '), 200)})`,
    { adet: orders.length, siparisler: orders.map((o) => ({ siparis: line(o), eposta: o.customer && o.customer.email, olusturma: o.createdAt })) }
  )
  for (const o of orders) live.toUser(o.user, 'order', { action: 'deleted', id: o.orderNo, label: o.productName })
  live.toAdmin('order', { action: 'deleted', label: `${orders.length} sipariş` })
  return orders.length
}

router.delete('/orders/:orderNo', async (req, res, next) => {
  try {
    const n = await removeOrders(req, [str(req.params.orderNo, 40)])
    if (!n) return res.status(404).json({ message: 'Sipariş bulunamadı.' })
    res.json({ ok: true, deleted: n })
  } catch (err) {
    next(err)
  }
})

// toplu silme: { orderNos: [...] } (en fazla 100)
router.post('/orders-delete', async (req, res, next) => {
  try {
    const list = arr(req.body && req.body.orderNos, 100, (s) => str(s, 40) || undefined)
    if (!list || !list.length) return res.status(400).json({ message: 'Silinecek sipariş seçilmedi.' })
    const n = await removeOrders(req, list)
    res.json({ ok: true, deleted: n })
  } catch (err) {
    next(err)
  }
})

// ───────── reviews (moderation) ─────────
router.get('/reviews', async (req, res, next) => {
  try {
    const filter = ['pending', 'approved', 'rejected'].includes(req.query.status) ? { status: req.query.status } : {}
    const rows = await Review.find(filter).sort({ createdAt: -1 }).limit(200).populate('user', 'email').lean()
    res.json({ reviews: rows.map((r) => ({ id: String(r._id), name: r.name, email: r.user ? r.user.email : '', rating: r.rating, text: r.text, product: r.product, verified: r.verified, status: r.status, createdAt: r.createdAt })) })
  } catch (err) {
    next(err)
  }
})

const objectId = (v) => (/^[a-f0-9]{24}$/i.test(String(v)) ? String(v) : null)

router.patch('/reviews/:id', async (req, res, next) => {
  try {
    const id = objectId(req.params.id)
    if (!id || !['pending', 'approved', 'rejected'].includes(req.body && req.body.status)) return res.status(400).json({ message: 'Geçersiz istek.' })
    const review = await Review.findById(id)
    if (!review) return res.status(404).json({ message: 'Yorum bulunamadı.' })
    const wasStatus = review.status
    review.status = req.body.status
    review.verified = Boolean(await Order.exists({ user: review.user, status: 'teslim-edildi' }))
    await review.save()
    live.toAdmin('review', { action: 'status', id: String(review._id) })
    await audit.record(req, 'yorum', 'YORUM_DURUM', `${review.name} adlı kişinin yorumu ${wasStatus} → ${req.body.status}`, { yorum: String(review._id), metin: audit.clip(review.text, 300), onceki: wasStatus, yeni: req.body.status })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.delete('/reviews/:id', async (req, res, next) => {
  try {
    const id = objectId(req.params.id)
    if (!id) return res.status(400).json({ message: 'Geçersiz istek.' })
    const gone = await Review.findById(id).lean()
    await Review.deleteOne({ _id: id })
    if (gone) await audit.record(req, 'yorum', 'YORUM_SIL', `${gone.name} adlı kişinin yorumu silindi`, { puan: gone.rating, metin: audit.clip(gone.text, 400), urun: gone.product })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ───────── customers ─────────
router.get('/users', async (req, res, next) => {
  try {
    const p = page(req)
    const filter = {}
    if (req.query.status === 'blocked') filter.disabled = true
    const q = str(req.query.q, 60)
    if (q) {
      const rx = new RegExp(esc(q), 'i')
      filter.$or = [{ name: rx }, { email: rx }]
    }
    const [rows, total] = await Promise.all([
      User.find(filter).sort({ new: { createdAt: -1 }, old: { createdAt: 1 }, name: { name: 1 } }[req.query.sort] || { createdAt: -1 }).skip((p - 1) * PER).limit(PER).lean(),
      User.countDocuments(filter),
    ])
    const ids = rows.map((u) => u._id)
    const count = async (Model) => Object.fromEntries((await Model.aggregate([{ $match: { user: { $in: ids } } }, { $group: { _id: '$user', n: { $sum: 1 } } }])).map((r) => [String(r._id), r.n]))
    const [orders, tickets, reviews] = await Promise.all([count(Order), count(Message), count(Review)])
    res.json({
      users: rows.map((u) => ({
        id: String(u._id), name: u.name, email: u.email, google: Boolean(u.googleId), discord: Boolean(u.discordId), emailVerified: u.emailVerified, createdAt: u.createdAt,
        disabled: Boolean(u.disabled), termsAcceptedAt: u.termsAcceptedAt || null, orders: orders[String(u._id)] || 0, tickets: tickets[String(u._id)] || 0, reviews: reviews[String(u._id)] || 0,
      })),
      total,
      page: p,
      perPage: PER,
    })
  } catch (err) {
    next(err)
  }
})

// block / unblock: a blocked customer cannot log in, order, review or write tickets
router.patch('/users/:id', async (req, res, next) => {
  try {
    const id = objectId(req.params.id)
    if (!id || typeof (req.body && req.body.disabled) !== 'boolean') return res.status(400).json({ message: 'Geçersiz istek.' })
    const u = await User.findByIdAndUpdate(id, { $set: { disabled: req.body.disabled, disabledAt: req.body.disabled ? new Date() : null } })
    if (!u) return res.status(404).json({ message: 'Müşteri bulunamadı.' })
    if (req.body.disabled) require('../middleware/auth').blocked.add(id)
    else require('../middleware/auth').blocked.delete(id)
    console.warn(`[audit] admin ${req.body.disabled ? 'blocked' : 'unblocked'} user ${id}`)
    live.toAdmin('user', { action: 'status', id })
    await audit.record(req, 'musteri', req.body.disabled ? 'MUSTERI_ENGELLE' : 'MUSTERI_ENGEL_KALDIR', `${u.name} <${u.email}> müşterisi ${req.body.disabled ? 'engellendi' : 'engeli kaldırıldı'}`, { musteri: String(u._id), ad: u.name, eposta: u.email })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// delete a customer account: orders/tickets are kept anonymously (accounting), reviews are removed
router.delete('/users/:id', async (req, res, next) => {
  try {
    const id = objectId(req.params.id)
    if (!id) return res.status(400).json({ message: 'Geçersiz istek.' })
    const u = await User.findById(id)
    if (!u) return res.status(404).json({ message: 'Müşteri bulunamadı.' })
    await Promise.all([
      Order.updateMany({ user: u._id }, { $set: { user: null } }),
      Message.updateMany({ user: u._id }, { $set: { user: null } }),
      Review.deleteMany({ user: u._id }),
    ])
    await User.deleteOne({ _id: u._id })
    live.toAdmin('user', { action: 'deleted', id })
    await audit.record(req, 'musteri', 'MUSTERI_SIL', `${u.name} <${u.email}> müşteri hesabı silindi`, { musteri: String(u._id), ad: u.name, eposta: u.email, kayitTarihi: u.createdAt, google: Boolean(u.googleId), discord: Boolean(u.discordId) })
    require('../middleware/auth').blocked.delete(id)
    console.warn(`[audit] admin deleted user ${id}`)
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ───────── ödeme takibi, müşteriye görünen notlar, yönetici iç notu ─────────
const PAYMENT = ['bekliyor', 'odendi', 'iade']
router.patch('/orders/:orderNo/payment', async (req, res, next) => {
  try {
    const status = req.body && req.body.status
    if (!PAYMENT.includes(status)) return res.status(400).json({ message: 'Geçersiz ödeme durumu.' })
    const order = await Order.findOne({ orderNo: str(req.params.orderNo, 40) })
    if (!order) return res.status(404).json({ message: 'Sipariş bulunamadı.' })
    const was = order.paymentStatus
    order.paymentStatus = status
    order.paidAt = status === 'odendi' ? order.paidAt || new Date() : null
    await order.save()
    await audit.record(req, 'siparis', 'ODEME_DURUM', `${order.orderNo} siparişinin ödeme durumu ${was} → ${status} (${order.price} ₺)`, { siparis: order.orderNo, tutar: order.price, onceki: was, yeni: status })
    live.toUser(order.user, 'order', { action: 'payment', id: order.orderNo, label: order.productName, status: order.status })
    live.toAdmin('order', { action: 'payment', id: order.orderNo, label: order.productName })
    res.json({ ok: true, paymentStatus: order.paymentStatus, paidAt: order.paidAt })
  } catch (err) {
    next(err)
  }
})

router.patch('/orders/:orderNo/meta', async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNo: str(req.params.orderNo, 40) })
    if (!order) return res.status(404).json({ message: 'Sipariş bulunamadı.' })
    const b = req.body || {}
    const before = { adminNote: order.adminNote, deliveryInfo: order.deliveryInfo, paymentNote: order.paymentNote }
    if ('adminNote' in b) order.adminNote = text(b.adminNote, 1000, true)
    if ('deliveryInfo' in b) order.deliveryInfo = text(b.deliveryInfo, 2000, true)
    if ('paymentNote' in b) order.paymentNote = text(b.paymentNote, 600, true)
    await order.save()
    const d = audit.diff(before, { adminNote: order.adminNote, deliveryInfo: order.deliveryInfo, paymentNote: order.paymentNote })
    if (Object.keys(d).length) await audit.record(req, 'siparis', 'SIPARIS_NOT', `${order.orderNo} siparişinin notları güncellendi (${Object.keys(d).join(', ')})`, { siparis: order.orderNo, degisiklik: d })
    live.toUser(order.user, 'order', { action: 'update', id: order.orderNo, label: order.productName, status: order.status })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ───────── kupon kodları ─────────
const couponInput = (b) => {
  const o = b && typeof b === 'object' ? b : {}
  const code = String(o.code || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30)
  const percent = num(o.percent, { min: 1, max: 90, int: true })
  const minTotal = num(o.minTotal, { min: 0, max: 10000000, nullable: true }) || 0
  const maxUses = num(o.maxUses, { min: 0, max: 1000000, nullable: true, int: true }) || 0
  const end = o.expiresAt ? new Date(o.expiresAt) : null
  return { code, percent, minTotal, maxUses, oncePerUser: bool(o.oncePerUser), active: o.active === undefined ? true : bool(o.active), expiresAt: end && !Number.isNaN(end.getTime()) ? end : null, note: text(o.note, 120) }
}

router.get('/coupons', async (req, res, next) => {
  try {
    res.json({ coupons: (await Coupon.find().sort({ createdAt: -1 }).limit(200).lean()).map((c) => ({ ...c, id: String(c._id), _id: undefined, __v: undefined })) })
  } catch (err) {
    next(err)
  }
})

router.post('/coupons', async (req, res, next) => {
  try {
    const c = couponInput(req.body)
    if (c.code.length < 3 || Number.isNaN(c.percent)) return res.status(400).json({ message: 'Kod en az 3 karakter olmalı ve indirim 1-90 arasında olmalıdır.' })
    if (await Coupon.exists({ code: c.code })) return res.status(409).json({ message: 'Bu kupon kodu zaten var.' })
    await Coupon.create(c)
    await audit.record(req, 'indirim', 'KUPON_EKLE', `${c.code} kuponu oluşturuldu (%${c.percent})`, { kod: c.code, yuzde: c.percent, minTutar: c.minTotal, limit: c.maxUses, bitis: c.expiresAt })
    res.status(201).json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.put('/coupons/:id', async (req, res, next) => {
  try {
    const id = objectId(req.params.id)
    if (!id) return res.status(400).json({ message: 'Geçersiz istek.' })
    const c = couponInput(req.body)
    if (Number.isNaN(c.percent)) return res.status(400).json({ message: 'İndirim 1-90 arasında olmalıdır.' })
    delete c.code // kod değiştirilemez
    const before = await Coupon.findById(id).lean()
    if (!before) return res.status(404).json({ message: 'Kupon bulunamadı.' })
    await Coupon.updateOne({ _id: id }, { $set: c })
    await audit.record(req, 'indirim', 'KUPON_DUZENLE', `${before.code} kuponu güncellendi`, { kod: before.code, degisiklik: audit.diff(before, c) })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.delete('/coupons/:id', async (req, res, next) => {
  try {
    const id = objectId(req.params.id)
    if (!id) return res.status(400).json({ message: 'Geçersiz istek.' })
    const gone = await Coupon.findByIdAndDelete(id).lean()
    if (!gone) return res.status(404).json({ message: 'Kupon bulunamadı.' })
    await audit.record(req, 'indirim', 'KUPON_SIL', `${gone.code} kuponu silindi (${gone.usedCount} kullanım)`, { kod: gone.code, kullanim: gone.usedCount })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ───────── dışa aktarma (CSV) ─────────
const EXPORT_MAX = 20000
function sendCsv(res, name, csv) {
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"` })
  res.send(csv)
}
const dt = (d) => (d ? new Date(d).toISOString().replace('T', ' ').slice(0, 16) : '')

router.get('/export/:kind', async (req, res, next) => {
  try {
    const kind = req.params.kind
    if (kind === 'orders') {
      const rows = await Order.find().sort({ createdAt: -1 }).limit(EXPORT_MAX).select('-fields -__v').lean() // gizli / kurulum alanları dışa aktarılmaz
      await audit.record(req, 'sistem', 'DISA_AKTAR', `Siparişler CSV olarak indirildi (${rows.length} kayıt)`, { tur: 'siparisler', adet: rows.length })
      return sendCsv(res, 'siparisler', toCsv(rows, [
        { label: 'Sipariş no', key: 'orderNo' }, { label: 'Tarih', get: (o) => dt(o.createdAt) }, { label: 'Ürün', key: 'productName' },
        { label: 'Müşteri', get: (o) => o.customer && o.customer.name }, { label: 'E-posta', get: (o) => o.customer && o.customer.email },
        { label: 'Süre (ay)', key: 'termMonths' }, { label: 'Tutar (TL)', key: 'price' }, { label: 'Kupon', key: 'couponCode' }, { label: 'Durum', key: 'status' },
        { label: 'Ödeme', key: 'paymentStatus' }, { label: 'Ödeme tarihi', get: (o) => dt(o.paidAt) }, { label: 'Yönetici notu', key: 'adminNote' },
      ]))
    }
    if (kind === 'customers') {
      const rows = await User.find().sort({ createdAt: -1 }).limit(EXPORT_MAX).lean()
      const counts = Object.fromEntries((await Order.aggregate([{ $match: { user: { $ne: null } } }, { $group: { _id: '$user', n: { $sum: 1 }, spent: { $sum: { $cond: [{ $ne: ['$status', 'iptal'] }, '$price', 0] } } } }])).map((r) => [String(r._id), r]))
      await audit.record(req, 'sistem', 'DISA_AKTAR', `Müşteriler CSV olarak indirildi (${rows.length} kayıt)`, { tur: 'musteriler', adet: rows.length })
      return sendCsv(res, 'musteriler', toCsv(rows, [
        { label: 'Ad', key: 'name' }, { label: 'E-posta', key: 'email' }, { label: 'E-posta doğrulandı', get: (u) => (u.emailVerified ? 'Evet' : 'Hayır') },
        { label: 'Giriş yöntemi', get: (u) => [u.passwordHash !== undefined ? 'E-posta' : '', u.googleId ? 'Google' : '', u.discordId ? 'Discord' : ''].filter(Boolean).join(' + ') || 'E-posta' },
        { label: 'Sipariş sayısı', get: (u) => (counts[String(u._id)] || {}).n || 0 }, { label: 'Toplam tutar (TL)', get: (u) => (counts[String(u._id)] || {}).spent || 0 },
        { label: 'Engelli', get: (u) => (u.disabled ? 'Evet' : 'Hayır') }, { label: 'Kayıt tarihi', get: (u) => dt(u.createdAt) },
      ]))
    }
    if (kind === 'tickets') {
      const rows = await Message.find().sort({ createdAt: -1 }).limit(EXPORT_MAX).lean()
      await audit.record(req, 'sistem', 'DISA_AKTAR', `Destek talepleri CSV olarak indirildi (${rows.length} kayıt)`, { tur: 'talepler', adet: rows.length })
      return sendCsv(res, 'destek-talepleri', toCsv(rows, [
        { label: 'Kayıt no', key: 'ticketNo' }, { label: 'Tarih', get: (t) => dt(t.createdAt) }, { label: 'Ad', key: 'name' }, { label: 'E-posta', key: 'email' },
        { label: 'Konu', key: 'subject' }, { label: 'Sipariş no', key: 'orderNo' }, { label: 'Durum', key: 'status' }, { label: 'Mesaj sayısı', get: (t) => 1 + (t.replies || []).length }, { label: 'Son güncelleme', get: (t) => dt(t.updatedAt) },
      ]))
    }
    res.status(404).json({ message: 'Bilinmeyen dışa aktarma türü.' })
  } catch (err) {
    next(err)
  }
})

// ───────── bakım: kullanılmayan görseller ─────────
router.get('/maintenance', async (req, res, next) => {
  try {
    const r = await cleanup.report()
    const [orders, users, tickets, coupons] = await Promise.all([Order.estimatedDocumentCount(), User.estimatedDocumentCount(), Message.estimatedDocumentCount(), Coupon.estimatedDocumentCount()])
    res.json({ media: { total: r.total, totalBytes: r.totalBytes, orphanCount: r.orphanCount, orphanBytes: r.orphanBytes }, counts: { orders, users, tickets, coupons }, mail: mailer.enabled })
  } catch (err) {
    next(err)
  }
})

router.post('/maintenance/cleanup', async (req, res, next) => {
  try {
    const r = await cleanup.run()
    await audit.record(req, 'sistem', 'GORSEL_TEMIZLE', `Kullanılmayan görseller temizlendi (${r.deleted} dosya, ${Math.round(r.freedBytes / 1024)} KB)`, { silinen: r.deleted, bosalan: r.freedBytes })
    res.json({ ok: true, deleted: r.deleted, freedBytes: r.freedBytes })
  } catch (err) {
    next(err)
  }
})


// Payment provider settings: environment-specific credentials are encrypted at rest.
const paymentFields = {
  iyzico: ['apiKey', 'secretKey'],
  paytr: ['merchantId', 'merchantKey', 'merchantSalt'],
}
const paymentPublic = (v = {}) => {
  const envs = {}
  for (const env of ['sandbox', 'production']) {
    const c = (v.credentials && v.credentials[env]) || {}
    const legacy = env === (v.environment || 'sandbox')
    envs[env] = {
      iyzico: { apiKeyConfigured: Boolean(c.iyzico?.apiKeyBox || (legacy && v.apiKeyBox)), secretKeyConfigured: Boolean(c.iyzico?.secretKeyBox || (legacy && v.secretKeyBox)) },
      paytr: Object.fromEntries(paymentFields.paytr.map((k) => [k + 'Configured', Boolean(c.paytr?.[k + 'Box'])])),
    }
  }
  return { mode: ['manual', 'iyzico', 'paytr'].includes(v.mode) ? v.mode : 'manual', environment: v.environment === 'production' ? 'production' : 'sandbox', credentials: envs, merchantPageUrl: v.merchantPageUrl || '' }
}
router.get('/payment-settings', async (req, res, next) => {
  try {
    const row = await Setting.findOne({ key: 'payment:provider' }).lean()
    res.json(paymentPublic((row && row.value) || {}))
  } catch (e) { next(e) }
})
router.put('/payment-settings', async (req, res, next) => {
  try {
    const b = req.body || {}
    const mode = ['manual', 'iyzico', 'paytr'].includes(b.mode) ? b.mode : null
    const environment = ['sandbox', 'production'].includes(b.environment) ? b.environment : null
    if (!mode || !environment) return res.status(400).json({ message: 'Geçersiz ödeme ayarı.' })
    const oldRow = await Setting.findOne({ key: 'payment:provider' }).lean()
    const old = (oldRow && oldRow.value) || {}
    const credentials = { sandbox: { ...(old.credentials?.sandbox || {}) }, production: { ...(old.credentials?.production || {}) } }
    // Migrate the previous single-environment iyzico fields without losing saved keys.
    const oldEnv = old.environment === 'production' ? 'production' : 'sandbox'
    if (!credentials[oldEnv].iyzico && (old.apiKeyBox || old.secretKeyBox)) credentials[oldEnv].iyzico = { apiKeyBox: old.apiKeyBox || '', secretKeyBox: old.secretKeyBox || '' }
    const incoming = b.credentials && b.credentials[environment] || {}
    for (const provider of ['iyzico', 'paytr']) {
      const next = { ...(credentials[environment][provider] || {}) }
      for (const field of paymentFields[provider]) {
        const raw = typeof incoming[provider]?.[field] === 'string' ? incoming[provider][field].trim() : ''
        if (raw.length > 500 || /[\r\n]/.test(raw)) return res.status(400).json({ message: `${field} alanı geçersiz.` })
        if (raw) next[field + 'Box'] = encrypt(raw)
      }
      if (Object.keys(next).length) credentials[environment][provider] = next
    }
    const merchantPageUrl = typeof b.merchantPageUrl === 'string' ? b.merchantPageUrl.trim() : (old.merchantPageUrl || '')
    if (merchantPageUrl && (!/^https:\/\//i.test(merchantPageUrl) || merchantPageUrl.length > 500)) return res.status(400).json({ message: 'Bağlantı HTTPS olmalı ve 500 karakteri aşmamalı.' })
    const selected = credentials[environment][mode] || {}
    const required = paymentFields[mode] || []
    if (mode !== 'manual' && required.some((k) => !selected[k + 'Box'])) return res.status(400).json({ message: `${mode} için ${required.join(', ')} bilgilerinin tamamı gereklidir. Seçili ortamın anahtarlarını girin.` })
    const value = { mode, environment, credentials, merchantPageUrl }
    await Setting.updateOne({ key: 'payment:provider' }, { $set: { value } }, { upsert: true })
    await audit.record(req, 'ayar', 'ODEME_AYARLARI', `Ödeme sağlayıcısı ${mode} olarak ayarlandı`, { mode, environment })
    res.json({ ok: true, ...paymentPublic(value) })
  } catch (e) { next(e) }
})
router.post('/payment-settings/test', async (req, res, next) => {
  try {
    const b = req.body || {}
    const provider = b.provider === 'paytr' ? 'paytr' : b.provider === 'iyzico' ? 'iyzico' : null
    const environment = b.environment === 'production' ? 'production' : b.environment === 'sandbox' ? 'sandbox' : null
    if (!provider || !environment) return res.status(400).json({ message: 'Test sağlayıcısı veya ortamı geçersiz.' })
    const fields = paymentFields[provider]
    const supplied = b.credentials && b.credentials[environment] && b.credentials[environment][provider] || {}
    const row = await Setting.findOne({ key: 'payment:provider' }).lean()
    const stored = row?.value?.credentials?.[environment]?.[provider] || {}
    const legacy = provider === 'iyzico' && environment === (row?.value?.environment || 'sandbox') ? row?.value || {} : {}
    const values = {}
    for (const field of fields) {
      const raw = typeof supplied[field] === 'string' ? supplied[field].trim() : ''
      const box = raw ? encrypt(raw) : stored[field + 'Box'] || (field === 'apiKey' ? legacy.apiKeyBox : field === 'secretKey' ? legacy.secretKeyBox : '')
      if (!box) return res.status(400).json({ message: `${field} bilgisi eksik.` })
      values[field] = raw || decrypt(box)
    }
    const crypto = require('crypto')
    const base = environment === 'sandbox' ? 'https://sandbox-api.iyzipay.com' : 'https://api.iyzipay.com'
    if (provider === 'iyzico') {
      const uri = '/payment/iyzipos/checkoutform/initialize/auth/ecom'
      const randomKey = `${Date.now()}${crypto.randomBytes(6).toString('hex')}`
      const body = { locale: 'tr', conversationId: `VXTEST${Date.now()}`, price: '1.00', paidPrice: '1.00', currency: 'TRY', basketId: `VXTEST${Date.now()}`, paymentGroup: 'PRODUCT', callbackUrl: `${config.publicUrl}/api/payments/iyzico/callback`, enabledInstallments: [1], buyer: { id: 'VX-TEST', name: 'Test', surname: 'User', identityNumber: '11111111111', email: 'test@example.com', gsmNumber: '+905000000000', registrationAddress: 'Test adresi', city: 'Istanbul', country: 'Turkey', ip: '8.8.8.8' }, billingAddress: { address: 'Test adresi', contactName: 'Test User', city: 'Istanbul', country: 'Turkey' }, basketItems: [{ id: 'VX-TEST', price: '1.00', name: 'Bağlantı testi', category1: 'Test', itemType: 'VIRTUAL' }] }
      const payload = JSON.stringify(body)
      const signature = crypto.createHmac('sha256', values.secretKey).update(randomKey + uri + payload).digest('hex')
      const auth = Buffer.from(`apiKey:${values.apiKey}&randomKey:${randomKey}&signature:${signature}`).toString('base64')
      const response = await fetch(base + uri, { method: 'POST', headers: { Authorization: `IYZWSv2 ${auth}`, 'x-iyzi-rnd': randomKey, 'Content-Type': 'application/json' }, body: payload, signal: AbortSignal.timeout(15000) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data.status !== 'success' || !data.token) return res.status(400).json({ message: data.errorMessage || `iyzico bağlantı testi başarısız (${data.errorCode || response.status}).` })
      return res.json({ ok: true, message: `${environment === 'sandbox' ? 'Test' : 'Canlı'} iyzico API bağlantısı başarılı. Test ödeme formu başlatıldı; tahsilat yapılmadı.` })
    }
    const merchantId = values.merchantId
    const merchantKey = values.merchantKey
    const merchantSalt = values.merchantSalt
    const userIp = require('../utils/clientIp').clientIp(req) !== 'unknown' ? require('../utils/clientIp').clientIp(req) : '8.8.8.8'
    const merchantOid = `VXTEST${Date.now()}`
    const email = 'test@example.com'
    const amount = '100'
    const basket = Buffer.from(JSON.stringify([['Vexstar bağlantı testi', '1.00']])).toString('base64')
    const noInstallment = '1', maxInstallment = '0', currency = 'TL', testMode = '1'
    const hashText = merchantId + userIp + merchantOid + email + amount + basket + noInstallment + maxInstallment + currency + testMode + merchantSalt
    const token = crypto.createHmac('sha256', merchantKey).update(hashText).digest('base64')
    const form = new URLSearchParams({ merchant_id: merchantId, user_ip: userIp, merchant_oid: merchantOid, email, payment_amount: amount, paytr_token: token, user_basket: basket, no_installment: noInstallment, max_installment: maxInstallment, currency, test_mode: testMode, debug_on: '1', timeout_limit: '5', lang: 'tr', user_name: 'Test User', user_address: 'Test adresi', user_phone: '05555555555', merchant_ok_url: `${config.publicUrl}/hesap/siparislerim`, merchant_fail_url: `${config.publicUrl}/hesap/siparislerim` })
    const response = await fetch('https://www.paytr.com/odeme/api/get-token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form, signal: AbortSignal.timeout(15000) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || data.status !== 'success' || !data.token) return res.status(400).json({ message: data.reason || `PayTR bağlantı testi başarısız (${response.status}).` })
    res.json({ ok: true, message: 'PayTR API bağlantısı başarılı. Test modu için ödeme oturumu oluşturuldu; tahsilat yapılmadı.' })
  } catch (e) { next(e) }
})

router.use((req, res) => res.status(404).json({ message: 'Not found' }))

module.exports = router
