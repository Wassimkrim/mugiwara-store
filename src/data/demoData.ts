import type {
  Category,
  HeroSlide,
  Product,
  ProductType,
  PuzzleConfig,
  SectionItem,
  StoreSettings,
  SubFilter,
} from '../types/store';

export const DEFAULT_PUZZLE_CONFIG: PuzzleConfig = {
  slots: 53,
  rows: [11, 10, 11, 10, 11],
  price: 700,
  tiers: [
    { min: 6, percent: 10 },
    { min: 12, percent: 15 },
    { min: 20, percent: 25 },
  ],
  custom_extra: 150,
};

export const DEFAULT_COLOR_PALETTE = [
  { name: 'WHITE', name_ar: 'أبيض', hex: '#FFFFFF' },
  { name: 'BLACK', name_ar: 'أسود', hex: '#111111' },
  { name: 'RED', name_ar: 'أحمر', hex: '#E03A3E' },
  { name: 'BLUE', name_ar: 'أزرق', hex: '#00AEEF' },
  { name: 'YELLOW', name_ar: 'أصفر', hex: '#FACC15' },
  { name: 'GREEN', name_ar: 'أخضر', hex: '#2DBE3C' },
];

export const DEFAULT_FONTS_CONFIG = {
  latin: {
    family: 'Barlow',
    weight: 800,
    source: 'google' as const,
    url: '',
  },
  arabic: {
    family: 'Abdo Logo',
    weight: 400,
    source: 'file' as const,
    url: '',
    scale: 1.22,
    letter_spacing: 0,
  },
  latin_name: 'Barlow',
  latin_url: '',
  arabic_name: 'Abdo Logo',
  arabic_url: '',
};

export const DEFAULT_STORE_COLORS = {
  blue_primary: '#00AEEF',
  bg_pale: '#C8EAF9',
  red_accent: '#E03A3E',
  green_accent: '#2DBE3C',
  gray_btn: '#8A8A8A',
  product_title: '#00A3E0',
  section_teal: '#1B5870',
  header_pill_color: '#006EA0',
  header_pill_opacity: 0.2,
};

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  store_name: 'MUGIWARA STORE',
  logo_url: '/assets/aistudio/LOGO_4_7ac904b3.webp',
  favicon_url: '/assets/aistudio/LOGO_4_7ac904b3.webp',
  bg1_url: '/assets/aistudio/BACKGROUND_9x16_part_1_93d9a2b9.jpg',
  bg2_url: '/assets/aistudio/BACKGROUND_9x16_part_1_93d9a2b9.jpg',
  colors: { ...DEFAULT_STORE_COLORS },
  color_palette: DEFAULT_COLOR_PALETTE,
  fonts: DEFAULT_FONTS_CONFIG,
  phone: '0771288461',
  whatsapp: '0771288461',
  facebook: 'https://facebook.com',
  instagram: 'https://www.instagram.com/mug.iwara_store/',
  tiktok: 'https://tiktok.com',
  address: 'Alger — توصيل لجميع الولايات 58',
  working_hours: 'السبت - الخميس: 09:00 - 19:00',
  about_title: 'MUGIWARA STORE',
  about_title_ar: 'من نحن',
  about_text: '',
  about_text_ar: '',
  about_image: '',
  footer_text: '© 2026 MUGIWARA STORE. All rights reserved.',
  currency_label: 'DA',
  maintenance_mode: false,
  maintenance_message: 'المتجر في وضع الصيانة حالياً، سنعود قريباً!',
  hero_interval_seconds: 5,
  hero_config: {
    mugs: { interval: 5, button_text: 'للطلبات الخاصة', button_link: '/custom-order' },
    poster: { interval: 5, button_text: 'للطلبات الخاصة', button_link: '/custom-order' },
    puzzle: { interval: 5, button_text: 'للطلبات الخاصة', button_link: '/custom-order' },
  },
  promo_strip: {
    text: 'توصيل سريع عبر ZR EXPRESS لجميع الولايات 58 — الدفع عند الاستلام',
    link: '/',
    enabled: true,
    messages: [
      {
        id: 'promo-1',
        text: 'توصيل سريع عبر ZR EXPRESS لجميع الولايات 58 — الدفع عند الاستلام',
        text_en: 'Fast delivery via ZR EXPRESS across 58 wilayas — Cash on delivery',
        link: '/',
        section: 'mugs',
        active: true,
      },
    ],
  },
  green_button: {
    text: 'للطلبات الخاصة',
    link: '/custom-order',
  },
  free_delivery_threshold: {
    amount: 5000,
  },
  trending_config: {
    mode: 'mixed',
    days: 30,
    limit: 15,
  },
  puzzle_config: DEFAULT_PUZZLE_CONFIG,
  frame_sizes: ['20x30 cm', '30x40 cm', '40x60 cm', '50x70 cm'],
  font_scale: 1,
  hide_products_without_image: true,
  telegram_notifications_enabled: true,
  whatsapp_order: {
    enabled: true,
    auto_open: true,
    title: 'طلب جديد',
  },
  interface_texts: {
    categories_title: 'Categories',
    products_title: 'Products',
    trending_title: 'TRENDING',
    may_you_like_title: 'MAY YOU LIKE',
    order_now_btn: 'اطلب من هنا',
    add_to_cart_btn: 'اضف الى السلة',
    load_more_btn: 'عرض المزيد',
    trending_mode: 'auto',
    may_you_like_mode: 'category',
  },
};

