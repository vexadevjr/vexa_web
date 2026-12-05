// Order-form fields an admin can switch on per product (mirrors backend/utils/orderFields.js).
export const GROUP_LABELS = { general: 'Genel', web: 'Web sitesi', discord: 'Discord' }
export const ORDER_FIELD_PRESETS = {
  botLogo: { group: 'general', label: 'Logo', hint: 'Kare bir görsel önerilir (JPG, PNG veya WebP).', type: 'image', error: 'Lütfen bir logo yükleyin.' },
  brandName: { group: 'web', label: 'Marka / Firma Adı', placeholder: 'Örn: Vexstar', hint: '', type: 'text', regex: /^.{2,80}$/, error: 'Marka adı 2-80 karakter olmalıdır.' },
  domainName: { group: 'web', label: 'Alan Adı (Domain)', placeholder: 'ornek.com', hint: 'Varsa mevcut alan adınızı yazın.', type: 'text', regex: /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i, error: 'Geçerli bir alan adı girin (örn: ornek.com).' },
  referenceUrl: { group: 'web', label: 'Referans Site Linki', placeholder: 'https://...', hint: 'Beğendiğiniz bir site varsa bağlantısını ekleyin.', type: 'text', regex: /^https:\/\/\S{4,280}$/, error: 'Geçerli bir https:// bağlantısı girin.' },
  brandColors: { group: 'web', label: 'Renk Tercihi', placeholder: 'Örn: Siyah ve mor', hint: '', type: 'text', regex: /^.{2,100}$/, error: 'Renk tercihi 2-100 karakter olmalıdır.' },
  discordUsername: { group: 'discord', label: 'Discord Kullanıcı Adı', placeholder: 'kullanıcı adınız', hint: '', type: 'text', regex: /^.{2,40}$/, error: 'Discord kullanıcı adınızı girin (2-40 karakter).' },
  discordServerId: { group: 'discord', label: 'Discord Sunucu ID', placeholder: '123456789012345678', hint: 'Discord → Ayarlar → Gelişmiş → Geliştirici Modu’nu açın, sunucu adına sağ tıklayıp “Sunucu ID’sini Kopyala” seçin.', type: 'text', regex: /^\d{17,20}$/, error: 'Geçerli bir Discord sunucu ID girin (17-20 haneli sayı).' },
  botToken: { group: 'discord', label: 'Discord Bot Token', placeholder: 'MTIz...', hint: 'Discord Developer Portal → Uygulamanız → Bot → “Reset Token”.', type: 'secret', regex: /^[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{15,}$/, error: 'Geçerli bir bot token girin.' },
  botName: { group: 'discord', label: 'Discord Bot Adı', placeholder: 'Örn: Nova Guard', hint: '', type: 'text', regex: /^.{2,32}$/, error: 'Bot adı 2-32 karakter olmalıdır.' },
  serverInvite: { group: 'discord', label: 'Discord Sunucu Linki', placeholder: 'https://discord.gg/xxxxxxx', hint: 'Süresiz davet bağlantısı oluşturmanız önerilir.', type: 'text', regex: /^https:\/\/(discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[A-Za-z0-9-]{2,32}\/?$/, error: 'Geçerli bir davet linki girin (https://discord.gg/...).' },
}
export const PRESET_KEYS = Object.keys(ORDER_FIELD_PRESETS)
export const labelOf = (d) => d.label || (ORDER_FIELD_PRESETS[d.key] ? ORDER_FIELD_PRESETS[d.key].label : '')

// client-side check (the server validates again)
export function validateOrderFields(defs = [], values = {}) {
  const errors = {}
  for (const d of defs) {
    const v = (values[d.key] || '').trim()
    const p = ORDER_FIELD_PRESETS[d.key]
    if (!v) {
      if (d.required) errors[`f_${d.key}`] = `${labelOf(d)} zorunludur.`
      continue
    }
    if (p && p.regex && !p.regex.test(v)) errors[`f_${d.key}`] = p.error
  }
  return errors
}
