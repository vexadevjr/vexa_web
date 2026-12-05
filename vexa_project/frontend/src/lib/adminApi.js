// Admin API client. The session lives in an httpOnly cookie (JavaScript cannot read it), and every
// request carries a custom header that cross-site pages cannot send (CSRF protection).
const BASE = `${import.meta.env.VITE_API_URL || ''}/api/admin`

export class AdminError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function call(method, path, body) {
  let res
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-VX-Admin': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    throw new AdminError('Sunucuya ulaşılamadı.', 0)
  }
  let data = null
  try {
    data = await res.json()
  } catch (e) {
    /* empty body */
  }
  if (!res.ok) throw new AdminError((data && data.message) || 'Bir hata oluştu.', res.status)
  return data
}

// CSV dışa aktarma: oturum çerezi ile indirir (dosya adı sunucudan gelir)
async function download(kind) {
  let res
  try {
    res = await fetch(`${BASE}/export/${kind}`, { credentials: 'same-origin', headers: { 'X-VX-Admin': '1' } })
  } catch (e) {
    throw new AdminError('Sunucuya ulaşılamadı.', 0)
  }
  if (!res.ok) {
    let m = 'İndirilemedi.'
    try { m = (await res.json()).message || m } catch (e) { /* boş gövde */ }
    throw new AdminError(m, res.status)
  }
  const blob = await res.blob()
  const cd = res.headers.get('Content-Disposition') || ''
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = (cd.match(/filename="([^"]+)"/) || [])[1] || `${kind}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

const qs = (o = {}) => {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '' && v !== null) p.set(k, v)
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const admin = {
  config: () => call('GET', '/config'),
  login: (payload) => call('POST', '/login', payload),
  logout: () => call('POST', '/logout', {}),
  me: () => call('GET', '/me'),
  overview: () => call('GET', '/overview'),
  analytics: (range) => call('GET', `/analytics${qs({ range })}`),
  visitors: (params) => call('GET', `/visitors${qs(params)}`),
  products: () => call('GET', '/products'),
  createProduct: (p) => call('POST', '/products', p),
  updateProduct: (slug, p) => call('PUT', `/products/${encodeURIComponent(slug)}`, p),
  deleteProduct: (slug) => call('DELETE', `/products/${encodeURIComponent(slug)}`),
  reorderProducts: (category, order) => call('POST', '/products-reorder', { category, order }),
  renameSub: (payload) => call('POST', '/products-rename-sub', payload),
  uploadMedia: (data) => call('POST', '/media', { data }),
  content: () => call('GET', '/content'),
  teamDiscord: (id) => call('GET', `/team/discord/${encodeURIComponent(id)}`),
  saveContent: (key, value) => call('PUT', `/content/${key}`, { value }),
  resetContent: (key) => call('DELETE', `/content/${key}`),
  tickets: (params) => call('GET', `/tickets${qs(params)}`),
  ticket: (no) => call('GET', `/tickets/${encodeURIComponent(no)}`),
  replyTicket: (no, text, images = []) => call('POST', `/tickets/${encodeURIComponent(no)}/reply`, { text, images }),
  setTicketStatus: (no, status) => call('PATCH', `/tickets/${encodeURIComponent(no)}`, { status }),
  deleteTicket: (no) => call('DELETE', `/tickets/${encodeURIComponent(no)}`),
  orders: (params) => call('GET', `/orders${qs(params)}`),
  orderSecret: (no, key) => call('GET', `/orders/${encodeURIComponent(no)}/secret${qs({ key })}`),
  purgeSecrets: (no) => call('DELETE', `/orders/${encodeURIComponent(no)}/secret`),
  deleteOrder: (no) => call('DELETE', `/orders/${encodeURIComponent(no)}`),
  deleteOrders: (orderNos) => call('POST', '/orders-delete', { orderNos }),
  setPayment: (no, status) => call('PATCH', `/orders/${encodeURIComponent(no)}/payment`, { status }),
  setOrderMeta: (no, body) => call('PATCH', `/orders/${encodeURIComponent(no)}/meta`, body),
  coupons: () => call('GET', '/coupons'),
  createCoupon: (c) => call('POST', '/coupons', c),
  updateCoupon: (id, c) => call('PUT', `/coupons/${id}`, c),
  deleteCoupon: (id) => call('DELETE', `/coupons/${id}`),
  maintenance: () => call('GET', '/maintenance'),
  cleanup: () => call('POST', '/maintenance/cleanup', {}),
  download,
  setOrderStatus: (no, status) => call('PATCH', `/orders/${encodeURIComponent(no)}`, { status }),
  reviews: (status) => call('GET', `/reviews${qs({ status })}`),
  setReviewStatus: (id, status) => call('PATCH', `/reviews/${id}`, { status }),
  deleteReview: (id) => call('DELETE', `/reviews/${id}`),
  blockUser: (id, disabled) => call('PATCH', `/users/${id}`, { disabled }),
  deleteUser: (id) => call('DELETE', `/users/${id}`),
  users: (params) => call('GET', `/users${qs(params)}`),
  applyDiscount: (scope, target, percent) => call('POST', '/discounts', { scope, target, percent }),
  termDiscounts: () => call('GET', '/term-discounts'),
  saveTermDiscounts: (discounts) => call('PUT', '/term-discounts', { discounts }),
  audit: (params) => call('GET', `/audit${qs(params)}`),
  auditVerify: () => call('GET', '/audit/verify'),
  paymentSettings: () => call('GET', '/payment-settings'),
  savePaymentSettings: (settings) => call('PUT', '/payment-settings', settings),
  testPaymentSettings: (settings) => call('POST', '/payment-settings/test', settings),
}
