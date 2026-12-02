import { useEffect, useRef, useState } from 'react'
import { Mail, ShieldCheck } from 'lucide-react'
import Modal from './Modal.jsx'
import Button from './Button.jsx'
import Field, { inputCls } from './Field.jsx'
import TrustBadges from './TrustBadges.jsx'
import { DiscordIcon, GoogleIcon } from './Icons.jsx'
import { Link } from 'react-router-dom'
import { siteConfig } from '../config/siteConfig.js'
import { api } from '../lib/api.js'
import { useApp } from '../context/AppContext.jsx'
import vLogo from '../assets/vexstar-logo.png'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// 6 haneli e-posta doğrulama kodu: hesap bu kod girilene kadar etkinleşmez
function VerifyCode({ pending, onDone, onClose, onOther }) {
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { ok, text }
  const [wait, setWait] = useState(Number(pending.wait) || 0)
  const refs = useRef([])

  useEffect(() => { if (refs.current[0]) refs.current[0].focus() }, [])
  useEffect(() => {
    if (wait <= 0) return undefined
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function submit(code) {
    if (busy || code.length !== 6) return
    setBusy(true)
    setMsg(null)
    try {
      onDone(await api.verifyCode(pending.token, code))
    } catch (err) {
      setMsg({ ok: false, text: err.message })
      setDigits(['', '', '', '', '', ''])
      setBusy(false)
      if (refs.current[0]) refs.current[0].focus()
    }
  }
  function fill(list) {
    setDigits(list)
    const code = list.join('')
    if (code.length === 6) submit(code)
  }
  function onChange(i, v) {
    const d = v.replace(/\D/g, '')
    if (!d) return
    const next = digits.slice()
    next[i] = d.slice(-1)
    fill(next)
    if (i < 5) refs.current[i + 1] && refs.current[i + 1].focus()
  }
  function onKey(i, e) {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const next = digits.slice()
      if (next[i]) next[i] = ''
      else if (i > 0) { next[i - 1] = ''; refs.current[i - 1] && refs.current[i - 1].focus() }
      setDigits(next)
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1].focus()
    else if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1].focus()
  }
  function onPaste(e) {
    const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6)
    if (!t) return
    e.preventDefault()
    const next = ['', '', '', '', '', '']
    t.split('').forEach((c, i) => { next[i] = c })
    fill(next)
    refs.current[Math.min(t.length, 5)] && refs.current[Math.min(t.length, 5)].focus()
  }
  async function resend() {
    setMsg(null)
    try {
      const d = await api.resendCode(pending.token)
      setWait(Number(d.wait) || 45)
      setMsg({ ok: true, text: d.message })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    }
  }

  return (
    <Modal title="E-posta doğrulama" onClose={onClose}>
      <div className="text-center">
        <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-vx-accent/50 bg-vx-accent/15 text-vx-accent-soft">
          <Mail className="h-8 w-8" />
          <span className="absolute -right-1 -top-1 flex h-4 w-4"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-vx-accent/70" /><span className="relative inline-flex h-4 w-4 rounded-full border-2 border-vx-card bg-vx-accent" /></span>
        </span>
        <h3 className="mt-4 text-[20px] font-bold text-white">E-postanızı doğrulayın</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-zinc-300">
          <b className="text-white">{pending.masked}</b> adresine 6 haneli bir doğrulama kodu gönderdik. Hesabınız, kodu girene kadar <b className="text-white">etkinleşmez</b>.
        </p>
      </div>

      <div className="mt-6 flex justify-center gap-2 sm:gap-2.5" onPaste={onPaste}>
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => { refs.current[i] = el }}
            value={d}
            onChange={(e) => onChange(i, e.target.value)}
            onKeyDown={(e) => onKey(i, e)}
            onFocus={(e) => e.target.select()}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            aria-label={`Doğrulama kodu ${i + 1}. hane`}
            disabled={busy}
            className={`h-14 w-11 rounded-xl border-2 bg-vx-surface text-center font-mono text-[24px] font-bold text-white outline-none transition-colors sm:w-12 ${d ? 'border-vx-accent' : 'border-vx-line'} focus:border-vx-accent-text`}
          />
        ))}
      </div>

      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-4 text-center text-[13px] ${msg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{msg.text}</p>}

      <Button type="button" className="mt-5 w-full" disabled={busy || digits.join('').length !== 6} onClick={() => submit(digits.join(''))}>{busy ? 'Doğrulanıyor…' : <><ShieldCheck className="h-5 w-5" /> Hesabı Etkinleştir</>}</Button>

      <div className="mt-4 flex flex-col items-center gap-2 text-[13px] text-vx-muted">
        <span>Kod gelmedi mi? Gereksiz (spam) klasörünü de kontrol edin.</span>
        <button type="button" onClick={resend} disabled={wait > 0} className="font-semibold text-vx-accent-text hover:text-white disabled:cursor-not-allowed disabled:text-vx-muted">{wait > 0 ? `Yeni kod için ${wait} sn bekleyin` : 'Kodu tekrar gönder'}</button>
        <button type="button" onClick={onOther} className="text-[12.5px] underline underline-offset-2 hover:text-white">Farklı bir hesapla giriş yap</button>
      </div>
    </Modal>
  )
}

