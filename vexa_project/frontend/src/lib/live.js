// Anlık güncelleme istemcisi (Server-Sent Events, fetch akışı ile): sunucu bir olay gönderdiğinde sayfa F5 olmadan güncellenir.
// Bağlantı koparsa otomatik yeniden bağlanır; geri geldiğinde ve sekme tekrar görününce "sync" olayı ile veriler tazelenir.
const API = `${import.meta.env.VITE_API_URL || ''}/api`

function parser(emit) {
  let buf = ''
  return (text) => {
    buf += text
    let i = buf.indexOf('\n\n')
    while (i >= 0) {
      const block = buf.slice(0, i)
      buf = buf.slice(i + 2)
      let type = 'message'
      let data = ''
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) type = line.slice(6).trim()
        else if (line.startsWith('data:')) data += line.slice(5).trim()
      }
      if (type === 'ready') emit('ready', {})
      else if (data) {
        try { emit(type, JSON.parse(data)) } catch (e) { /* bozuk paket */ }
      }
      i = buf.indexOf('\n\n')
    }
  }
}

function open({ url, headers, credentials, onEvent }) {
  let stopped = false
  let ctrl = null
  let timer = null
  let last = Date.now()
  let tries = 0
  let seenReady = false

  const onVisible = () => { if (document.visibilityState === 'visible') onEvent('sync', {}) }
  document.addEventListener('visibilitychange', onVisible)
  // sessiz kopan bağlantıyı yakala (sunucu 20 sn'de bir sinyal yollar)
  const watchdog = setInterval(() => { if (ctrl && Date.now() - last > 65000) ctrl.abort() }, 15000)

  async function run() {
    while (!stopped) {
      ctrl = new AbortController()
      last = Date.now()
      try {
        const res = await fetch(url, { headers, credentials, signal: ctrl.signal })
        if (res.status === 401 || res.status === 403) { onEvent('auth', {}); return }
        if (!res.ok || !res.body) throw new Error('stream')
        const reader = res.body.getReader()
        const dec = new TextDecoder()
        const feed = parser((type, data) => {
          if (type === 'ready') {
            tries = 0
            if (seenReady) onEvent('sync', {}) // bağlantı koptuktan sonra kaçan olaylar için
            seenReady = true
          } else onEvent(type, data)
        })
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          last = Date.now()
          feed(dec.decode(value, { stream: true }))
        }
      } catch (e) {
        if (stopped) return
      }
      if (stopped) return
      tries += 1
      await new Promise((r) => { timer = setTimeout(r, Math.min(30000, 1000 * 2 ** Math.min(tries, 5))) })
    }
  }
  run()

  return () => {
    stopped = true
    clearTimeout(timer)
    clearInterval(watchdog)
    document.removeEventListener('visibilitychange', onVisible)
    if (ctrl) ctrl.abort()
  }
}

export const liveUser = (token, onEvent) => open({ url: `${API}/events`, headers: { Authorization: `Bearer ${token}` }, onEvent })
export const liveAdmin = (onEvent) => open({ url: `${API}/admin/events`, credentials: 'same-origin', onEvent })
