'use strict'
const config = require('../config/appConfig')

// E-posta gönderimi: Resend HTTP API (ek kütüphane gerekmez). RESEND_API_KEY ve MAIL_FROM tanımlı değilse hiçbir şey gönderilmez.
const enabled = Boolean(config.mail.apiKey && config.mail.from)
if (!enabled) console.warn('[mail] disabled: set RESEND_API_KEY and MAIL_FROM to enable e-mail notifications')

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function layout(title, lines, cta) {
  const body = lines.map((l) => /^\\d{6}$/.test(String(l).trim())
    ? `<div style="margin:18px 0 22px;padding:18px 16px;border:1px solid #ded3ff;border-radius:14px;background:#f6f2ff;text-align:center"><div style="font-size:10px;font-weight:700;letter-spacing:.18em;color:#76649b">DOĞRULAMA KODUNUZ</div><div style="margin-top:8px;font-size:34px;font-weight:800;letter-spacing:.28em;color:#6338c8">${esc(l)}</div></div>`
    : `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#2b2540">${esc(l)}</p>`).join('')
  const button = cta ? `<p style="margin:22px 0 4px"><a href="${esc(cta.url)}" style="display:inline-block;background:#7c4dff;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px">${esc(cta.label)}</a></p>` : ''
  return `<!doctype html><html lang="tr"><body style="margin:0;background:#f3f2f8;padding:24px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e4e1f0"><div style="background:#15111f;padding:18px 24px;color:#ffffff;font-weight:800;letter-spacing:.2em;font-size:15px">VEXSTAR <span style="font-weight:500;letter-spacing:.3em;font-size:10px;color:#b8a9d9">DEVELOPMENT</span></div><div style="padding:26px 24px"><h1 style="margin:0 0 16px;font-size:19px;color:#15111f">${esc(title)}</h1>${body}${button}</div><div style="padding:14px 24px;background:#faf9fd;font-size:12px;color:#7a7390">Bu e-posta ${esc(config.siteUrl)} adresindeki hesabınız veya siparişiniz nedeniyle gönderildi.</div></div></body></html>`
}

// Asla hata fırlatmaz: e-posta sorunu siparişi / işlemi bozmamalı.
async function sendMail({ to, subject, title, lines, cta }) {
  if (!enabled || !to) return false
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.mail.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.mail.from, to: [to], subject, html: layout(title || subject, lines || [], cta), text: [...(lines || []), cta ? `${cta.label}: ${cta.url}` : ''].filter(Boolean).join('\n\n') }),
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) console.error('[mail] send failed:', r.status)
    return r.ok
  } catch (err) {
    console.error('[mail] send error:', err.message)
    return false
  }
}

const url = (path) => `${config.publicUrl}${path}`
const STATUS_TEXT = { yeni: 'alındı', onaylandi: 'onaylandı', hazirlaniyor: 'hazırlanmaya başlandı', 'teslim-edildi': 'teslim edildi', iptal: 'iptal edildi' }

module.exports = {
  enabled,
  sendMail,
  orderCreated: (o) => sendMail({ to: o.customer.email, subject: `Siparişiniz alındı (${o.orderNo})`, title: 'Siparişiniz alındı', lines: [`Merhaba ${o.customer.name},`, `${o.productName} siparişiniz bize ulaştı. Sipariş numaranız: ${o.orderNo}.`, 'En geç 24 saat içinde siparişinizi inceleyip size dönüş yapacağız. Ödeme bu aşamada alınmadı; onaydan sonra ödeme bilgileri iletilir.'], cta: { label: 'Siparişimi görüntüle', url: url('/hesap/siparislerim') } }),
  orderStatus: (o) => sendMail({ to: o.customer.email, subject: `Siparişiniz ${STATUS_TEXT[o.status] || 'güncellendi'} (${o.orderNo})`, title: `Siparişiniz ${STATUS_TEXT[o.status] || 'güncellendi'}`, lines: [`Merhaba ${o.customer.name},`, `${o.productName} siparişinizin (${o.orderNo}) durumu güncellendi: ${STATUS_TEXT[o.status] || o.status}.`, ...(o.status === 'teslim-edildi' ? ['Deneyiminizi ürün sayfasından değerlendirirseniz çok seviniriz.'] : [])], cta: { label: 'Siparişimi görüntüle', url: url('/hesap/siparislerim') } }),
  ticketReply: (t) => sendMail({ to: t.email, subject: `Destek talebinize yanıt verildi (${t.ticketNo})`, title: 'Destek talebinize yanıt verildi', lines: [`Merhaba ${t.name},`, `"${t.subject}" konulu destek talebinize (${t.ticketNo}) yanıt verdik.`], cta: { label: 'Yanıtı görüntüle', url: url('/hesap/destek') } }),
  verifyCode: (u, code) => sendMail({
    to: u.email,
    subject: 'Vexstar doğrulama kodunuz',
    title: 'E-posta adresinizi doğrulayın',
    lines: [`Merhaba ${u.name},`, 'Hesabınızı etkinleştirmek için aşağıdaki 6 haneli kodu Vexstar doğrulama ekranına girin.', code, 'Bu kod 10 dakika geçerlidir. Bu işlemi siz başlatmadıysanız e-postayı yok sayabilirsiniz.'],
  }),
  reset: (u, token) => sendMail({ to: u.email, subject: 'Şifre sıfırlama', title: 'Şifrenizi sıfırlayın', lines: [`Merhaba ${u.name},`, 'Şifre sıfırlama talebi aldık. Bağlantı 30 dakika geçerlidir ve yalnızca bir kez kullanılabilir. Bu talebi siz yapmadıysanız bu e-postayı yok sayabilirsiniz.'], cta: { label: 'Yeni şifre belirle', url: url(`/?reset=${encodeURIComponent(token)}`) } }),
  adminNew: (subject, lines) => (config.admin.email ? sendMail({ to: config.admin.email, subject, title: subject, lines, cta: { label: 'Yönetim paneli', url: url('/admin') } }) : false),
}
