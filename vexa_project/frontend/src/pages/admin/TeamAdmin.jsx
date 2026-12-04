import { useEffect, useState } from 'react'
import { ExternalLink, Plus, Save, Search, Trash2, UsersRound, RefreshCw, UserRound } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { Card, Btn, Empty, TextField, SelectField, ColorField, CheckField, useToast } from './ui.jsx'

const PRESETS = ['#9b7bff', '#5865f2', '#22c55e', '#06b6d4', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#e5e7eb']
const makeId = () => `team-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
const blank = () => ({ id: makeId(), discordId: '', role: '', roleId: '', roleMode: 'discord', roleColor: '', enabled: true })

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
    admin.content().then((r) => {
      if (!alive) return
      const team = Array.isArray(r.content?.team) ? r.content.team : []
      setRows(team.map((member) => ({ ...member, id: member.id || makeId() })))
    }).catch((e) => push(e.message, 'err')).finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [push])

  const update = (i, key, value) => setRows((old) => old.map((row, n) => n === i ? { ...row, [key]: value } : row))
  const updateById = (id, key, value) => setRows((old) => old.map((row) => row.id === id ? { ...row, [key]: value } : row))
  const moveTo = (id, targetIndex) => setRows((old) => {
    const from = old.findIndex((item) => item.id === id)
    if (from < 0 || targetIndex < 0 || targetIndex >= old.length || from === targetIndex) return old
    const next = old.slice()
    const [item] = next.splice(from, 1)
    next.splice(targetIndex, 0, item)
    return next
  })

  function addMember() {
    setRows((current) => [...current, blank()])
  }

  function removeMember(id) {
    if (typeof window !== 'undefined' && !window.confirm('Bu ekip üyesini kaldırmak istiyor musunuz?')) return
    setRows((current) => current.filter((member) => member.id !== id))
    setProfiles((current) => { const next = { ...current }; delete next[id]; return next })
    setRoleOptions((current) => { const next = { ...current }; delete next[id]; return next })
    setFetching((current) => { const next = { ...current }; delete next[id]; return next })
  }

  async function fetchDiscord(i, member) {
    const id = String(member.discordId || '').trim()
    if (!/^\d{17,20}$/.test(id)) return push('Önce geçerli 17–20 haneli Discord ID girin.', 'err')
    setFetching((v) => ({ ...v, [member.id]: true }))
    try {
      const data = await admin.teamDiscord(id)
      setProfiles((v) => ({ ...v, [member.id]: data.profile }))
      setRoleOptions((v) => ({ ...v, [member.id]: data.roles || [] }))
      const firstRole = (data.roles || []).find((r) => r.id === member.roleId) || (data.roles || []).find((r) => r.assigned && r.color !== '#9b7bff') || (data.roles || []).find((r) => r.assigned) || (data.roles || [])[0]
      if (member.roleMode === 'discord' && firstRole) {
        updateById(member.id, 'roleId', firstRole.id)
        updateById(member.id, 'role', firstRole.name)
        updateById(member.id, 'roleColor', firstRole.color || '#9b7bff')
      }
      push('Discord profili ve sunucudaki roller yüklendi.')
    } catch (e) { push(e.message, 'err') }
    finally { setFetching((v) => ({ ...v, [member.id]: false })) }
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
    <Card title="Ekibimiz" subtitle="Üyeleri Discord ID ile ekleyin, rollerini belirleyin ve ana sayfadaki görünümünü yönetin." actions={<><Btn variant="ghost" onClick={addMember}><Plus className="h-4 w-4" /> Üye ekle</Btn><Btn onClick={save} disabled={busy || loading}><Save className="h-4 w-4" /> {busy ? 'Kaydediliyor…' : 'Değişiklikleri kaydet'}</Btn></>}>
      {toast}
      {loading ? <Empty>Yükleniyor…</Empty> : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-vx-line px-5 py-9 text-center">
          <UsersRound className="mx-auto mb-3 h-8 w-8 text-vx-accent-text" />
          <p className="text-sm font-semibold text-white">Henüz ekip üyesi yok</p>
          <p className="mt-1 text-xs text-vx-muted">Ana sayfada göstermek istediğiniz ekip üyelerini ekleyin.</p>
          <Btn className="mt-4" onClick={addMember}><Plus className="h-4 w-4" /> İlk üyeyi ekle</Btn>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-vx-muted">{rows.length} ekip üyesi · Sıralama ana sayfadaki görünümü belirler</p>
            <Btn variant="ghost" onClick={addMember}><Plus className="h-4 w-4" /> Yeni üye ekle</Btn>
          </div>
          {rows.map((row, i) => {
            const profile = profiles[row.id]
            const roles = roleOptions[row.id] || []
            return (
              <section key={row.id} className="rounded-2xl border border-vx-line bg-vx-surface/60 p-4 sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-white"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-vx-accent/15 text-vx-accent-text"><UsersRound className="h-4 w-4" /></span><span>Ekip üyesi {i + 1}</span></div>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-2 rounded-lg border border-vx-line bg-vx-card px-3 py-2 text-xs text-vx-muted">
                      <span>Sıra</span>
                      <select aria-label={`${i + 1}. üyenin sırası`} value={i} onChange={(e) => moveTo(row.id, Number(e.target.value))} className="max-w-16 bg-transparent text-sm font-semibold text-white outline-none">
                        {rows.map((_, index) => <option key={index} value={index} className="bg-vx-card">{index + 1}</option>)}
                      </select>
                    </label>
                    <Btn variant="danger" className="h-9 px-3 text-xs" onClick={() => removeMember(row.id)} title="Bu ekip üyesini listeden kaldır"><Trash2 className="h-4 w-4" /><span>Kaldır</span></Btn>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1"><TextField label="Discord kullanıcı ID'si" value={row.discordId} onChange={(v) => { update(i, 'discordId', v.replace(/\D/g, '').slice(0, 20)); setProfiles((p) => ({ ...p, [row.id]: null })); setRoleOptions((p) => ({ ...p, [row.id]: [] })) }} max={20} placeholder="123456789012345678" /></div>
                      <Btn variant="ghost" onClick={() => fetchDiscord(i, row)} disabled={fetching[row.id]} className="w-full sm:w-auto sm:mb-0.5">{fetching[row.id] ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Discord bilgilerini getir</Btn>
                    </div>
                    {profile && (
                      <div className="mt-3 flex items-center gap-3 rounded-xl border border-vx-line bg-vx-card p-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-vx-line bg-vx-surface">{profile.avatar ? <img src={profile.avatar} alt="" className="h-full w-full object-cover" /> : <UserRound className="m-3 h-6 w-6 text-vx-muted" />}</div>
                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{profile.username}</p><p className="text-[11px] text-vx-muted">Discord profili doğrulandı · {roles.length} sunucu rolü</p></div>
                        <a href={`https://discord.com/users/${row.discordId}`} target="_blank" rel="noopener noreferrer" className="shrink-0 text-vx-accent-text hover:text-white" aria-label="Discord profilini aç"><ExternalLink className="h-4 w-4" /></a>
                      </div>
                    )}
                  </div>
                  <SelectField label="Rol kaynağı" value={row.roleMode || 'manual'} onChange={(v) => { update(i, 'roleMode', v); if (v === 'discord' && roles.length) { const selected = roles.find((r) => r.id === row.roleId) || roles.find((r) => r.assigned && r.color !== '#9b7bff') || roles.find((r) => r.assigned) || roles[0]; if (selected) { update(i, 'roleId', selected.id); update(i, 'role', selected.name); update(i, 'roleColor', selected.color || '#9b7bff') } } }} options={[[ 'manual', 'Manuel rol' ], [ 'discord', 'Discord sunucusundan seç' ]]} />
                  {row.roleMode === 'discord' && roles.length > 0 ? (
                    <SelectField label="Sunucu rolü" value={row.roleId || ''} onChange={(id) => { const r = roles.find((x) => x.id === id); update(i, 'roleId', id); update(i, 'role', r?.name || ''); update(i, 'roleColor', r?.color || '#9b7bff') }} options={roles.map((r) => [r.id, `${r.name}${r.assigned ? ' · Üyede' : ''}`])} />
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
          <Btn variant="ghost" className="w-full" onClick={addMember}><Plus className="h-4 w-4" /> Listeye bir ekip üyesi daha ekle</Btn>
        </div>
      )}
    </Card>
  )
}
