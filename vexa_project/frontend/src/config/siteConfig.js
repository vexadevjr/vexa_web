// ─────────────────────────────────────────────────────────────────────────────
// Single source of truth for the whole application.
// Links, brand colours, contact details, prices, FAQ and page content live here.
// The backend seed script (backend/seed.js) also reads `catalog` from this file.
//
// This file must stay plain data: no imports, no JSX, no browser APIs.
//
// !! Values marked PLACEHOLDER (prices, contact details, guarantees, portfolio)
// !! are examples. Everything here can also be edited live from the admin panel (/admin).
// !! Reviews and satisfaction figures are NEVER stored here: they come from real customer reviews.
// !! Replace every PLACEHOLDER with your real information before going live.
// ─────────────────────────────────────────────────────────────────────────────
export const siteConfig = {
  // SEO: used by the server (meta tags, sitemap, structured data) and by the client on page changes.
  seo: {
    siteUrl: 'https://vexstar.com.tr',
    siteName: 'Vexstar',
    legalName: 'Vexstar Development',
    locale: 'tr_TR',
    image: '/og-image.jpg',
    imageAlt: 'Vexstar: Discord botu ve web sitesi yaptırma',
    pages: {
      '/': {
        title: 'Vexstar | Discord Bot Yaptırma ve Web Sitesi Tasarımı',
        description: 'Discord botu ve web sitesi yaptırın. Moderasyon, ekonomi, müzik, ticket botları ile kurumsal ve e-ticaret siteleri. Net fiyat, hızlı teslimat, 7/24 destek.',
        h1: 'Sunucunuz ve markanız için Discord botu ve web sitesi.',
        changefreq: 'weekly',
        priority: '1.0',
      },
      '/portfoy': {
        title: 'Projeler ve Referanslar | Discord Bot & Web Siteleri – Vexstar',
        description: 'Vexstar’ın tamamladığı Discord botu, web sitesi ve sunucu projelerinden seçmeler.',
        h1: 'Projeler ve Referanslar',
        changefreq: 'monthly',
        priority: '0.6',
      },
      '/kvkk-aydinlatma-metni': {
        title: 'KVKK Aydınlatma Metni | Vexstar',
        description: '6698 sayılı KVKK kapsamında Vexstar’ın kişisel verileri hangi amaçlarla, hangi hukuki sebeplerle işlediği ve haklarınız.',
        h1: 'KVKK Aydınlatma Metni',
        changefreq: 'yearly',
        priority: '0.3',
      },
      '/mesafeli-satis-sozlesmesi': {
        title: 'Mesafeli Satış Sözleşmesi ve Ön Bilgilendirme | Vexstar',
        description: 'Vexstar hizmet siparişlerine ilişkin mesafeli satış sözleşmesi, ön bilgilendirme ve cayma hakkı bilgileri.',
        h1: 'Mesafeli Satış Sözleşmesi ve Ön Bilgilendirme Formu',
        changefreq: 'yearly',
        priority: '0.3',
      },
      '/iptal-ve-iade': {
        title: 'İptal, İade ve Cayma Hakkı Koşulları | Vexstar',
        description: 'Vexstar Discord botu ve web sitesi hizmetlerinde sipariş iptali, ücret iadesi ve cayma hakkı koşulları.',
        h1: 'İptal, İade ve Cayma Hakkı Koşulları',
        changefreq: 'yearly',
        priority: '0.3',
      },
      '/gizlilik-politikasi': {
        title: 'Gizlilik Politikası ve KVKK Aydınlatma Metni | Vexstar',
        description: 'Vexstar’ın hangi kişisel verileri hangi amaçla işlediği, nasıl koruduğu ve KVKK kapsamındaki haklarınız.',
        h1: 'Gizlilik Politikası',
        changefreq: 'yearly',
        priority: '0.3',
      },
      '/kullanim-sartlari': {
        title: 'Kullanım Şartları ve Hizmet Koşulları | Vexstar',
        description: 'Vexstar Discord botu ve web sitesi hizmetlerinin sipariş, ödeme, teslimat, iptal ve iade koşulları ile kullanım şartları.',
        h1: 'Kullanım Şartları',
        changefreq: 'yearly',
        priority: '0.3',
      },
      '/cerez-politikasi': {
        title: 'Çerez Politikası | Vexstar',
        description: 'Vexstar web sitesinde kullanılan çerezler, saklama süreleri, amaçları ve tercihlerinizi nasıl yönetebileceğiniz.',
        h1: 'Çerez Politikası',
        changefreq: 'yearly',
        priority: '0.3',
      },
      '/iletisim': {
        title: 'İletişim ve Destek | Ücretsiz Teklif Al – Vexstar',
        description: 'Discord botu veya web sitesi için ücretsiz teklif alın, sipariş ve teknik destek taleplerinizi iletin. Taleplere 24 saat içinde dönüş yapılır.',
        h1: 'İletişim ve Destek',
        changefreq: 'monthly',
        priority: '0.7',
      },
    },
  },

  brand: {
    name: 'Vexstar Development',
    colors: {
      bg: '#090b12',          // Çok derin gece safiri (soluk gri değil, zengin koyu zemin)
      bgEnd: '#0d111d',       // Alt kısma doğru pürüzsüz gece mavisi geçişi
      surface: '#111625',     // Sol menü ve iç paneller (soğuk, şık gece laciverti)
      card: '#161c30',        // Ana hero ve ürün kartları (cam efektini en iyi gösteren derin safir tonu)
      line: '#252e4a',        // Pürüzsüz, parlamayan asil lacivert-çelik çerçeve çizgileri
      accent: '#7c52f0',      // Logondaki V harfiyle birebir uyumlu kraliyet moru
      accentHover: '#683ce0', // Buton hover rengi
      accentSoft: '#ede9fe',  // Açık vurgu yüzeyi
      accentText: '#b8a4ff',  // Koyu safir zemin üzerinde kristal gibi parlayan lavanta metin
      muted: '#9ea8c2',       // Soğuk mavi-gümüş alt tonlu, asla soluk durmayan okunaklı gri-mavi yazı
    },
  },

  // PLACEHOLDER contact details
  contact: {
    email: 'info@vexstar.com.tr',
    discord: 'Vexstar Development Discord sunucusu',
    hours: 'Destek kanalı 7/24 açıktır. Sipariş ve teklif yanıtları 09:00 – 24:00 arası verilir.',
    location: 'Türkiye',
  },

  links: {
    discord: 'https://discord.gg', // PLACEHOLDER: community invite
    support: 'https://discord.gg', // PLACEHOLDER: support channel
    payment: '', // PLACEHOLDER: payment / invoice link shown after an order (leave empty to hide)
    github: 'https://github.com',
    youtube: 'https://youtube.com',
    x: 'https://x.com',
  },

  currency: { code: 'TRY', symbol: '₺', locale: 'tr-TR' },

  // Client-side routes
  routes: {
    home: '/',
    bots: '/discord-hizmetleri',
    web: '/web-gelistirme',
    portfolio: '/portfoy',
    contact: '/iletisim',
    panel: '/panel',
    account: '/hesap',
    profile: '/hesap/profilim',
    orders: '/hesap/siparislerim',
    tickets: '/hesap/destek',
    settings: '/hesap/ayarlar',
    admin: '/admin',
    cookies: '/cerez-politikasi',
    privacy: '/gizlilik-politikasi',
    kvkk: '/kvkk-aydinlatma-metni',
    distance: '/mesafeli-satis-sozlesmesi',
    refund: '/iptal-ve-iade',
    product: '/urunler',
    terms: '/kullanim-sartlari',
  },

  // In-page anchors on the home page
  sections: {
    home: '#home',
    services: '#services',
  },

  // Cards on the home page
  serviceCards: [
    { title: 'Discord Hizmetleri', icon: 'discord', to: '/discord-hizmetleri', desc: 'Sunucunuz için gelişmiş, güvenli ve özelleştirilebilir botlar.' },
    { title: 'Web Geliştirme', icon: 'code', to: '/web-gelistirme', desc: 'Modern ve performanslı web siteleri ile projelerinizi büyütün.' },
    { title: 'Sunucu Çözümleri', icon: 'server', to: '/iletisim?konu=Sunucu%20Çözümleri', desc: 'Sunucu, hosting ve altyapı desteği ile kesintisiz hizmet.' },
    { title: 'Özel Yazılım', icon: 'settings', to: '/iletisim?konu=Özel%20Yazılım', desc: 'İhtiyacınıza özel yazılım çözümleri geliştiriyoruz.' },
  ],

  botCategories: ['Moderasyon', 'Müzik', 'Ekonomi', 'Kayıt'],

  // PLACEHOLDER prices (TRY). `price: null` means "get a quote".
  catalog: [
    {
      slug: 'vexstar-guard',
      category: 'discord-bot',
      subCategory: 'Moderasyon',
      name: 'Vexstar Guard',
      tagline: 'Gelişmiş moderasyon ve otomatik koruma',
      description: 'Spam, reklam ve küfür filtresiyle sunucunuzu 7/24 koruyan, detaylı log tutan moderasyon botu.',
      features: ['Spam, link ve küfür filtresi', 'Ban, mute ve uyarı sistemi', 'Detaylı log kanalları', 'Slash komut desteği', 'Özel bot adı ve avatar'],
      tags: ['ban', 'mute', 'log', 'koruma'],
      price: 1490,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 2,
      popular: false,
    },
    {
      slug: 'vexstar-shield',
      category: 'discord-bot',
      subCategory: 'Moderasyon',
      name: 'Vexstar Shield',
      tagline: 'Raid ve yetki kötüye kullanımına karşı koruma',
      description: 'Toplu giriş (raid), kanal silme ve yetki değişikliği girişimlerini algılayıp otomatik önlem alan koruma botu.',
      features: ['Raid algılama ve otomatik kilit', 'Kanal ve rol silme koruması', 'Güvenilir üye listesi', 'Anlık yönetici bildirimi', 'Özel bot adı ve avatar'],
      tags: ['raid', 'anti-nuke', 'güvenlik'],
      price: 2290,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 3,
      popular: true,
    },
    {
      slug: 'vexstar-music',
      category: 'discord-bot',
      subCategory: 'Müzik',
      name: 'Vexstar Music',
      tagline: 'Kesintisiz, yüksek kaliteli müzik botu',
      description: 'Sıra yönetimi, ses efektleri ve çalma listesi desteğiyle sesli kanallarınız için müzik botu.',
      features: ['YouTube ve Spotify bağlantı desteği', 'Sıra, döngü ve karıştırma', 'Ses efektleri ve ekolayzır', 'Sunucuya özel çalma listeleri', 'Slash komut desteği'],
      tags: ['müzik', 'şarkı', 'ses'],
      price: 1190,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 2,
      popular: false,
    },
    {
      slug: 'vexstar-economy',
      category: 'discord-bot',
      subCategory: 'Ekonomi',
      name: 'Vexstar Economy',
      tagline: 'Sunucunuza özel sanal ekonomi sistemi',
      description: 'Günlük ödül, çalışma, bahis ve sıralama komutlarıyla üyeleri aktif tutan ekonomi botu.',
      features: ['Günlük ödül ve çalışma komutları', 'Sunucuya özel para birimi', 'Sıralama tablosu', 'Yönetici ekonomi araçları', 'Özel bot adı ve avatar'],
      tags: ['ekonomi', 'para', 'oyun'],
      price: 1690,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 3,
      popular: false,
    },
    {
      slug: 'vexstar-market',
      category: 'discord-bot',
      subCategory: 'Ekonomi',
      name: 'Vexstar Market',
      tagline: 'Rol marketi ve envanter sistemi',
      description: 'Üyelerin sanal para ile rol ve ödül satın alabildiği, yönetilebilir mağaza ve envanter botu.',
      features: ['Rol ve ödül marketi', 'Üye envanteri ve hediye gönderme', 'Stok ve süreli ürünler', 'Satın alma logları', 'Vexstar Economy ile entegrasyon'],
      tags: ['market', 'rol', 'mağaza'],
      price: 1990,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 4,
      popular: false,
    },
    {
      slug: 'vexstar-register',
      category: 'discord-bot',
      subCategory: 'Kayıt',
      name: 'Vexstar Register',
      tagline: 'Otomatik kayıt ve doğrulama sistemi',
      description: 'Yeni üyeleri karşılayan, kayıt formunu alıp rolleri otomatik veren kayıt ve doğrulama botu.',
      features: ['Butonlu kayıt ve doğrulama', 'Otomatik rol verme', 'Karşılama ve ayrılma mesajları', 'Kayıt yetkilisi istatistikleri', 'Özel bot adı ve avatar'],
      tags: ['kayıt', 'doğrulama', 'hoşgeldin'],
      price: 990,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 2,
      popular: false,
    },

    {
      slug: 'web-kurumsal',
      category: 'web',
      subCategory: 'Kurumsal',
      name: 'Kurumsal Web Sitesi',
      tagline: 'Markanızı güvenle temsil eden profesyonel site',
      description: 'Şirketiniz için özel tasarlanmış, hızlı ve mobil uyumlu kurumsal web sitesi.',
      features: ['5 sayfaya kadar özel tasarım', 'Mobil uyumlu (responsive) arayüz', 'Temel SEO kurulumu', 'İletişim formu', 'SSL sertifikası kurulumu'],
      tags: ['kurumsal', 'web sitesi', 'şirket'],
      price: 12900,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 10,
      popular: false,
    },
    {
      slug: 'web-eticaret',
      category: 'web',
      subCategory: 'E-Ticaret',
      name: 'E-Ticaret Sitesi',
      tagline: 'Satışa hazır, yönetilebilir online mağaza',
      description: 'Ürün yönetimi, sepet ve sipariş takibi ile satışa hazır e-ticaret altyapısı.',
      features: ['Sınırsız ürün ve kategori', 'Sepet ve sipariş yönetimi', 'Yönetim paneli', 'Ödeme sağlayıcı entegrasyonu', 'Mobil uyumlu arayüz'],
      tags: ['e-ticaret', 'mağaza', 'satış'],
      price: 34900,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 21,
      popular: true,
    },
    {
      slug: 'web-ozel-script',
      category: 'web',
      subCategory: 'Özel Script',
      name: 'Özel Script & Entegrasyon',
      tagline: 'İhtiyacınıza göre yazılan özel bileşenler',
      description: 'Mevcut sitenize veya sisteminize özel script, API entegrasyonu ve otomasyon geliştirme.',
      features: ['İhtiyaca özel geliştirme', 'API ve üçüncü taraf entegrasyonu', 'Kod belgelendirmesi', 'Test ve teslim desteği'],
      tags: ['script', 'api', 'entegrasyon', 'otomasyon'],
      price: 4900,
      priceFrom: true,
      currency: 'TRY',
      period: 'tek seferlik',
      deliveryDays: 5,
      popular: false,
    },

    {
      slug: 'sunucu-kurulum',
      category: 'server',
      subCategory: 'Sunucu',
      name: 'Sunucu Kurulum & Yönetim',
      tagline: 'Kesintisiz çalışan altyapı',
      description: 'VPS ve hosting kurulumu, güvenlik yapılandırması, yedekleme ve izleme.',
      features: ['Sunucu kurulumu ve güvenlik ayarları', 'Yedekleme ve izleme', 'Uygulama dağıtımı', 'Aylık bakım seçeneği'],
      tags: ['sunucu', 'vps', 'hosting', 'altyapı'],
      price: null,
      currency: 'TRY',
      period: 'teklife göre',
      deliveryDays: null,
      popular: false,
    },
    {
      slug: 'ozel-yazilim',
      category: 'software',
      subCategory: 'Özel Yazılım',
      name: 'Özel Yazılım Geliştirme',
      tagline: 'İş süreçlerinize özel yazılım çözümleri',
      description: 'Masaüstü, web ve otomasyon projeleri için ihtiyaç analizi ile başlayan özel yazılım geliştirme.',
      features: ['İhtiyaç analizi ve planlama', 'Özel yazılım geliştirme', 'Test ve teslim', 'Teslim sonrası destek'],
      tags: ['yazılım', 'özel', 'otomasyon'],
      price: null,
      currency: 'TRY',
      period: 'teklife göre',
      deliveryDays: null,
      popular: false,
    },
  ],

  // Comparison table on the Discord bots page. `slugs` = bots that include the feature.

  // PLACEHOLDER business commitments: confirm each one before publishing.
  guarantees: [
    { icon: 'refresh', title: '7 Gün Memnuniyet Garantisi', text: 'Teslimattan sonraki 7 gün içinde, belirtilen özelliklerin eksik çalışması halinde ücretsiz düzeltme yapılır.' },
    { icon: 'shield', title: '30 Gün Hata Düzeltme', text: 'Teslim sonrası 30 gün boyunca ortaya çıkan hatalar ücretsiz giderilir.' },
    { icon: 'clock', title: 'SLA: 24 Saat Yanıt', text: 'Destek taleplerine en geç 24 saat içinde dönüş yapılır.' },
  ],

  // Short trust row used inside checkout / auth modals
  trust: [
    { icon: 'lock', title: 'SSL ile şifreli bağlantı' },
    { icon: 'shield', title: 'Bilgileriniz üçüncü kişilerle paylaşılmaz' },
    { icon: 'clock', title: '24 saat içinde yanıt' },
  ],

  steps: [
    { title: 'Talebinizi iletin', desc: 'Sipariş veya teklif formunu doldurun. İhtiyacınızı birlikte netleştirelim.' },
    { title: 'Planlama ve onay', desc: 'Kapsam, teslim süresi ve fiyat yazılı olarak size iletilir; onayınızla başlarız.' },
    { title: 'Geliştirme ve ara bildirim', desc: 'Çalışma sürecinde ilerleme paylaşılır, geri bildirimleriniz doğrudan uygulanır.' },
    { title: 'Teslim ve destek', desc: 'Kurulum yapılır, kullanım anlatılır ve garanti süresince destek devam eder.' },
  ],

  faq: [
    { q: 'Sipariş verdikten sonra süreç nasıl ilerliyor?', a: 'Sipariş formunuz bize ulaştığında en geç 24 saat içinde sizinle iletişime geçeriz. Kapsam ve teslim süresi netleştikten sonra çalışmaya başlanır.' },
    { q: 'Ödeme nasıl yapılıyor?', a: 'Sipariş formu ödeme almaz. Talebiniz onaylandıktan sonra ödeme bilgileri size iletilir; ödeme yapılmadan geliştirmeye başlanmaz.' },
    { q: 'Teslim süreleri nelerdir?', a: 'Her paketin kartında tahmini teslim süresi yazar. Özel istekler için süre, planlama aşamasında yazılı olarak bildirilir.' },
    { q: 'Teslimattan sonra destek alabilir miyim?', a: 'Evet. Garanti süresi boyunca hatalar ücretsiz düzeltilir. Sonrasında bakım ve destek için ayrı bir plan sunulabilir.' },
    { q: 'Özel bir bot veya yazılım yaptırabilir miyim?', a: 'Evet. İletişim formundan ihtiyacınızı anlatın, size kapsam ve fiyat teklifi hazırlayalım.' },
  ],

  // Shop categories: each one gets a page, a sidebar menu entry and its own SEO tags. Admins can add more in /admin -> Ürünler.
  // Built-in ids (stored on products): 'discord-bot', 'web'. Custom categories live at /kategori/<id>.
  categories: [
    {
      id: 'discord-bot',
      path: '/discord-hizmetleri',
      name: 'Discord Hizmetleri',
      icon: 'discord',
      title: 'Discord Hizmetleri',
      description: 'Bot geliştirme, sunucu kurulumu ve özel Discord çözümleri. Her hizmet sunucunuzun ihtiyacına göre hazırlanır ve net fiyatla, belirtilen sürede teslim edilir.',
      seoTitle: 'Discord Hizmetleri | Bot Yaptırma ve Sunucu Kurulumu – Vexstar',
      seoDescription: 'Discord bot yaptırma, sunucu kurulumu ve özel Discord çözümleri. Moderasyon, ticket, müzik, ekonomi botları; hazır paketler, net fiyat ve hızlı teslimat.',
    },
    {
      id: 'web',
      path: '/web-gelistirme',
      name: 'Web Geliştirme',
      icon: 'code',
      title: 'Web Sitesi Yaptırma: Kurumsal ve E-Ticaret Paketleri',
      description: 'Şeffaf fiyatlar ve net teslim süreleri. Her paket, kapsamı ve teslim tarihi yazılı olarak onaylandıktan sonra başlar.',
      seoTitle: 'Web Sitesi Yaptırma | Kurumsal ve E-Ticaret Web Tasarım – Vexstar',
      seoDescription: 'Mobil uyumlu, hızlı ve SEO’ya hazır kurumsal tanıtım siteleri ile e-ticaret web siteleri. Hazır paketler, net fiyat ve profesyonel teslimat.',
    },
  ],

  // Legal identity shown on the legal pages. Fill it in from /admin -> Site Ayarları -> Yasal Bilgiler.
  legal: { unvan: '', adres: '', vergiDairesi: '', vergiNo: '', mersis: '', eposta: '', telefon: '', kep: '', yetkili: '' },

  // Real projects are added from the admin panel (/admin -> Portföy).
  portfolio: [],

}
