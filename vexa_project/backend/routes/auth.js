'use strict'
const crypto = require('crypto')
const router = require('express').Router()
const bcrypt = require('bcryptjs')
const User = require('../models/User')
const Order = require('../models/Order')
const Message = require('../models/Message')
const Review = require('../models/Review')
const config = require('../config/appConfig')
const requireDb = require('../middleware/requireDb')
const { sign, requireAuth } = require('../middleware/auth')
const { auth: authLimiter } = require('../middleware/limiters')
const { validate, fail, str } = require('../utils/validate')
const cookies = require('../utils/cookies')
const jwt = require('jsonwebtoken')
const mailer = require('../services/mailer')
const discordEvents = require('../services/discordEvents')

// e-posta bağlantıları (doğrulama / şifre sıfırlama): müşteri oturum anahtarından ayrı bir anahtarla imzalanır
const mailSecret = crypto.createHash('sha256').update(`${config.jwtSecret}:vexstar-mail`).digest('hex')
const mailToken = (payload, expiresIn) => jwt.sign(payload, mailSecret, { algorithm: 'HS256', expiresIn })
const mailVerify = (token, purpose) => {
  const p = jwt.verify(String(token || ''), mailSecret, { algorithms: ['HS256'] })
  if (p.purpose !== purpose) throw new Error('purpose')
  return p
}
// 6 haneli kod ile e-posta doğrulama: kod yalnızca özet (hash) olarak saklanır, 10 dakika geçerlidir, 5 hatalı denemede iptal olur
const maskEmail = (e) => { const [u, d] = String(e).split('@'); return `${u.slice(0, 2)}${'*'.repeat(Math.max(2, Math.min(6, u.length - 2)))}@${d}` }
const codeHash = (uid, code) => crypto.createHash('sha256').update(`${uid}:${code}:${mailSecret}`).digest('hex')
const pendingToken = (u) => mailToken({ sub: String(u._id), purpose: 'pending', m: maskEmail(u.email) }, '30m')
const COOLDOWN_MS = 45000
async function issueCode(user) {
  const now = Date.now()
  const last = user.verifyLastSent ? new Date(user.verifyLastSent).getTime() : 0
  if (now - last < COOLDOWN_MS) return { wait: Math.ceil((COOLDOWN_MS - (now - last)) / 1000) }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0')
  await User.updateOne({ _id: user._id }, { $set: { verifyCodeHash: codeHash(user._id, code), verifyCodeExpires: new Date(now + 10 * 60000), verifyAttempts: 0, verifyLastSent: new Date(now) } })
  await mailer.verifyCode(user, code)
  return { sent: true }
}
const needsVerification = async (res, user, status = 200) => {
  const r = await issueCode(user)
  return res.status(status).json({ needsVerification: true, pending: pendingToken(user), masked: maskEmail(user.email), wait: r.wait || 45 })
}
const fingerprint = (hash) => crypto.createHash('sha256').update(String(hash || '')).digest('hex').slice(0, 12)

const registerRules = {
  name: { required: true, min: 2, max: 80 },
  email: { type: 'email', required: true },
  password: { type: 'password', min: 8 },
}
const loginRules = {
  email: { type: 'email', required: true },
  password: { type: 'password', min: 1 },
}

const publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
  avatar: u.avatar || '',
  hasPassword: Boolean(u.passwordHash),
  google: Boolean(u.googleId),
  discord: Boolean(u.discordId),
  emailVerified: Boolean(u.emailVerified),
  mailEnabled: mailer.enabled,
})

// compared against when the e-mail is unknown (or the account has no password), so response time does not reveal it
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', config.bcryptRounds)

router.post('/register', requireDb, authLimiter, async (req, res, next) => {
  try {
    const { value, errors, ok } = validate(registerRules, req.body)
    if (req.body && req.body.acceptTerms !== true) errors.acceptTerms = 'Devam etmek için Kullanım Şartları ve Gizlilik Politikası’nı kabul etmelisiniz.'
    if (!ok || errors.acceptTerms) return fail(res, errors)

    if (await User.exists({ email: value.email })) {
      return res.status(409).json({ message: 'Bu e-posta adresi ile zaten bir hesap var. Hesabınız doğrulanmadıysa “Giriş Yap” sekmesinden şifrenizle giriş yapıp doğrulama kodunu alabilirsiniz.' })
    }
    const passwordHash = await bcrypt.hash(value.password, config.bcryptRounds)
    const user = await User.create({ name: value.name, email: value.email, passwordHash, emailVerified: false, termsAcceptedAt: new Date(), termsVersion: '2026-11-14' })
    if (mailer.enabled) return needsVerification(res, user, 201) // doğrulanmadan oturum açılmaz, hesap etkin değildir
    res.status(201).json({ token: sign(user), user: publicUser(user) })
  } catch (err) {
    if (err && err.code === 11000) return res.status(409).json({ message: 'Bu e-posta adresi ile zaten bir hesap var.' })
    next(err)
  }
})

