import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Plus, Save, Search, Trash2, UsersRound, RefreshCw, UserRound } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { Card, Btn, Empty, TextField, SelectField, ColorField, CheckField, useToast } from './ui.jsx'

const PRESETS = ['#9b7bff', '#5865f2', '#22c55e', '#06b6d4', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#e5e7eb']
const blank = () => ({ id: `team-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, discordId: '', role: '', roleId: '', roleMode: 'manual', roleColor: '#9b7bff', enabled: true })

export default function TeamAdmin() {
  const [rows, setRows] = useState([])
  const [profiles, setProfiles] = useState({})
  const [roleOptions, setRoleOptions] = useState({})
  const [fetching, setFetching] = useState({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [toast, push] = useToast()

  useEffect(() => {
    let alive = true
    admin.content().then((r) => { if (alive) setRows(Array.isArray(r.content?.team) ? r.content.team : []) })
      .catch((e) => push(e.message, 'err')).finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [push])

  const update = (i, key, value) => setRows((old) => old.map((row, n) => n === i ? { ...row, [key]: value } : row))
  const move = (i, delta) => setRows((old) => { const next = old.slice(); const j = i + delta; if (j < 0 || j >= next.length) return old; [next[i], next[j]] = [next[j], next[i]]; return next })

  async function fetchDiscord(i) {
    const id = String(rows[i]?.discordId || '').trim()
    if (!/^\d{17,20}$/.test(id)) return push('Önce geçerli 17–20 haneli Discord ID girin.', 'err')
    setFetching((v) => ({ ...v, [i]: true }))
    try {
      const data = await admin.teamDiscord(id)
      setProfiles((v) => ({ ...v, [i]: data.profile }))
      setRoleOptions((v) => ({ ...v, [i]: data.roles || [] }))
      const firstRole = (data.roles || []).find((r) => r.id === rows[i].roleId) || (data.roles || []).find((r) => r.assigned) || (data.roles || [])[0]
      if (rows[i].roleMode === 'discord' && firstRole) {
        update(i, 'roleId', firstRole.id)
        update(i, 'role', firstRole.name)
        if (!rows[i].roleColor || rows[i].roleColor === '#9b7bff') update(i, 'roleColor', firstRole.color || '#9b7bff')
      }
      push('Discord profili ve sunucudaki roller yüklendi.')
    } catch (e) { push(e.message, 'err') }
    finally { setFetching((v) => ({ ...v, [i]: false })) }
  }

  async function save() {
    const ids = rows.map((r) => String(r.discordId || '').trim()).filter(Boolean)
    if (ids.length !== rows.length || ids.some((id) => !/^\d{17,20}$/.test(id))) return push('Her ekip üyesi için geçerli 17–20 haneli Discord kullanıcı ID’si girin.', 'err')
    if (new Set(ids).size !== ids.length) return push('Aynı Discord ID birden fazla kez eklenemez.', 'err')
    setBusy(true)
    try {
      const clean = rows.map((r, order) => ({ ...r, order }))
      await admin.saveContent('team', clean)
      push('Ekip listesi kaydedildi.')
    } catch (e) { push(e.message, 'err') } finally { setBusy(false) }
  }

  return (
    <Card title="Ekibimiz" subtitle="Üyeleri Discord ID ile ekleyin, rollerini belirleyin ve ana sayfadaki görünümünü yönetin." actions={<><Btn variant="ghost" onClick={() => setRows((r) => [...r, blank()])}><Plus className="h-4 w-4" /> Üye ekle</Btn><Btn onClick={save} disabled={busy || loading}><Save className="h-4 w-4" /> {busy ? 'Kaydediliyor…' : 'Değişiklikleri kaydet'}</Btn></>}>
      {toast}
      {loading ? <Empty>Yükleniyor…</Empty> : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-vx-line px-5 py-9 text-center">
          <UsersRound className="mx-auto mb-3 h-8 w-8 text-vx-accent-text" />
          <p className="text-sm font-semibold text-white">Henüz ekip üyesi yok</p>
          <p className="mt-1 text-xs text-vx-muted">Ana sayfada göstermek istediğiniz ekip üyelerini ekleyin.</p>
          <Btn className="mt-4" onClick={() => setRows([blank()])}><Plus className="h-4 w-4" /> İlk üyeyi ekle</Btn>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((row, i) => {
            const profile = profiles[i]
            const roles = roleOptions[i] || []
            return (
              <section key={row.id || i} className="rounded-2xl border border-vx-line bg-vx-surface/60 p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-white"><span className="grid h-8 w-8 place-items-center rounded-lg bg-vx-accent/15 text-vx-accent-text"><UsersRound className="h-4 w-4" /></span> Ekip üyesi {i + 1}</div>
                  <div className="flex items-center gap-1">
                    <Btn variant="ghost" className="h-8 w-8 px-0" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Yukarı taşı"><ArrowUp className="h-4 w-4" /></Btn>
                    <Btn variant="ghost" className="h-8 w-8 px-0" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Aşağı taşı"><ArrowDown className="h-4 w-4" /></Btn>
                    <Btn variant="danger" className="h-8 w-8 px-0" onClick={() => { setRows((r) => r.filter((_, n) => n !== i)); setProfiles((p) => Object.fromEntries(Object.entries(p).filter(([k]) => Number(k) !== i))) }} aria-label="Üyeyi sil"><Trash2 className="h-4 w-4" /></Btn>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1"><TextField label="Discord kullanıcı ID'si" value={row.discordId} onChange={(v) => { update(i, 'discordId', v.replace(/\D/g, '').slice(0, 20)); setProfiles((p) => ({ ...p, [i]: null })); setRoleOptions((p) => ({ ...p, [i]: [] })) }} max={20} placeholder="123456789012345678" /></div>
                      <Btn variant="ghost" onClick={() => fetchDiscord(i)} disabled={fetching[i]} className="sm:mb-0.5">{fetching[i] ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Discord bilgilerini getir</Btn>
                    </div>
                    {profile && (
                      <div className="mt-3 flex items-center gap-3 rounded-xl border border-vx-line bg-vx-card p-3">
                        <div className="h-12 w-12 overflow-hidden rounded-full border border-vx-line bg-vx-surface">{profile.avatar ? <img src={profile.avatar} alt="" className="h-full w-full object-cover" /> : <UserRound className="m-3 h-6 w-6 text-vx-muted" />}</div>
                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{profile.username}</p><p className="text-[11px] text-vx-muted">Discord profili doğrulandı · {roles.length} sunucu rolü</p></div>
                        <a href={`https://discord.com/users/${row.discordId}`} target="_blank" rel="noopener noreferrer" className="text-vx-accent-text hover:text-white" aria-label="Discord profilini aç"><ExternalLink className="h-4 w-4" /></a>
                      </div>
                    )}
                  </div>
                  <SelectField label="Rol kaynağı" value={row.roleMode || 'manual'} onChange={(v) => update(i, 'roleMode', v)} options={[['manual', 'Manuel rol'], ['discord', 'Discord sunucusundan seç']]} />
                  {row.roleMode === 'discord' && roles.length > 0 ? (
                    <SelectField label="Sunucu rolü" value={row.roleId || ''} onChange={(id) => { const r = roles.find((x) => x.id === id); update(i, 'roleId', id); update(i, 'role', r?.name || ''); if (r?.color) update(i, 'roleColor', r.color) }} options={roles.map((r) => [r.id, `${r.name}${r.assigned ? ' · Üyede' : ''}`])} />
                  ) : (
                    <TextField label="Görünen rol adı" value={row.role} onChange={(v) => update(i, 'role', v)} max={60} placeholder="Örn. Founder / Developer" />
                  )}
                  <div>
                    <ColorField label="Rol rengi · HEX" value={row.roleColor || '#9b7bff'} onChange={(v) => update(i, 'roleColor', v)} hint="Renk seçiciyi veya HEX kodunu kullanın." />
                    <div className="mt-2 flex flex-wrap gap-2">{PRESETS.map((c) => <button key={c} type="button" aria-label={`${c} rengini seç`} title={c} onClick={() => update(i, 'roleColor', c)} className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${row.roleColor?.toLowerCase() === c ? 'border-white ring-2 ring-vx-accent' : 'border-white/20'}`} style={{ background: c }} />)}</div>
                  </div>
                  <div className="flex items-center rounded-xl border border-vx-line bg-vx-card px-4 py-3"><CheckField label="Ana sayfada göster" checked={row.enabled !== false} onChange={(v) => update(i, 'enabled', v)} /></div>
                </div>
                {row.roleMode === 'discord' && !roles.length && <p className="mt-3 text-[11px] text-vx-muted">Sunucu rollerini listelemek için Discord ID girdikten sonra “Discord bilgilerini getir” butonuna basın.</p>}
              </section>
            )
          })}
        </div>
      )}
    </Card>
  )
}
