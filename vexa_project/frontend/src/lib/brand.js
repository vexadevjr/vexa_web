import { siteConfig } from '../config/siteConfig.js'

const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
const HEX = /^#[0-9a-f]{6}$/i

function hexToTriplet(hex) {
  const n = parseInt(hex.slice(1), 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

// [key, label, hint]: every site colour that can be edited in the admin panel
export const THEME_TOKENS = [
  ['bg', 'Sayfa arka planı', 'Sitenin ana zemin rengi.'],
  ['bgEnd', 'Arka plan geçişi', 'Zeminin alt kısmında karıştığı renk.'],
  ['surface', 'Yüzey', 'Kenar çubuğu, menüler, arama kutusu.'],
  ['card', 'Kart', 'Kartlar, paneller ve kutular.'],
  ['line', 'Çizgi / kenarlık', 'Ayırıcı çizgiler ve çerçeveler.'],
  ['accent', 'Vurgu rengi', 'Düğmeler ve seçili öğeler.'],
  ['accentHover', 'Vurgu (üzerine gelince)', 'Düğme hover rengi.'],
  ['accentSoft', 'Vurgu (açık)', 'Rozet ve başlık vurguları.'],
  ['accentText', 'Vurgu (yazı / ikon)', 'Bağlantılar, ikonlar, küçük başlıklar.'],
  ['muted', 'Soluk yazı', 'İkincil açıklama metinleri.'],
]

export const THEME_PRESETS = [
  { name: 'Vexstar Mor', colors: { ...siteConfig.brand.colors } },
  { name: 'Gece Mavisi', colors: { bg: '#0b1220', bgEnd: '#0f1a2e', surface: '#111c30', card: '#16233b', line: '#2a3b5c', accent: '#3b82f6', accentHover: '#2563eb', accentSoft: '#dbeafe', accentText: '#93c5fd', muted: '#b6c2d9' } },
  { name: 'Zümrüt', colors: { bg: '#0a1210', bgEnd: '#0e1a16', surface: '#12201b', card: '#172a23', line: '#28443a', accent: '#10b981', accentHover: '#059669', accentSoft: '#d1fae5', accentText: '#6ee7b7', muted: '#b3cdc2' } },
  { name: 'Gül', colors: { bg: '#140b10', bgEnd: '#1b0f16', surface: '#20121a', card: '#2a1722', line: '#4a2a3a', accent: '#ec4899', accentHover: '#db2777', accentSoft: '#fce7f3', accentText: '#f9a8d4', muted: '#d9bccb' } },
  { name: 'Turuncu', colors: { bg: '#130e0a', bgEnd: '#1a120c', surface: '#1f1610', card: '#291d14', line: '#4a3626', accent: '#f97316', accentHover: '#ea580c', accentSoft: '#ffedd5', accentText: '#fdba74', muted: '#d6c3b0' } },
  { name: 'Kömür', colors: { bg: '#0d0d0f', bgEnd: '#131316', surface: '#17171b', card: '#1e1e23', line: '#34343c', accent: '#6366f1', accentHover: '#4f46e5', accentSoft: '#e0e7ff', accentText: '#a5b4fc', muted: '#c4c4cc' } },
]

// Publishes the palette as CSS variables (--vx-bg, --vx-card, ...). Invalid / missing tokens fall back to the defaults.
// "important" is needed because the legacy stylesheet pins the variables on <html> with !important.
export function applyBrand(colors = {}) {
  const root = document.documentElement
  const src = colors && typeof colors === 'object' ? colors : {}
  for (const [key, def] of Object.entries(siteConfig.brand.colors)) {
    const hex = HEX.test(src[key] || '') ? src[key] : def
    root.style.setProperty(`--vx-${kebab(key)}`, hexToTriplet(hex), 'important')
  }
}