router.post('/login', requireDb, authLimiter, async (req, res, next) => {
  try {
    const { value, errors, ok } = validate(loginRules, req.body)
    if (!ok) return fail(res, errors)

    const user = await User.findOne({ email: value.email }).select('+passwordHash')
    const hash = user && user.passwordHash ? user.passwordHash : DUMMY_HASH
    const match = await bcrypt.compare(value.password, hash)
    if (user && user.disabled) return res.status(403).json({ message: 'Hesabınız askıya alınmıştır. Destek için bizimle iletişime geçin.' })
    if (!user || !user.passwordHash || !match) {
      return res.status(401).json({ message: 'E-posta veya şifre hatalı. Google/Discord ile kayıt olduysanız o seçeneği kullanın.' })
    }
    if (mailer.enabled && !user.emailVerified) return needsVerification(res, user)
    discordEvents.authEvent('login', user)
    res.json({ token: sign(user), user: publicUser(user) })
  } catch (err) {
    next(err)
  }
})

// ───────── e-posta doğrulama ve şifre sıfırlama ─────────
router.post('/verify-code', requireDb, authLimiter, async (req, res, next) => {
  try {
    let p
    try { p = mailVerify(req.body && req.body.pending, 'pending') } catch (e) { return res.status(400).json({ message: 'Doğrulama oturumunun süresi doldu. Lütfen yeniden giriş yapın.' }) }
    const code = String((req.body && req.body.code) || '').replace(/\D/g, '')
    if (code.length !== 6) return res.status(400).json({ message: '6 haneli doğrulama kodunu girin.' })
    const user = await User.findById(p.sub).select('+verifyCodeHash')
    if (!user) return res.status(400).json({ message: 'Hesap bulunamadı.' })
    if (user.disabled) return res.status(403).json({ message: 'Hesabınız askıya alınmıştır. Destek için bizimle iletişime geçin.' })
    if (!user.emailVerified) {
      if (!user.verifyCodeHash || !user.verifyCodeExpires || new Date(user.verifyCodeExpires).getTime() < Date.now()) return res.status(400).json({ message: 'Kodun süresi doldu. Lütfen yeni kod isteyin.' })
      if (user.verifyAttempts >= 5) return res.status(429).json({ message: 'Çok fazla hatalı deneme. Lütfen yeni kod isteyin.' })
      if (!crypto.timingSafeEqual(Buffer.from(codeHash(user._id, code)), Buffer.from(user.verifyCodeHash))) {
        await User.updateOne({ _id: user._id }, { $inc: { verifyAttempts: 1 } })
        const left = 4 - user.verifyAttempts
        return res.status(400).json({ message: left > 0 ? `Kod hatalı. ${left} deneme hakkınız kaldı.` : 'Kod hatalı. Lütfen yeni kod isteyin.' })
      }
      await User.updateOne({ _id: user._id }, { $set: { emailVerified: true, verifyAttempts: 0 }, $unset: { verifyCodeHash: 1, verifyCodeExpires: 1 } })
      user.emailVerified = true
    }
    discordEvents.authEvent('login', user)
    res.json({ token: sign(user), user: publicUser(user) })
  } catch (err) {
    next(err)
  }
})

router.post('/verify-code/resend', requireDb, authLimiter, async (req, res, next) => {
  try {
    let p
    try { p = mailVerify(req.body && req.body.pending, 'pending') } catch (e) { return res.status(400).json({ message: 'Doğrulama oturumunun süresi doldu. Lütfen yeniden giriş yapın.' }) }
    const user = await User.findById(p.sub)
    if (!user || user.disabled) return res.status(400).json({ message: 'Hesap bulunamadı.' })
    if (user.emailVerified) return res.json({ ok: true, wait: 0, message: 'E-posta adresiniz zaten doğrulanmış.' })
    const r = await issueCode(user)
    if (r.wait) return res.status(429).json({ message: `Yeni kod için ${r.wait} saniye bekleyin.`, wait: r.wait })
    res.json({ ok: true, wait: 45, message: 'Yeni doğrulama kodu e-posta adresinize gönderildi.' })
  } catch (err) {
    next(err)
  }
})