// Şifremi unuttum (e-posta ile bağlantı iste) ve e-postadaki bağlantıdan yeni şifre belirleme
function PasswordHelp({ mode, token, onClose, onBack }) {
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState({ a: '', b: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { ok, text }

  async function submit(e) {
    e.preventDefault()
    setMsg(null)
    if (mode === 'forgot') {
      if (!EMAIL.test(email.trim())) return setMsg({ ok: false, text: 'Geçerli bir e-posta adresi girin.' })
      setBusy(true)
      try {
        const d = await api.forgotPassword(email.trim())
        setMsg({ ok: d.ok !== false, text: d.message })
      } catch (err) {
        setMsg({ ok: false, text: err.message })
      } finally {
        setBusy(false)
      }
      return
    }
    if (pw.a.length < 8) return setMsg({ ok: false, text: 'Şifre en az 8 karakter olmalıdır.' })
    if (pw.a !== pw.b) return setMsg({ ok: false, text: 'Şifreler eşleşmiyor.' })
    setBusy(true)
    try {
      const d = await api.resetPassword(token, pw.a)
      setMsg({ ok: true, text: d.message, done: true })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={mode === 'forgot' ? 'Şifremi unuttum' : 'Yeni şifre belirle'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {mode === 'forgot' ? (
          <>
            <p className="text-[13.5px] leading-relaxed text-vx-muted">Hesabınızın e-posta adresini yazın; şifre sıfırlama bağlantısını size gönderelim. Bağlantı 30 dakika geçerlidir.</p>
            <Field label="E-posta"><input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} /></Field>
          </>
        ) : (
          <>
            <Field label="Yeni şifre"><input className={inputCls} type="password" value={pw.a} onChange={(e) => setPw((p) => ({ ...p, a: e.target.value }))} autoComplete="new-password" maxLength={128} /></Field>
            <Field label="Yeni şifre (tekrar)"><input className={inputCls} type="password" value={pw.b} onChange={(e) => setPw((p) => ({ ...p, b: e.target.value }))} autoComplete="new-password" maxLength={128} /></Field>
          </>
        )}
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-[13px] ${msg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{msg.text}</p>}
        <div className="flex flex-wrap gap-3">
          {msg && msg.done ? <Button type="button" onClick={onBack}>Giriş yap</Button> : <Button type="submit" disabled={busy}>{busy ? 'Lütfen bekleyin…' : mode === 'forgot' ? 'Bağlantı gönder' : 'Şifreyi kaydet'}</Button>}
          <Button type="button" variant="secondary" onClick={onBack}>Girişe dön</Button>
        </div>
      </form>
    </Modal>
  )
}

export default function AuthModal() {
  const { authTab, authNotice, closeAuth, login, register, resetToken, clearResetToken, pendingVerify, clearPending, finishAuth } = useApp()
  const [tab, setTab] = useState(authTab === 'register' ? 'register' : 'login')
  const [view, setView] = useState(resetToken ? 'reset' : authTab === 'verify' && pendingVerify ? 'verify' : 'auth') // auth | forgot | reset | verify
  useEffect(() => { if (authTab === 'verify' && pendingVerify) setView('verify') }, [authTab, pendingVerify])
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [accept, setAccept] = useState(false)

  const isRegister = tab === 'register'
  if (view === 'verify' && pendingVerify) {
    return <VerifyCode pending={pendingVerify} onDone={finishAuth} onClose={closeAuth} onOther={() => { clearPending(); setView('auth'); setTab('login') }} />
  }
  if (view !== 'auth' && view !== 'verify') {
    return <PasswordHelp mode={view} token={resetToken} onClose={() => { clearResetToken(); closeAuth() }} onBack={() => { clearResetToken(); setView('auth'); setTab('login') }} />
  }
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const switchTab = (next) => {
    setTab(next)
    setErrors({})
    setServerError('')
  }

  async function submit(e) {
    e.preventDefault()
    const next = {}
    if (isRegister && form.name.trim().length < 2) next.name = 'Ad soyad girin.'
    if (!EMAIL.test(form.email.trim())) next.email = 'Geçerli bir e-posta adresi girin.'
    if (form.password.length < (isRegister ? 8 : 1)) next.password = isRegister ? 'Şifre en az 8 karakter olmalıdır.' : 'Şifrenizi girin.'
    if (isRegister && !accept) next.acceptTerms = 'Devam etmek için şartları kabul etmelisiniz.'
    setErrors(next)
    setServerError('')
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      if (isRegister) await register({ name: form.name, email: form.email, password: form.password, acceptTerms: true })
      else await login({ email: form.email, password: form.password })
    } catch (err) {
      setErrors(err.errors || {})
      setServerError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Müşteri Paneli" onClose={closeAuth} wide className="auth-modal">
      <div className="auth-layout">
        <aside className="auth-brand-panel" aria-hidden="true">
          <div className="auth-brand-grid" />
          <div className="auth-brand-orbit auth-brand-orbit-one" />
          <div className="auth-brand-orbit auth-brand-orbit-two" />
          <div className="auth-brand-content">
            <div className="auth-brand-logo-wrap">
              <img src={vLogo} alt="" className="auth-brand-logo" />
            </div>
            <span className="auth-brand-kicker">VEXSTAR DEVELOPMENT</span>
            <div className="auth-brand-rule" />
            <h3>Hesabınızın<br /><span>kontrolü</span> sizde.</h3>
            <p>Siparişlerinizi, destek taleplerinizi ve hesap bilgilerinizi tek noktadan yönetin.</p>
            <div className="auth-brand-foot">
              <span className="auth-brand-status-dot" />
              <span>Güvenli müşteri alanı</span>
            </div>
          </div>
        </aside>

        <div className="auth-form-panel">
          <div className="auth-form-intro">
            <span className="auth-form-eyebrow">MÜŞTERİ HESABI</span>
            <h3>{isRegister ? 'Aramıza katılın' : 'Tekrar hoş geldiniz'}</h3>
            <p>{isRegister ? 'Vexstar hesabınızı oluşturarak işlemlerinizi kolayca yönetin.' : 'Devam etmek için hesabınıza giriş yapın.'}</p>
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-vx-surface border border-vx-line auth-tabs">
        {[
          ['login', 'Giriş Yap'],
          ['register', 'Kayıt Ol'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => switchTab(key)}
            className={`h-9 rounded-lg text-[13px] font-semibold transition-colors ${tab === key ? 'bg-vx-accent text-white' : 'text-vx-muted hover:text-white'}`}
          >
            {label}
          </button>
        ))}
          </div>

          <form onSubmit={submit} noValidate className="mt-5 space-y-4 auth-form">
        {isRegister && (
          <Field label="Ad soyad" error={errors.name}>
            <input className={inputCls} value={form.name} onChange={set('name')} autoComplete="name" maxLength={80} />
          </Field>
        )}
        <Field label="E-posta" error={errors.email}>
          <input className={inputCls} type="email" value={form.email} onChange={set('email')} autoComplete="email" maxLength={254} />
        </Field>
        <Field label="Şifre" error={errors.password}>
          <input
            className={inputCls}
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            maxLength={128}
          />
        </Field>

        {!isRegister && <div className="-mt-1 text-right"><button type="button" onClick={() => setView('forgot')} className="text-[12.5px] font-semibold text-vx-accent-text hover:text-white">Şifremi unuttum</button></div>}

        {authNotice && !serverError && (
          <p role="alert" className="text-[13px] text-amber-300">
            {authNotice}
          </p>
        )}
        {serverError && (
          <p role="alert" className="text-[13px] text-rose-400">
            {serverError}
          </p>
        )}

        <Button type="submit" disabled={busy} variant="flat" className="w-full">
          {busy ? 'Lütfen bekleyin…' : isRegister ? 'Hesap Oluştur' : 'Giriş Yap'}
        </Button>
        {isRegister && (
          <div className="space-y-1.5">
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1 w-4 h-4 shrink-0 accent-violet-500" />
              <span className="text-[13px] leading-relaxed text-zinc-200">
                <Link to={siteConfig.routes.terms} target="_blank" className="font-semibold text-vx-accent-text underline underline-offset-2">Kullanım Şartları</Link>’nı,{' '}
                <Link to={siteConfig.routes.privacy} target="_blank" className="font-semibold text-vx-accent-text underline underline-offset-2">Gizlilik Politikası</Link>’nı ve{' '}
                <Link to={siteConfig.routes.kvkk} target="_blank" className="font-semibold text-vx-accent-text underline underline-offset-2">KVKK Aydınlatma Metni</Link>’ni okudum, kabul ediyorum.
              </span>
            </label>
            {errors.acceptTerms && <p role="alert" className="text-[12px] text-rose-400">{errors.acceptTerms}</p>}
          </div>
        )}
        <TrustBadges compact />
      </form>

      <div className="mt-5 flex items-center gap-3 text-[12px] text-vx-muted">
        <span className="h-px flex-1 bg-vx-line" />
        veya
        <span className="h-px flex-1 bg-vx-line" />
      </div>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href="/api/auth/discord"
          className="h-11 inline-flex items-center justify-center gap-2.5 rounded-xl text-[13px] font-semibold text-white bg-[#5865F2] hover:bg-[#4752c4] transition-colors"
        >
          <DiscordIcon className="w-5 h-5" /> Discord ile {isRegister ? 'kayıt ol' : 'giriş yap'}
        </a>
        <a
          href="/api/auth/google"
          className="h-11 inline-flex items-center justify-center gap-2.5 rounded-xl text-[13px] font-semibold text-slate-900 bg-white hover:bg-slate-100 transition-colors"
        >
          <GoogleIcon className="w-5 h-5" /> Google ile {isRegister ? 'kayıt ol' : 'giriş yap'}
        </a>
      </div>
      <p className="mt-5 text-center text-[12px] leading-relaxed text-vx-muted">
        {isRegister ? 'Google veya Discord ile devam ederek' : 'Devam ederek'}{' '}
        <Link to={siteConfig.routes.terms} onClick={closeAuth} className="text-vx-accent-text hover:text-white underline underline-offset-2">Kullanım Şartları</Link>
        {' '}ve{' '}
        <Link to={siteConfig.routes.privacy} onClick={closeAuth} className="text-vx-accent-text hover:text-white underline underline-offset-2">Gizlilik Politikası</Link>
        ’nı ve{' '}
        <Link to={siteConfig.routes.kvkk} onClick={closeAuth} className="text-vx-accent-text hover:text-white underline underline-offset-2">KVKK Aydınlatma Metni</Link>’ni kabul etmiş olursunuz.
          </p>
        </div>
      </div>
    </Modal>
  )
}
