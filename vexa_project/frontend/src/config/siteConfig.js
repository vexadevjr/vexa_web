// Single source of truth for static defaults (SEO, routes, brand colours, page structure).
// Contact details, links, FAQ, legal identity, products and portfolio are managed from the admin panel (/admin).
// This file must stay plain data: no imports, no JSX, no browser APIs.
export const siteConfig = {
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
      bg: '#0e0d14',
      bgEnd: '#13111b',
      surface: '#171522',
      card: '#1e1b2b',
      line: '#363149',
      accent: '#7c52f0',
      accentHover: '#6a3fe0',
      accentSoft: '#ede7ff',
      accentText: '#bfaaff',
      muted: '#c4bed3',
    },
  },

  contact: { email: '', discord: '', hours: '', location: '' },
  links: { discord: '', support: '', payment: '', github: '', youtube: '', x: '' },

  currency: { code: 'TRY', symbol: '₺', locale: 'tr-TR' },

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

  sections: { home: '#home', services: '#services' },

  serviceCards: [
    { title: 'Discord Hizmetleri', icon: 'discord', to: '/discord-hizmetleri', desc: 'Sunucunuz için gelişmiş, güvenli ve özelleştirilebilir botlar.' },
    { title: 'Web Geliştirme', icon: 'code', to: '/web-gelistirme', desc: 'Modern ve performanslı web siteleri ile projelerinizi büyütün.' },
    { title: 'Sunucu Çözümleri', icon: 'server', to: '/iletisim?konu=Sunucu%20Çözümleri', desc: 'Sunucu, hosting ve altyapı desteği ile kesintisiz hizmet.' },
    { title: 'Özel Yazılım', icon: 'settings', to: '/iletisim?konu=Özel%20Yazılım', desc: 'İhtiyacınıza özel yazılım çözümleri geliştiriyoruz.' },
  ],

  // Products are managed from /admin -> Ürünler & Fiyatlar.
  catalog: [],

  // Guarantee cards are added from /admin -> Site Ayarları only when the business really offers them.
  guarantees: [],

  trust: [
    { icon: 'lock', title: 'SSL ile şifreli bağlantı' },
    { icon: 'shield', title: 'Bilgileriniz üçüncü kişilerle paylaşılmaz' },
    { icon: 'clock', title: '24 saat içinde yanıt' },
  ],

  steps: [
    { title: 'Talebinizi iletin', desc: 'Sipariş veya teklif formunu doldurun. İhtiyacınızı birlikte netleştirelim.' },
    { title: 'Planlama ve onay', desc: 'Kapsam, teslim süresi ve fiyat yazılı olarak size iletilir; onayınızla başlarız.' },
    { title: 'Geliştirme ve ara bildirim', desc: 'Çalışma sürecinde ilerleme paylaşılır, geri bildirimleriniz doğrudan uygulanır.' },
    { title: 'Teslim ve destek', desc: 'Kurulum yapılır, kullanım anlatılır ve teslim sonrası hata düzeltme desteği sağlanır.' },
  ],

  faq: [
    { q: 'Sipariş verdikten sonra süreç nasıl ilerliyor?', a: 'Sipariş formunuz bize ulaştığında en geç 24 saat içinde sizinle iletişime geçeriz. Kapsam ve teslim süresi netleştikten sonra çalışmaya başlanır.' },
    { q: 'Ödeme nasıl yapılıyor?', a: 'Sipariş formu ödeme almaz. Talebiniz onaylandıktan sonra ödeme bilgileri size iletilir; ödeme yapılmadan geliştirmeye başlanmaz.' },
    { q: 'Teslim süreleri nelerdir?', a: 'Her paketin kartında tahmini teslim süresi yazar. Özel istekler için süre, planlama aşamasında yazılı olarak bildirilir.' },
    { q: 'Teslimattan sonra destek alabilir miyim?', a: 'Evet. Teslimden sonra ortaya çıkan hatalar ücretsiz düzeltilir. Sonrasında bakım ve destek için ayrı bir plan sunulabilir.' },
    { q: 'Özel bir bot veya yazılım yaptırabilir miyim?', a: 'Evet. İletişim formundan ihtiyacınızı anlatın, size kapsam ve fiyat teklifi hazırlayalım.' },
  ],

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

  legal: { unvan: '', adres: '', vergiDairesi: '', vergiNo: '', mersis: '', eposta: '', telefon: '', kep: '', yetkili: '' },

  portfolio: [],
}