export const DEMO_CATEGORIES: Category[] = [
  { id: 'cat-anime', slug: 'anime', name: 'ANIME', name_ar: 'أنمي', image_url: '', section: 'mugs', sort_order: 1, active: true },
  { id: 'cat-gift', slug: 'gift', name: 'GIFT', name_ar: 'هدايا', image_url: '', section: 'mugs', sort_order: 2, active: true },
  { id: 'cat-serie', slug: 'serie', name: 'SERIE', name_ar: 'مسلسلات', image_url: '', section: 'mugs', sort_order: 3, active: true },
  { id: 'cat-clubs', slug: 'clubs', name: 'CLUBS', name_ar: 'أندية', image_url: '', section: 'mugs', sort_order: 4, active: true },
  { id: 'cat-games', slug: 'games', name: 'GAMES', name_ar: 'ألعاب', image_url: '', section: 'mugs', sort_order: 5, active: true },
  { id: 'cat-comics', slug: 'comics', name: 'COMICS', name_ar: 'كوميكس', image_url: '', section: 'mugs', sort_order: 6, active: true },
  { id: 'cat-poster-anime', slug: 'poster-anime', name: 'ANIME', name_ar: 'أنمي', image_url: '', section: 'poster', sort_order: 1, active: true },
  { id: 'cat-poster-serie', slug: 'poster-serie', name: 'SERIE', name_ar: 'مسلسلات', image_url: '', section: 'poster', sort_order: 2, active: true },
  { id: 'cat-poster-comics', slug: 'poster-comics', name: 'COMICS', name_ar: 'كوميكس', image_url: '', section: 'poster', sort_order: 3, active: true },
  { id: 'cat-puzzle-anime', slug: 'puzzle-anime', name: 'ANIME', name_ar: 'أنمي', image_url: '', section: 'puzzle', sort_order: 1, active: true },
  { id: 'cat-puzzle-games', slug: 'puzzle-games', name: 'GAMES', name_ar: 'ألعاب', image_url: '', section: 'puzzle', sort_order: 2, active: true },
];

