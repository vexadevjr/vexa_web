import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Plus, Save, ShieldCheck, Trash2, UsersRound } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { Card, Btn, Empty, TextField, SelectField, ColorField, CheckField, useToast } from './ui.jsx'

const PRESETS = ['#9b7bff', '#5865f2', '#22c55e', '#06b6d4', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#e5e7eb']
const blank = () => ({ id: `team-${Date.now().toString(36)}`, discordId: '', role: '', roleMode: 'manual', roleColor: '', enabled: true })

export default function TeamAdmin() {
  const [rows, setRows] = useState([])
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
  async function save() {
    const ids = rows.map((r) => String(r.discordId || '').trim()).filter(Boolean)
    if (ids.length !== rows.length || ids.some((id) => !/^\d{17,20}$/.test(id))) return push('Her ekip üyesi için geçerli 17–20 haneli Discord kullanıcı ID’si girin.', 'err')
    if (new Set(ids).size !== ids.length) return push('Aynı Discord ID birden fazla kez eklenemez.', 'err')
    setBusy(true)
    try {
      const clean = rows.map((r, order) => ({ ...r, order }))
      await admin.saveContent('team', clean)
      push('Ekip listesi kaydedildi. Ana sayfada yayınlanacak.')
    } catch (e) { push(e.message, 'err') } finally { setBusy(false) }
  }

  return (
    <Card title="Ekibimiz" subtitle="Discord kullanıcı ID'leriyle ekip üyelerini yönetin. Profil görselleri Discord'dan canlı alınır; GIF avatarlar animasyonlu kalır." actions={<><Btn variant="ghost" onClick={() => setRows((r) => [...r, blank()])}><Plus className="h-4 w-4" /> Üye ekle</Btn><Btn onClick={save} disabled={busy}><Save className="h-4 w-4" /> {busy ? 'Kaydediliyor…' : 'Kaydet'}</Btn></>}>
      {toast}
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-vx-accent/25 bg-vx-accent/5 p-4 text-[12px] leading-relaxed text-vx-muted">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-vx-accent-text" />
        <div><b className="text-zinc-100">Güvenli profil bağlantısı</b><br />Yalnızca Discord ID, rol tercihi ve renk tercihi saklanır. Bot tokeni tarayıcıya gönderilmez. Discord rolünü otomatik almak için Render'da <code>DISCORD_BOT_TOKEN</code> ve <code>DISCORD_GUILD_ID</code> tanımlı olmalıdır. Manuel rol seçeneği bu ayarlar olmadan da çalışır.</div>
      </div>
      {loading ? <Empty>Yükleniyor…</Empty> : rows.length === 0 ? <Empty>Henüz ekip üyesi eklenmemiş. “Üye ekle” ile başlayın.</Empty> : (
        <div className="space-y-4">
          {rows.map((row, i) => (
            <section key={row.id || i} className="rounded-2xl border border-vx-line bg-vx-surface/60 p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-white"><span className="grid h-8 w-8 place-items-center rounded-lg bg-vx-accent/15 text-vx-accent-text"><UsersRound className="h-4 w-4" /></span> Ekip üyesi {i + 1}</div>
                <div className="flex items-center gap-1">
                  <Btn variant="ghost" className="h-8 w-8 px-0" onClick={() => move(i, -1)} aria-label="Yukarı taşı"><ArrowUp className="h-4 w-4" /></Btn>
                  <Btn variant="ghost" className="h-8 w-8 px-0" onClick={() => move(i, 1)} aria-label="Aşağı taşı"><ArrowDown className="h-4 w-4" /></Btn>
                  <Btn variant="danger" className="h-8 w-8 px-0" onClick={() => setRows((r) => r.filter((_, n) => n !== i))} aria-label="Üyeyi sil"><Trash2 className="h-4 w-4" /></Btn>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Discord kullanıcı ID'si" value={row.discordId} onChange={(v) => update(i, 'discordId', v.replace(/\D/g, '').slice(0, 20))} max={20} placeholder="123456789012345678" hint="Kullanıcı profilinin doğru çekilebilmesi için sayısal ID girin." />
                <SelectField label="Rol kaynağı" value={row.roleMode || 'manual'} onChange={(v) => update(i, 'roleMode', v)} options={[['manual', 'Rolü ben belirleyeceğim'], ['discord', 'Discord sunucusundan otomatik çek']]} />
                <TextField label="Görünen rol" value={row.role} onChange={(v) => update(i, 'role', v)} max={60} placeholder={row.roleMode === 'discord' ? 'Discord rolü alınamazsa kullanılır' : 'Örn. Founder / Developer'} />
                <div>
                  <ColorField label="Rol rengi" value={row.roleColor || '#9b7bff'} onChange={(v) => update(i, 'roleColor', v)} hint="Hazır renklerden seçebilir veya renk kodunu değiştirebilirsiniz." />
                  <div className="mt-2 flex flex-wrap gap-2">{PRESETS.map((c) => <button key={c} type="button" aria-label={`${c} rengini seç`} title={c} onClick={() => update(i, 'roleColor', c)} className={`h-6 w-6 rounded-full border-2 ${row.roleColor === c ? 'border-white ring-2 ring-vx-accent' : 'border-white/20'}`} style={{ background: c }} />)}</div>
                </div>
                <div className="sm:col-span-2"><CheckField label="Ana sayfada göster" checked={row.enabled !== false} onChange={(v) => update(i, 'enabled', v)} /></div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-vx-line pt-3 text-[11px] text-vx-muted">
                <span>Profil: Discord'dan sunucu tarafında alınır</span>
                {row.discordId && <a href={`https://discord.com/users/${row.discordId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-vx-accent-text hover:text-white">Discord profilini aç <ExternalLink className="h-3 w-3" /></a>}
              </div>
            </section>
          ))}
        </div>
      )}
    </Card>
  )
}