router.get('/verify', requireDb, authLimiter, async (req, res) => {
  try {
    const p = mailVerify(req.query.token, 'verify')
    await User.updateOne({ _id: p.sub }, { $set: { emailVerified: true } })
    res.redirect('/hesap/profilim?dogrulandi=1')
  } catch (e) {
    res.redirect('/hesap/profilim?dogrulandi=0')
  }
})

// Her zaman aynı yanıt: e-postanın kayıtlı olup olmadığı açığa çıkmaz.
router.post('/forgot', requireDb, authLimiter, async (req, res, next) => {
  try {
    const { value, ok } = validate({ email: { type: 'email', required: true } }, req.body)
    const generic = { ok: true, message: 'Bu e-posta ile bir hesap varsa şifre sıfırlama bağlantısı gönderildi.' }
    if (!ok || !mailer.enabled) return res.json(mailer.enabled ? generic : { ok: false, message: 'E-posta gönderimi şu anda kapalı. Lütfen destek ile iletişime geçin.' })
    const user = await User.findOne({ email: value.email }).select('+passwordHash')
    if (user && !user.disabled) mailer.reset(user, mailToken({ sub: String(user._id), purpose: 'reset', ph: fingerprint(user.passwordHash) }, '30m'))
    res.json(generic)
  } catch (err) {
    next(err)
  }
})

router.post('/reset', requireDb, authLimiter, async (req, res, next) => {
  try {
    const pw = req.body && req.body.password
    if (typeof pw !== 'string' || pw.length < 8 || pw.length > 128) return res.status(400).json({ message: 'Şifre 8-128 karakter arasında olmalıdır.' })
    let p
    try { p = mailVerify(req.body && req.body.token, 'reset') } catch (e) { return res.status(400).json({ message: 'Bağlantının süresi dolmuş veya geçersiz. Lütfen yeniden talep edin.' }) }
    const user = await User.findById(p.sub).select('+passwordHash')
    if (!user || user.disabled || fingerprint(user.passwordHash) !== p.ph) return res.status(400).json({ message: 'Bu bağlantı daha önce kullanılmış veya geçersiz. Lütfen yeniden talep edin.' })
    user.passwordHash = await bcrypt.hash(pw, config.bcryptRounds)
    user.emailVerified = true // bağlantıya e-posta kutusundan ulaştığı için adres doğrulanmış sayılır
    await user.save()
    res.json({ ok: true, message: 'Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.' })
  } catch (err) {
    next(err)
  }
})

router.get('/me', requireDb, requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth.sub).select('+passwordHash')
    if (!user) return res.status(401).json({ message: 'Oturum geçersiz.' })
    res.json({ user: publicUser(user) })
  } catch (err) {
    next(err)
  }
})

// ───────────────────────── Google / Discord (OAuth 2.0 authorization-code flow) ─────────────────────────

const PROVIDERS = {
  google: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    profileUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid email profile',
    extra: { prompt: 'select_account' },
    idField: 'googleId',
    profile: (p) => ({ id: p.sub, email: p.email, verified: p.email_verified === true, name: p.name || p.given_name, avatar: p.picture }),
  },
  discord: {
    authUrl: 'https://discord.com/oauth2/authorize',
    tokenUrl: 'https://discord.com/api/oauth2/token',
    profileUrl: 'https://discord.com/api/users/@me',
    scope: 'identify email',
    extra: { prompt: 'none' },
    idField: 'discordId',
    profile: (p) => ({ id: p.id, email: p.email, verified: p.verified === true, name: p.global_name || p.username, avatar: p.avatar ? `https://cdn.discordapp.com/avatars/${p.id}/${p.avatar}.png?size=128` : '' }),
  },
}

