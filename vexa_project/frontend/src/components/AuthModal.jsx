import { useEffect, useState } from 'react'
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
  const { authTab, authNotice, closeAuth, login, register, completeAuth, verificationEmail, setVerificationEmail, resetToken, clearResetToken } = useApp()
  const [tab, setTab] = useState(authTab)
  const [view, setView] = useState(resetToken ? 'reset' : 'auth') // auth | forgot | reset
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [accept, setAccept] = useState(false)
  const [verifyEmail, setVerifyEmail] = useState(verificationEmail || '')
  const [verifyCode, setVerifyCode] = useState('')
  const [verifyMessage, setVerifyMessage] = useState(null)
  const [verifyMailReady, setVerifyMailReady] = useState(true)

  const isRegister = tab === 'register'
  useEffect(() => { if (verificationEmail) { setVerifyEmail(verificationEmail); setView('verification') } }, [verificationEmail])
  if (view === 'forgot' || view === 'reset') {
    return <PasswordHelp mode={view} token={resetToken} onClose={() => { clearResetToken(); closeAuth() }} onBack={() => { clearResetToken(); setView('auth'); setTab('login') }} />
  }
  async function submitVerification(e) {
    e.preventDefault()
    setBusy(true)
    setVerifyMessage(null)
    try {
      const data = await api.verifyEmail(verifyEmail.trim(), verifyCode.trim())
      completeAuth(data)
    } catch (err) {
      setVerifyMessage({ ok: false, text: err.message })
    } finally { setBusy(false) }
  }

  async function resendVerification() {
    setBusy(true)
    setVerifyMessage(null)
    try {
      const data = await api.resendVerify(verifyEmail.trim())
      setVerifyMessage({ ok: true, text: data.message || 'Yeni kod gönderildi.' })
    } catch (err) {
      setVerifyMessage({ ok: false, text: err.message })
    } finally { setBusy(false) }
  }

  if (view === 'verification') {
    return (
      <Modal title="E-posta doğrulaması" onClose={closeAuth} wide>
        <div className="mx-auto max-w-md py-3 text-center">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-vx-accent/30 bg-vx-accent/10 text-vx-accent-text">
            <span className="text-3xl">✉</span>
          </div>
          <p className="text-sm font-semibold text-white">Hesabınızı etkinleştirmek için son bir adım</p>
          <p className="mt-2 text-sm leading-6 text-vx-muted">{verifyMailReady ? <>6 haneli doğrulama kodunu <strong className="break-all text-vx-accent-text">{verifyEmail || verificationEmail}</strong> adresine gönderdik. Gelen kutunuzu ve spam klasörünüzü kontrol edin.</> : <>Hesabınız oluşturuldu ancak e-posta gönderimi şu anda yapılandırılmamış. Kod alabilmek için site yöneticisinin e-posta servisini etkinleştirmesi gerekiyor.</>}</p>
          <form onSubmit={submitVerification} className="mt-6 space-y-4">
            <input aria-label="6 haneli doğrulama kodu" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={verifyCode} onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" className="mx-auto block h-14 w-full max-w-xs rounded-xl border border-vx-line bg-vx-surface text-center text-2xl font-bold tracking-[0.5em] text-white outline-none focus:border-vx-accent" />
            {verifyMessage && <p role={verifyMessage.ok ? 'status' : 'alert'} className={`text-sm ${verifyMessage.ok ? 'text-vx-accent-text' : 'text-rose-400'}`}>{verifyMessage.text}</p>}
            <Button type="submit" disabled={busy || verifyCode.length !== 6} className="w-full">{busy ? 'Kontrol ediliyor…' : 'E-postamı doğrula'}</Button>
          </form>
          <div className="mt-4 flex flex-wrap justify-center gap-3 text-sm">
            <button type="button" onClick={resendVerification} disabled={busy} className="font-semibold text-vx-accent-text hover:text-white">Yeni kod gönder</button>
            <button type="button" onClick={() => { setView('auth'); setVerifyCode('') }} className="text-vx-muted hover:text-white">Giriş ekranına dön</button>
          </div>
          <p className="mt-5 text-xs leading-5 text-vx-muted">Doğrulama tamamlanana kadar hesabınız ve sipariş işlemleriniz aktif olmaz.</p>
        </div>
      </Modal>
    )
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
      if (isRegister) {
        const data = await register({ name: form.name, email: form.email, password: form.password, acceptTerms: true })
        setVerifyEmail(data.email || form.email.trim())
        setVerificationEmail(data.email || form.email.trim())
        setVerifyMailReady(data.mailSent !== false)
        setView('verification')
      } else {
        await login({ email: form.email, password: form.password })
      }
    } catch (err) {
      if (err.code === 'EMAIL_VERIFICATION_REQUIRED') {
        setVerifyEmail(err.email || form.email.trim())
        setVerificationEmail(err.email || form.email.trim())
        setVerifyMailReady(err.mailSent !== false)
        setView('verification')
      } else {
        setErrors(err.errors || {})
        setServerError(err.message)
      }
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
