'use strict'
// Anlık güncelleme (Server-Sent Events): tarayıcılar tek yönlü bir akışa bağlanır, sunucu olayları anında iletir.
// Olaylarda yalnızca "ne oldu" bilgisi gider (tür, numara, kısa başlık); gizli veri veya şifreli alan asla gönderilmez.
const clients = new Set() // { res, kind: 'admin' | 'user', uid }
const MAX_CLIENTS = 400
const MAX_PER_USER = 6

function open(req, res, meta) {
  if (clients.size >= MAX_CLIENTS) return res.status(503).json({ message: 'Şu an canlı bağlantı kurulamıyor.' })
  if (meta.kind === 'user') {
    let n = 0
    for (const c of clients) if (c.kind === 'user' && c.uid === meta.uid) n += 1
    if (n >= MAX_PER_USER) return res.status(429).json({ message: 'Çok fazla açık bağlantı.' })
  }
  res.status(200)
  res.set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform', // no-transform: sıkıştırma ara belleği akışı bekletmesin
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  if (res.flushHeaders) res.flushHeaders()
  res.write('retry: 3000\nevent: ready\ndata: {}\n\n')
  const client = { res, kind: meta.kind, uid: meta.uid || '' }
  clients.add(client)
  req.on('close', () => clients.delete(client))
}

function send(c, type, data) {
  try {
    c.res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)
    if (typeof c.res.flush === 'function') c.res.flush()
  } catch (e) {
    clients.delete(c)
  }
}

const clip = (v, n = 80) => (typeof v === 'string' ? v.slice(0, n) : v)
const safe = (d = {}) => ({ action: clip(d.action, 20), id: clip(d.id, 40), label: clip(d.label), status: clip(d.status, 20), at: Date.now() })

// type: order | ticket | review | user
function toAdmin(type, data) {
  const d = safe(data)
  for (const c of clients) if (c.kind === 'admin') send(c, type, d)
}
function toUser(uid, type, data) {
  if (!uid) return
  const id = String(uid)
  const d = safe(data)
  for (const c of clients) if (c.kind === 'user' && c.uid === id) send(c, type, d)
}

// bağlantıyı canlı tutar (proxy'ler boşta kalan bağlantıyı keser)
setInterval(() => {
  for (const c of clients) {
    try {
      c.res.write(': ping\n\n')
      if (typeof c.res.flush === 'function') c.res.flush()
    } catch (e) {
      clients.delete(c)
    }
  }
}, 20000).unref()

module.exports = { open, toAdmin, toUser }