const STATE_COOKIE = 'vx_oauth'
const codes = new Map() // one-time login codes: code -> { userId, exp }
const redirectUri = (name) => `${config.publicUrl}/api/auth/${name}/callback`
const configured = (name) => Boolean(config.oauth[name] && config.oauth[name].id && config.oauth[name].secret)
const bounce = (res, reason) => res.redirect(`/?auth_error=${encodeURIComponent(reason)}`)

router.get('/providers', (req, res) => {
  res.json({ google: configured('google'), discord: configured('discord') })
})

router.get('/:provider(google|discord)', authLimiter, (req, res) => {
  const name = req.params.provider
  if (!configured(name) || !require('../config/db').isConnected()) return bounce(res, 'not_configured')
  const p = PROVIDERS[name]
  const state = crypto.randomBytes(24).toString('hex')
  res.setHeader('Set-Cookie', cookies.serialize(STATE_COOKIE, `${name}.${state}`, { maxAge: 600, path: '/api/auth', sameSite: 'Lax', secure: config.isProd }))
  const q = new URLSearchParams({
    client_id: config.oauth[name].id,
    redirect_uri: redirectUri(name),
    response_type: 'code',
    scope: p.scope,
    state,
    ...p.extra,
  })
  res.redirect(`${p.authUrl}?${q}`)
})

async function fetchJson(url, options) {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

router.get('/:provider(google|discord)/callback', authLimiter, async (req, res) => {
  const name = req.params.provider
  const p = PROVIDERS[name]
  const saved = cookies.parse(req.headers.cookie)[STATE_COOKIE] || ''
  res.setHeader('Set-Cookie', cookies.serialize(STATE_COOKIE, '', { maxAge: 0, path: '/api/auth', sameSite: 'Lax', secure: config.isProd }))

  try {
    if (!configured(name) || !require('../config/db').isConnected()) return bounce(res, 'not_configured')
    if (req.query.error) return bounce(res, 'cancelled')

    const state = str(req.query.state, 100)
    const code = str(req.query.code, 2000)
    const expected = `${name}.${state}`
    const okState = state && saved.length === expected.length && crypto.timingSafeEqual(Buffer.from(saved), Buffer.from(expected))
    if (!okState || !code) return bounce(res, 'invalid_state')

    const token = await fetchJson(p.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        client_id: config.oauth[name].id,
        client_secret: config.oauth[name].secret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri(name),
      }),
    })
    if (!token.access_token) return bounce(res, 'failed')
    const profile = p.profile(await fetchJson(p.profileUrl, { headers: { Authorization: `Bearer ${token.access_token}` } }))

    const email = str(profile.email, 254).toLowerCase()
    if (!profile.id || !email || !profile.verified) return bounce(res, 'email_unverified')
    const displayName = str(profile.name, 80) || email.split('@')[0]

    let created = false
    let user = await User.findOne({ [p.idField]: String(profile.id) })
    if (!user) {
      user = await User.findOne({ email }).select('+passwordHash')
      if (user) {
        // Linking to an existing account. If that account's e-mail was never verified, somebody else may have
        // registered it in advance: drop its password so only the real owner (via Google/Discord) can sign in.
        const exempt = name === 'discord' // Discord girişi doğrulama kodundan muaftır; Google girişi kodla doğrulanır
        const update = exempt ? { [p.idField]: String(profile.id), emailVerified: true } : { [p.idField]: String(profile.id) }
        if (!user.emailVerified && user.passwordHash) await User.updateOne({ _id: user._id }, { $set: update, $unset: { passwordHash: 1 } })
        else await User.updateOne({ _id: user._id }, { $set: update })
      } else {
        created = true
        user = await User.create({ name: displayName, email, emailVerified: name === 'discord' || !mailer.enabled, termsAcceptedAt: new Date(), termsVersion: '2026-11-14', [p.idField]: String(profile.id) })
      }
    }

    // keep the profile picture in sync with the provider (https URLs only)
    const pic = typeof profile.avatar === 'string' && /^https:\/\/[^\s]{1,480}$/.test(profile.avatar) ? profile.avatar : ''
    if (pic) await User.updateOne({ _id: user._id }, { $set: { avatar: pic } })

    // Google ile girişte de (e-posta ile kayıt gibi) hesap, 6 haneli kodla doğrulanmadan etkin olmaz
    const fresh = await User.findById(user._id)
    if (mailer.enabled && !fresh.emailVerified) {
      const r = await issueCode(fresh)
      return res.redirect(`/?verify=${encodeURIComponent(pendingToken(fresh))}${r.wait ? '&wait=' + r.wait : ''}`)
    }

    const one = crypto.randomBytes(32).toString('hex')
    codes.set(one, { userId: String(user._id), exp: Date.now() + 60000, isNew: created })
    for (const [k, v] of codes) if (v.exp < Date.now()) codes.delete(k)
    res.redirect(`/?oauth=${one}`)
  } catch (err) {
    console.error(`[oauth:${name}]`, err.message)
    bounce(res, 'failed')
  }
})