export const DEMO_SUB_FILTERS: SubFilter[] = [
  { id: 'sf-one-piece', category_id: 'cat-anime', name: 'ONE PIECE', sort_order: 1 },
  { id: 'sf-naruto', category_id: 'cat-anime', name: 'NARUTO', sort_order: 2 },
  { id: 'sf-dragon-ball', category_id: 'cat-anime', name: 'DRAGON BALL', sort_order: 3 },
  { id: 'sf-aot', category_id: 'cat-anime', name: 'ATTACK ON TITAN', sort_order: 4 },
  { id: 'sf-demon-slayer', category_id: 'cat-anime', name: 'DEMON SLAYER', sort_order: 5 },
  { id: 'sf-jjk', category_id: 'cat-anime', name: 'JUJUTSU KAISEN', sort_order: 6 },
  { id: 'sf-hxh', category_id: 'cat-anime', name: 'HUNTER X HUNTER', sort_order: 7 },
  { id: 'sf-gift-couple', category_id: 'cat-gift', name: 'COUPLES', sort_order: 1 },
  { id: 'sf-gift-bday', category_id: 'cat-gift', name: 'BIRTHDAY', sort_order: 2 },
  { id: 'sf-gift-grad', category_id: 'cat-gift', name: 'GRADUATION', sort_order: 3 },
  { id: 'sf-serie-bb', category_id: 'cat-serie', name: 'BREAKING BAD', sort_order: 1 },
  { id: 'sf-serie-got', category_id: 'cat-serie', name: 'GAME OF THRONES', sort_order: 2 },
  { id: 'sf-serie-peaky', category_id: 'cat-serie', name: 'PEAKY BLINDERS', sort_order: 3 },
  { id: 'sf-club-rma', category_id: 'cat-clubs', name: 'REAL MADRID', sort_order: 1 },
  { id: 'sf-club-fcb', category_id: 'cat-clubs', name: 'FC BARCELONA', sort_order: 2 },
  { id: 'sf-club-mca', category_id: 'cat-clubs', name: 'MC ALGER', sort_order: 3 },
  { id: 'sf-game-valorant', category_id: 'cat-games', name: 'VALORANT', sort_order: 1 },
  { id: 'sf-game-gta', category_id: 'cat-games', name: 'GTA', sort_order: 2 },
  { id: 'sf-game-elden', category_id: 'cat-games', name: 'ELDEN RING', sort_order: 3 },
  { id: 'sf-comic-batman', category_id: 'cat-comics', name: 'BATMAN', sort_order: 1 },
  { id: 'sf-comic-spider', category_id: 'cat-comics', name: 'SPIDER-MAN', sort_order: 2 },
  { id: 'sf-poster-one-piece', category_id: 'cat-poster-anime', name: 'ONE PIECE', sort_order: 1 },
  { id: 'sf-poster-naruto', category_id: 'cat-poster-anime', name: 'NARUTO', sort_order: 2 },
  { id: 'sf-poster-peaky', category_id: 'cat-poster-serie', name: 'PEAKY BLINDERS', sort_order: 1 },
  { id: 'sf-poster-spider', category_id: 'cat-poster-comics', name: 'SPIDER-MAN', sort_order: 1 },
  { id: 'sf-puzzle-one-piece', category_id: 'cat-puzzle-anime', name: 'ONE PIECE', sort_order: 1 },
  { id: 'sf-puzzle-naruto', category_id: 'cat-puzzle-anime', name: 'NARUTO', sort_order: 2 },
  { id: 'sf-puzzle-dragon-ball', category_id: 'cat-puzzle-anime', name: 'DRAGON BALL', sort_order: 3 },
  { id: 'sf-puzzle-elden', category_id: 'cat-puzzle-games', name: 'ELDEN RING', sort_order: 1 },
];

export const DEMO_PRODUCT_TYPES: ProductType[] = [
  { id: 'pt-mug', name: 'MUG', name_ar: 'كوب عادي', image_url: '', section: 'mugs', sort_order: 1, active: true },
  { id: 'pt-magic', name: 'MUG MAGIC', name_ar: 'كوب سحري', image_url: '', section: 'mugs', sort_order: 2, active: true },
  { id: 'pt-magic-2', name: 'MUG MAGIC 2 PHASES', name_ar: 'كوب سحري ثنائي', image_url: '', section: 'mugs', sort_order: 3, active: true },
  { id: 'pt-frame-1', name: '1 FRAME', name_ar: 'إطار واحد', image_url: '', section: 'poster', sort_order: 4, active: true },
  { id: 'pt-frame-3', name: '3 FRAME', name_ar: '3 إطارات', image_url: '', section: 'poster', sort_order: 5, active: true },
  { id: 'pt-frame-4', name: '4 FRAME', name_ar: '4 إطارات', image_url: '', section: 'poster', sort_order: 6, active: true },
];

