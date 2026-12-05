import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Plus, Save, Trash2, UserRound, UsersRound } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { Card, Btn, Empty, TextField, SelectField, ColorField, CheckField, useToast, confirmDo } from './ui.jsx'

const ID_RX = /^\d{17,20}$/
const makeId = () => `team-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
const blank = () => ({ id: makeId(), discordId: '', role: '', roleId: '', roleMode: 'manual', roleColor: '#9b7bff', enabled: true })

export default function TeamAdmin() {
  const [rows, setRows] = useState([])
  const [info, setInfo] = useState({}) // discordId -> { loading } | { profile, roles } | { error }
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [toast, push] = useToast()
  const asked = useRef(new Set())

  useEffect(() => {
    let alive = true
    admin.content().then((r) => {
      if (!alive) return
      const team = Array.isArray(r.content && r.content.team) ? r.content.team : []
      setRows(team.map((m) => ({ ...m, id: m.id || makeId(), roleMode: m.roleId ? 'discord' : 'manual' })))
    }).catch((e) => push(e.message, 'err')).finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [push])

  // her geçerli Discord ID için profil ve sunucu rolleri otomatik getirilir
  const idKey = rows.map((r) => r.discordId).join(',')
  useEffect(() => {
    const t = setTimeout(() => {
      rows.map((r) => r.discordId).filter((id) => ID_RX.test(id) && !asked.current.has(id)).forEach(async (id) => {
        asked.current.add(id)
        setInfo((v) => ({ ...v, [id]: { loading: true } }))
        try {
          const d = await admin.teamDiscord(id)
          setInfo((v) => ({ ...v, [id]: { profile: d.profile, roles: d.roles || [] } }))
          const pick = (d.roles || []).find((x) => x.assigned && x.color !== '#9b7bff') || (d.roles || []).find((x) => x.assigned)
          if (pick) setRows((old) => old.map((r) => (r.discordId === id && !r.role ? { ...r, role: pick.name, roleId: pick.id, roleMode: 'discord', roleColor: pick.color } : r)))
        } catch (e) {
          asked.current.delete(id)
          setInfo((v) => ({ ...v, [id]: { error: e.message } }))
        }
      })
    }, 450)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idKey])

  const patch = (id, p) => setRows((old) => old.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const move = (i, d) => setRows((old) => {
    const j = i + d
    if (j < 0 || j >= old.length) return old
    const next = old.slice()
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  })

  async function save() {
    const ids = rows.map((r) => r.discordId)
    if (ids.some((id) => !ID_RX.test(id))) return push('Her üye için geçerli (17–20 haneli) Discord ID girin.', 'err')
    if (new Set(ids).size !== ids.length) return push('Aynı Discord ID iki kez eklenemez.', 'err')
    setBusy(true)
    try {
      await admin.saveContent('team', rows.map((r, order) => ({ ...r, order, roleMode: r.roleId ? 'discord' : 'manual' })))
      push('Ekip kaydedildi.')
    } catch (e) {
      push(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  const add = <Btn variant="ghost" onClick={() => setRows((r) => [...r, blank()])}><Plus className="h-4 w-4" /> Üye ekle</Btn>

  return (
    <Card title="Ekibimiz" subtitle="Discord ID'yi yazın; hesap, profil fotoğrafı ve roller otomatik gelir." actions={<>{add}<Btn onClick={save} disabled={busy || loading}><Save className="h-4 w-4" /> {busy ? 'Kaydediliyor…' : 'Kaydet'}</Btn></>}>
      {toast}
      {loading ? <Empty>Yükleniyor…</Empty> : rows.length === 0 ? (
        <div className="py-8 text-center">
          <UsersRound className="mx-auto mb-3 h-8 w-8 text-vx-accent-text" />
          <p className="text-sm text-vx-muted">Henüz ekip üyesi yok.</p>
          <div className="mt-4 flex justify-center">{add}</div>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((r, i) => {
            const d = info[r.discordId]
            const roles = (d && d.roles) || []
            return (
              <li key={r.id} className="rounded-2xl border border-vx-line bg-vx-surface/60 p-4">
                <div className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto]">
                  <div>
                    <TextField label="Discord kullanıcı ID" value={r.discordId} onChange={(v) => patch(r.id, { discordId: v.replace(/\D/g, '').slice(0, 20) })} max={20} placeholder="123456789012345678" />
                    <div className="mt-2 flex min-h-[44px] items-center gap-3 rounded-xl border border-vx-line bg-vx-card px-3 py-2 text-[12px]">
                      {d && d.profile ? (
                        <>
                          <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-vx-line bg-vx-surface">{d.profile.avatar ? <img src={d.profile.avatar} alt="" className="h-full w-full object-cover" /> : <UserRound className="m-2 h-5 w-5 text-vx-muted" />}</span>
                          <span className="min-w-0 flex-1"><b className="block truncate text-[13px] text-white">{d.profile.username}</b><span className="text-emerald-400">Bu ID bu hesaba ait</span></span>
                          <a href={`https://discord.com/users/${r.discordId}`} target="_blank" rel="noopener noreferrer" className="text-vx-accent-text hover:text-white" aria-label="Discord profilini aç"><ExternalLink className="h-4 w-4" /></a>
                        </>
                      ) : d && d.loading ? <span className="text-vx-muted">Hesap aranıyor…</span>
                        : d && d.error ? <span className="text-rose-400">{d.error}</span>
                        : <span className="text-vx-muted">ID girilince hesap otomatik gösterilir.</span>}
                    </div>
                  </div>
                  <div className="space-y-3">
                    {roles.length > 0 && (
                      <SelectField label="Sunucu rolü" value={r.roleId || ''} onChange={(id) => { const x = roles.find((q) => q.id === id); patch(r.id, x ? { roleId: id, role: x.name, roleColor: x.color, roleMode: 'discord' } : { roleId: '', roleMode: 'manual' }) }} options={[['', 'Özel rol yaz…'], ...roles.map((x) => [x.id, `${x.name}${x.assigned ? ' · üyede' : ''}`])]} />
                    )}
                    {!r.roleId && <TextField label="Görünen rol" value={r.role} onChange={(v) => patch(r.id, { role: v })} max={60} placeholder="Örn. Kurucu, Geliştirici" />}
                    {!r.roleId && <ColorField label="Rol rengi" value={r.roleColor || '#9b7bff'} onChange={(v) => patch(r.id, { roleColor: v })} />}
                  </div>
                  <div className="flex items-start justify-between gap-2 md:flex-col md:items-end">
                    <CheckField label="Göster" checked={r.enabled !== false} onChange={(v) => patch(r.id, { enabled: v })} />
                    <div className="flex gap-1.5">
                      <Btn variant="ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Yukarı"><ArrowUp className="h-3.5 w-3.5" /></Btn>
                      <Btn variant="ghost" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Aşağı"><ArrowDown className="h-3.5 w-3.5" /></Btn>
                      <Btn variant="danger" onClick={() => confirmDo('Bu üye ekipten çıkarılsın mı?') && setRows((o) => o.filter((x) => x.id !== r.id))} aria-label="Kaldır"><Trash2 className="h-3.5 w-3.5" /></Btn>
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
