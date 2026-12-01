import { createContext, useCallback, useContext, useEffect, useMemo, useState, useRef } from 'react'
import { api, tokenStore } from '../lib/api.js'
import { liveUser } from '../lib/live.js'

const AppContext = createContext(null)
const USER_KEY = 'vexstar_user'
const CART_KEY = 'vexstar_cart'
function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
    // hizmetler adetle satılmaz: her satır tek sipariştir
    return Array.isArray(value) ? value.filter((i) => i && i.key && i.product).map((i) => ({ ...i, quantity: 1 })) : []
  } catch { return [] }
}

// the signed-in user is remembered next to the session token, so a reload shows the avatar immediately
function readUser() {
  try {
    return tokenStore.get() ? JSON.parse(localStorage.getItem(USER_KEY)) : null
  } catch (e) {
    return null
  }
}
function writeUser(user) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user))
    else localStorage.removeItem(USER_KEY)
  } catch (e) {
    /* storage unavailable */
  }
}

export const useApp = () => useContext(AppContext)

export function AppProvider({ children }) {
  const [user, setUser] = useState(readUser)
  const [live, setLive] = useState({ order: 0, ticket: 0 }) // sayaçlar: değişince ilgili sayfalar veriyi yeniler
  const [liveEvent, setLiveEvent] = useState(null) // son canlı olay (bildirim balonu için)
  const [checking, setChecking] = useState(() => Boolean(tokenStore.get()) && !readUser())
  const [authOpen, setAuthOpen] = useState(false)
  const [authTab, setAuthTab] = useState('login')
  const [resetToken, setResetToken] = useState('') // /?reset=<e-posta bağlantısı> ile gelen şifre sıfırlama anahtarı
  const [orderItems, setOrderItems] = useState(null) // [{ key, product, months }] — tek ürün ya da tüm sepet
  const [cart, setCart] = useState(readCart)
  const [cartOpen, setCartOpen] = useState(false)
  const [cartToast, setCartToast] = useState(null)
  const cartRef = useRef(cart)
  cartRef.current = cart
  const [authNotice, setAuthNotice] = useState('')
  const [verificationEmail, setVerificationEmail] = useState('')
  const pendingOrder = useRef(null) // product the visitor wanted to order before logging in

  // restore an existing session
  useEffect(() => {
    if (!tokenStore.get()) return
    api
      .me()
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err.status === 401) {
          tokenStore.set(null)
          setUser(null)
        }
      })
      .finally(() => setChecking(false))
  }, [])

  useEffect(() => {
    writeUser(user)
  }, [user])

  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)) } catch { /* storage unavailable */ }
  }, [cart])

  const addToCart = useCallback((product, months = null) => {
    const term = months || product?._term || null
    const key = `${product.slug || product.id}:${term || 'once'}`
    const exists = cartRef.current.some((item) => item.key === key)
    if (!exists) setCart((items) => (items.some((item) => item.key === key) ? items : [...items, { key, product, months: term, quantity: 1 }]))
    setCartToast({ id: Date.now(), kind: exists ? 'exists' : 'added', name: product.name, image: (product.images || [])[0] || '' })
  }, [])
  const removeFromCart = useCallback((key) => setCart((items) => items.filter((item) => item.key !== key)), [])
  const restoreCartItems = useCallback((list) => setCart((items) => { const have = new Set(items.map((i) => i.key)); return [...items, ...list.filter((i) => !have.has(i.key))] }), [])
  const clearCart = useCallback(() => setCart([]), [])
  // abonelik süresini sepette değiştir; aynı ürün+süre zaten varsa satırlar birleşir
  const setCartTerm = useCallback((key, months) => {
    setCart((items) => {
      const cur = items.find((item) => item.key === key)
      if (!cur) return items
      const nextKey = `${cur.product.slug || cur.product.id}:${months || 'once'}`
      if (nextKey === key) return items
      if (items.some((item) => item.key === nextKey)) return items.filter((item) => item.key !== key)
      return items.map((item) => (item.key === key ? { ...item, key: nextKey, months, product: { ...item.product, _term: months } } : item))
    })
  }, [])
  const openCart = useCallback(() => { setCartToast(null); setCartOpen(true) }, [])
  const closeCart = useCallback(() => setCartOpen(false), [])
  const dismissCartToast = useCallback(() => setCartToast(null), [])

  // Anlık güncelleme: oturum açıkken sunucudan sipariş / destek olayları gelir, F5 gerekmez
  const uid = user && user.id
  useEffect(() => {
    const token = tokenStore.get()
    if (!uid || !token) return undefined
    return liveUser(token, (type, d) => {
      if (type !== 'order' && type !== 'ticket' && type !== 'sync') return
      setLive((l) => ({ order: l.order + (type === 'ticket' ? 0 : 1), ticket: l.ticket + (type === 'order' ? 0 : 1) }))
      if (type !== 'sync') setLiveEvent({ ...d, type, id: `${type}-${d.id || ''}-${d.at || Date.now()}` })
    })
  }, [uid])

  const finishAuth = useCallback((data) => {
    tokenStore.set(data.token)
    setUser(data.user)
    setAuthOpen(false)
    setAuthNotice('')
    // continue the order the visitor started before signing in
    if (pendingOrder.current) {
      setOrderItems(pendingOrder.current)
      pendingOrder.current = null
    }
  }, [])

  // Returning from Google / Discord: /?oauth=<one-time code> (success) or /?auth_error=<reason> (failure)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('oauth')
    const failure = params.get('auth_error')
    const reset = params.get('reset')
    if (!code && !failure && !reset) return
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    if (reset) {
      setResetToken(reset.slice(0, 2000))
      setAuthOpen(true)
    } else if (code) {
      api
        .exchange(code)
        .then((data) => {
          if (data.requiresEmailVerification) {
            setVerificationEmail(data.email || '')
            setAuthTab('login')
            setAuthOpen(true)
          } else finishAuth(data)
        })
        .catch((err) => {
          setAuthNotice(err.message)
          setAuthTab('login')
          setAuthOpen(true)
        })
    } else {
      const messages = {
        not_configured: 'Bu giriş yöntemi henüz yapılandırılmadı. Lütfen e-posta ile giriş yapın.',
        cancelled: 'Giriş iptal edildi.',
        invalid_state: 'Giriş oturumu doğrulanamadı. Lütfen tekrar deneyin.',
        email_unverified: 'Hesabınızın e-posta adresi doğrulanmamış veya paylaşılmamış. Doğrulanmış bir e-posta gereklidir.',
        failed: 'Giriş tamamlanamadı. Lütfen tekrar deneyin.',
      }
      setAuthNotice(messages[failure] || messages.failed)
      setAuthTab('login')
      setAuthOpen(true)
    }
  }, [finishAuth])

  const login = useCallback(async (payload) => finishAuth(await api.login(payload)), [finishAuth])
  const register = useCallback((payload) => api.register(payload), [])
  const completeAuth = useCallback((data) => {
    setVerificationEmail('')
    finishAuth(data)
  }, [finishAuth])
  const logout = useCallback(() => {
    tokenStore.set(null)
    setUser(null)
  }, [])

  const openAuth = useCallback((tab = 'login') => {
    setAuthTab(tab)
    setAuthOpen(true)
  }, [])
  const closeAuth = useCallback(() => {
    setAuthOpen(false)
    pendingOrder.current = null
  }, [])

  // ordering needs an account: guests are sent to login / register first and returned to the order afterwards
  const startOrder = useCallback(
    (items) => {
      const list = (items || []).filter((i) => i && i.product && i.product.price != null)
      if (!list.length) return
      if (!user) {
        pendingOrder.current = list
        setAuthNotice('Sipariş vermek için giriş yapın veya kayıt olun.')
        setAuthTab('login')
        setAuthOpen(true)
        return
      }
      setOrderItems(list)
    },
    [user]
  )
  // tek ürün siparişi
  const openOrder = useCallback(
    (base, months) => startOrder([{ key: `${base.slug || base.id}:${months || 'once'}`, product: base, months: months || null }]),
    [startOrder]
  )
  // tüm sepeti tek akışta siparişe çevir
  const checkoutCart = useCallback((items) => {
    setCartOpen(false)
    startOrder(items)
  }, [startOrder])
  const closeOrder = useCallback(() => setOrderItems(null), [])
  // sipariş oluşunca ilgili satır sepetten düşer
  const completeCartKey = useCallback((key) => setCart((items) => items.filter((item) => item.key !== key)), [])
  const orderProduct = orderItems && orderItems.length ? orderItems[0].product : null

  const value = useMemo(
    () => ({
      user, setUser, checking, login, register, completeAuth, verificationEmail, setVerificationEmail, logout,
      authOpen, authTab, authNotice, openAuth, closeAuth, resetToken, clearResetToken: () => setResetToken(''),
      orderProduct, orderItems, openOrder, closeOrder, cart, addToCart, removeFromCart, clearCart, restoreCartItems, live, liveEvent,
      setCartTerm, cartOpen, openCart, closeCart, cartToast, dismissCartToast, checkoutCart, completeCartKey,
    }),
    [user, setUser, checking, login, register, completeAuth, verificationEmail, setVerificationEmail, logout, authOpen, authTab, authNotice, openAuth, closeAuth, resetToken, orderProduct, orderItems, openOrder, closeOrder, cart, addToCart, removeFromCart, clearCart, restoreCartItems, setCartTerm, cartOpen, openCart, closeCart, cartToast, dismissCartToast, checkoutCart, completeCartKey, live, liveEvent]
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