export const DEMO_SECTIONS: SectionItem[] = [
  { id: 'sec-mugs', slug: 'mugs', title_en: 'MUGS', title_ar: 'أكواب', image_url: '', link: '/mugs', sort_order: 1, active: true },
  { id: 'sec-poster', slug: 'poster', title_en: 'POSTER', title_ar: 'إطار', image_url: '', link: '/section/poster', sort_order: 2, active: true },
  { id: 'sec-puzzle', slug: 'puzzle', title_en: 'INFINITE PUZZEL', title_ar: 'إطارات سداسية', image_url: '', link: '/puzzle', sort_order: 3, active: true },
  { id: 'sec-custom', slug: 'custom-order', title_en: 'CUSTOM ORDER', title_ar: 'طلب مخصص', image_url: '', link: '/custom-order', sort_order: 4, active: true },
];

export const DEMO_HERO_SLIDES: HeroSlide[] = [
  { id: 'slide-1', image_url: '', link: '/mugs', section: 'mugs', sort_order: 1, active: true },
  { id: 'slide-2', image_url: '', link: '/section/poster', section: 'poster', sort_order: 2, active: true },
  { id: 'slide-3', image_url: '', link: '/puzzle', section: 'puzzle', sort_order: 3, active: true },
];

const DEMO_PRODUCT_SPECS: Array<{
  id: string;
  name: string;
  price: number;
  old_price: number | null;
  category_id: string;
  sub_filter_id: string | null;
  product_type_id: string | null;
  section: 'mugs' | 'poster' | 'puzzle';
  is_trending: boolean;
  is_featured: boolean;
  description: string;
}> = [
  { id: 'prod-1', name: 'MUG ONE PIECE 001', price: 1200, old_price: 1400, category_id: 'cat-anime', sub_filter_id: 'sf-one-piece', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: true, description: 'كوب سيراميك عالي الجودة 330 مل مطبوع بتقنية السابليميشن المقاومة للغسل والحرارة مع تصميم لوفي ون بيس.' },
  { id: 'prod-2', name: 'MUG GEAR 5 LUFFY', price: 1200, old_price: 1400, category_id: 'cat-anime', sub_filter_id: 'sf-one-piece', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: true, description: 'كوب سيراميك فاخر 330 مل بطباعة عالية الدقة، آمن لغسالة الصحون والميكروويف.' },
  { id: 'prod-3', name: 'MUG ZORO RORONOA', price: 1200, old_price: 1350, category_id: 'cat-anime', sub_filter_id: 'sf-one-piece', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب زورو المطبوع بدقة ألوان مشبعة ومقاوم للخدش.' },
  { id: 'prod-4', name: 'MUG MAGIC AKATSUKI', price: 1600, old_price: 1850, category_id: 'cat-anime', sub_filter_id: 'sf-naruto', product_type_id: 'pt-magic', section: 'mugs', is_trending: true, is_featured: true, description: 'كوب سحري أسود يكشف التصميم السري لأكاتسوكي فور سكب المشروب الساخن.' },
  { id: 'prod-5', name: 'MUG NARUTO SAGE', price: 1200, old_price: 1400, category_id: 'cat-anime', sub_filter_id: 'sf-naruto', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب ناروتو طور الناسك بطباعة دائمة لا تتلاشى.' },
  { id: 'prod-6', name: 'MUG MAGIC GOKU UI', price: 1800, old_price: 2100, category_id: 'cat-anime', sub_filter_id: 'sf-dragon-ball', product_type_id: 'pt-magic-2', section: 'mugs', is_trending: true, is_featured: true, description: 'كوب سحري ثنائي المراحل يتغير بين الشكل العادي وتحول الغريزة الفائقة عند الحرارة.' },
  { id: 'prod-7', name: 'MUG SHANKS RED', price: 1200, old_price: null, category_id: 'cat-anime', sub_filter_id: 'sf-one-piece', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب شانكس ذو الشعر الأحمر بجودة سيراميك ممتازة.' },
  { id: 'prod-8', name: 'MUG ITACHI UCHIHA', price: 1500, old_price: 1700, category_id: 'cat-anime', sub_filter_id: 'sf-naruto', product_type_id: 'pt-magic', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب سحري لإيتاشي أوتشيها بتفاصيل الشارينغان.' },
  { id: 'prod-9', name: 'MUG LEVI ACKERMAN', price: 1200, old_price: 1400, category_id: 'cat-anime', sub_filter_id: 'sf-aot', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: true, description: 'كوب ليفاي أكرمان من هجوم العمالقة، سعة 330 مل.' },
  { id: 'prod-10', name: 'MUG TANJIRO WATER', price: 1200, old_price: null, category_id: 'cat-anime', sub_filter_id: 'sf-demon-slayer', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب تانجيرو كامادو بألوان زاهية وتغليف محكم للشحن.' },
  { id: 'prod-11', name: 'MUG GOJO INFINITY', price: 1650, old_price: 1900, category_id: 'cat-anime', sub_filter_id: 'sf-jjk', product_type_id: 'pt-magic', section: 'mugs', is_trending: true, is_featured: true, description: 'كوب سحري لغوجو ساتورو يتفاعل مع الحرارة.' },
  { id: 'prod-12', name: 'MUG KILLUA GODSPEED', price: 1200, old_price: 1400, category_id: 'cat-anime', sub_filter_id: 'sf-hxh', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب كيلوا زولديك بجودة طباعة عالية.' },
  { id: 'prod-13', name: 'MUG VEGETA PRINCE', price: 1200, old_price: 1350, category_id: 'cat-anime', sub_filter_id: 'sf-dragon-ball', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب أمير السايان فيجيتا 330 مل.' },
  { id: 'prod-14', name: 'MUG SUKUNA DOMAIN', price: 1850, old_price: 2100, category_id: 'cat-anime', sub_filter_id: 'sf-jjk', product_type_id: 'pt-magic-2', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب سحري ثنائي المراحل بتصميم سوكونا.' },
  { id: 'prod-15', name: 'MUG ACE FIRE FIST', price: 1200, old_price: 1400, category_id: 'cat-anime', sub_filter_id: 'sf-one-piece', product_type_id: 'pt-mug', section: 'mugs', is_trending: true, is_featured: false, description: 'كوب بورتغاس دي إيس 330 مل.' },
  { id: 'prod-16', name: 'MUG COUPLE LOVE', price: 1300, old_price: 1500, category_id: 'cat-gift', sub_filter_id: 'sf-gift-couple', product_type_id: 'pt-mug', section: 'mugs', is_trending: false, is_featured: false, description: 'كوب هدية أنيق مناسب للأزواج والمناسبات.' },
  { id: 'prod-17', name: 'MUG HEISENBERG', price: 1250, old_price: null, category_id: 'cat-serie', sub_filter_id: 'sf-serie-bb', product_type_id: 'pt-mug', section: 'mugs', is_trending: false, is_featured: false, description: 'كوب بريكنغ باد كلاسيكي لعشاق المسلسلات.' },
  { id: 'prod-18', name: 'MUG REAL MADRID 15', price: 1200, old_price: 1400, category_id: 'cat-clubs', sub_filter_id: 'sf-club-rma', product_type_id: 'pt-mug', section: 'mugs', is_trending: false, is_featured: false, description: 'كوب نادي ريال مدريد بطباعة عالية الجودة.' },
  { id: 'prod-19', name: 'MUG FC BARCELONA', price: 1200, old_price: 1400, category_id: 'cat-clubs', sub_filter_id: 'sf-club-fcb', product_type_id: 'pt-mug', section: 'mugs', is_trending: false, is_featured: false, description: 'كوب نادي برشلونة 330 مل.' },
  { id: 'prod-20', name: 'MUG VALORANT JETT', price: 1300, old_price: null, category_id: 'cat-games', sub_filter_id: 'sf-game-valorant', product_type_id: 'pt-mug', section: 'mugs', is_trending: false, is_featured: false, description: 'كوب جيت من لعبة فالورانت.' },
  { id: 'prod-21', name: 'MUG BATMAN GOTHAM', price: 1550, old_price: 1800, category_id: 'cat-comics', sub_filter_id: 'sf-comic-batman', product_type_id: 'pt-magic', section: 'mugs', is_trending: false, is_featured: false, description: 'كوب سحري لباتمان بشعار غوثام المضيء عند الحرارة.' },
  { id: 'prod-22', name: 'POSTER WANTED LUFFY', price: 1800, old_price: 2200, category_id: 'cat-poster-anime', sub_filter_id: 'sf-poster-one-piece', product_type_id: null, section: 'poster', is_trending: true, is_featured: true, description: 'بوستر مؤطر فاخر مقاس 30x40 سم بزجاج حماية وطباعة فائقة الدقة.' },
  { id: 'prod-23', name: 'POSTER ZORO WANO', price: 1900, old_price: 2300, category_id: 'cat-poster-anime', sub_filter_id: 'sf-poster-one-piece', product_type_id: null, section: 'poster', is_trending: true, is_featured: false, description: 'إطار خشبي أنيق لتصميم زورو في آرك وانو 30x40 سم.' },
  { id: 'prod-24', name: 'POSTER AKATSUKI CLOUDS', price: 1800, old_price: null, category_id: 'cat-poster-anime', sub_filter_id: 'sf-poster-naruto', product_type_id: null, section: 'poster', is_trending: false, is_featured: false, description: 'إطار جداري فني بتصميم الأكاتسوكي.' },
  { id: 'prod-25', name: 'POSTER SHELBY CO', price: 2000, old_price: 2400, category_id: 'cat-poster-serie', sub_filter_id: 'sf-poster-peaky', product_type_id: null, section: 'poster', is_trending: false, is_featured: false, description: 'لوحة جدارية مؤطرة لمسلسل بيكي بلايندرز.' },
  { id: 'prod-26', name: 'POSTER SPIDER VERSE', price: 1850, old_price: 2100, category_id: 'cat-poster-comics', sub_filter_id: 'sf-poster-spider', product_type_id: null, section: 'poster', is_trending: false, is_featured: false, description: 'بوستر سبايدرمان مؤطر 30x40 سم.' },
  { id: 'prod-27', name: 'PUZZLE HEX ONE PIECE', price: 2400, old_price: 2800, category_id: 'cat-puzzle-anime', sub_filter_id: 'sf-puzzle-one-piece', product_type_id: null, section: 'puzzle', is_trending: true, is_featured: true, description: 'إطارات سداسية (Infinite Puzzel) قابلة للتوسيع والتثبيت المغناطيسي/اللاصق بدون حفر.' },
  { id: 'prod-28', name: 'PUZZLE HEX NARUTO', price: 2400, old_price: 2800, category_id: 'cat-puzzle-anime', sub_filter_id: 'sf-puzzle-naruto', product_type_id: null, section: 'puzzle', is_trending: true, is_featured: false, description: 'طقم إطارات سداسية بتصميم ناروتو 3 قطع عالية الدقة.' },
  { id: 'prod-29', name: 'PUZZLE HEX ELDEN RING', price: 2600, old_price: null, category_id: 'cat-puzzle-games', sub_filter_id: 'sf-puzzle-elden', product_type_id: null, section: 'puzzle', is_trending: false, is_featured: false, description: 'إطارات سداسية فاخرة لعشاق ألعاب الفيديو.' },
  { id: 'prod-30', name: 'PUZZLE HEX DRAGON BALL', price: 2400, old_price: 2700, category_id: 'cat-puzzle-anime', sub_filter_id: 'sf-puzzle-dragon-ball', product_type_id: null, section: 'puzzle', is_trending: false, is_featured: false, description: 'إطارات سداسية بتصميم دراغون بول زد.' },
];

export const DEMO_PRODUCTS: Product[] = DEMO_PRODUCT_SPECS.map((item, idx) => ({
  ...item,
  images: [],
  in_stock: true,
  active: true,
  sort_order: idx + 1,
  created_at: new Date(Date.now() - idx * 3600_000).toISOString(),
}));