// The browser trades the one-time code for a normal session token (the token itself never appears in a URL).
router.post('/exchange', requireDb, authLimiter, async (req, res, next) => {
  try {
    const code = str(req.body && req.body.code, 100)
    const entry = codes.get(code)
    codes.delete(code)
    if (!entry || entry.exp < Date.now()) return res.status(400).json({ message: 'Giriş bağlantısının süresi doldu. Lütfen tekrar deneyin.' })
    const user = await User.findById(entry.userId).select('+passwordHash')
    if (user && user.disabled) return res.status(400).json({ message: 'Hesabınız askıya alınmıştır.' })
    if (!user) return res.status(400).json({ message: 'Hesap bulunamadı.' })
    if (mailer.enabled && !user.emailVerified) return res.status(400).json({ message: 'E-posta adresinizi doğrulamanız gerekiyor.' })
    discordEvents.authEvent(entry.isNew ? 'register' : 'login', user)
    res.json({ token: sign(user), user: publicUser(user) })
  } catch (err) {
    next(err)
  }
})

// ───────────────────────── account settings ─────────────────────────

router.patch('/profile', requireDb, authLimiter, requireAuth, async (req, res, next) => {
  try {
    const { value, errors, ok } = validate({ name: { required: true, min: 2, max: 80 } }, req.body)
    if (!ok) return fail(res, errors)
    const user = await User.findByIdAndUpdate(req.auth.sub, { $set: { name: value.name } }, { new: true }).select('+passwordHash')
    if (!user) return res.status(401).json({ message: 'Oturum geçersiz.' })
    res.json({ user: publicUser(user) })
  } catch (err) {
    next(err)
  }
})

// Change the password, or add one to an account created with Google / Discord.
router.post('/password', requireDb, authLimiter, requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth.sub).select('+passwordHash')
    if (!user) return res.status(401).json({ message: 'Oturum geçersiz.' })
    const next1 = req.body && req.body.newPassword
    if (typeof next1 !== 'string' || next1.length < 8 || next1.length > 128) {
      return res.status(400).json({ message: 'Yeni şifre 8-128 karakter arasında olmalıdır.', errors: { newPassword: 'Şifre 8-128 karakter arasında olmalıdır.' } })
    }
    if (user.passwordHash) {
      const cur = req.body.currentPassword
      const okPass = typeof cur === 'string' && (await bcrypt.compare(cur, user.passwordHash))
      if (!okPass) return res.status(400).json({ message: 'Mevcut şifre hatalı.', errors: { currentPassword: 'Mevcut şifre hatalı.' } })
    }
    user.passwordHash = await bcrypt.hash(next1, config.bcryptRounds)
    await user.save()
    res.json({ user: publicUser(user) })
  } catch (err) {
    next(err)
  }
})

// Delete the account. Orders / tickets are kept anonymously for accounting; reviews are removed.
router.post('/account/delete', requireDb, authLimiter, requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth.sub).select('+passwordHash')
    if (!user) return res.status(401).json({ message: 'Oturum geçersiz.' })
    if (user.passwordHash) {
      const pw = req.body && req.body.password
      if (typeof pw !== 'string' || !(await bcrypt.compare(pw, user.passwordHash))) {
        return res.status(400).json({ message: 'Şifre hatalı.' })
      }
    } else if (str(req.body && req.body.confirm, 254).toLowerCase() !== user.email) {
      return res.status(400).json({ message: 'Onay için hesabınızın e-posta adresini yazın.' })
    }
    await Promise.all([
      Order.updateMany({ user: user._id }, { $set: { user: null } }),
      Message.updateMany({ user: user._id }, { $set: { user: null } }),
      Review.deleteMany({ user: user._id }),
    ])
    await User.deleteOne({ _id: user._id })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

module.exports = router
