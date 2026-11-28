import PageShell from '../components/PageShell';
import BottomFooterBar from '../components/BottomFooterBar';
import { useStore } from '../context/StoreContext';
import { getCanonicalUrl, usePageSeo } from '../lib/seo';

function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export default function About() {
  const { settings } = useStore();
  const storeName = settings.store_name || 'MUGIWARA STORE';

  const hasArabic = Boolean(settings.about_title_ar?.trim() || settings.about_text_ar?.trim());
  const title =
    settings.about_title_ar?.trim() ||
    settings.about_title?.trim() ||
    storeName;
  const body =
    settings.about_text_ar?.trim() ||
    settings.about_text?.trim() ||
    `مرحباً بكم في ${storeName}، متجركم الجزائري المتخصص في طباعة الأكواب (Mugs & Magic Mugs)، الإطارات والملصقات (Posters)، الإطارات السداسية (Infinite Puzzel)، والطلبات المخصصة حسب ذوقكم. نوفر شحناً سريعاً لجميع ولايات الجزائر عبر ZR EXPRESS مع خدمة الدفع عند الاستلام.`;

  const isTitleArabic = containsArabic(title);
  const isBodyArabic = containsArabic(body) || hasArabic;

  usePageSeo({
    title: `About Us | ${storeName}`,
    description: body,
    image: settings.about_image || settings.logo_url,
    imageAlt: title,
    type: 'website',
    siteName: storeName,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: `About ${storeName}`,
      url: getCanonicalUrl(),
    },
  });

  return (
    <PageShell>
      <article className="mx-auto max-w-3xl rounded-[24px] bg-white p-4 sm:p-7 border border-white shadow-[0_4px_18px_rgba(0,110,160,0.12)]">
        {settings.about_image && (
          <div className="mb-5 overflow-hidden rounded-[16px]">
            <img
              src={settings.about_image}
              alt={title}
              className="w-full max-h-80 object-cover"
            />
          </div>
        )}

        <h1
          dir={isTitleArabic ? 'rtl' : 'ltr'}
          className={`${
            isTitleArabic ? 'font-arabic text-right' : 'font-latin text-left uppercase'
          } text-2xl sm:text-3xl mb-3`}
          style={{ color: 'var(--color-section-teal)' }}
        >
          {title}
        </h1>

        {settings.about_title_ar?.trim() && settings.about_title?.trim() && (
          <p
            dir="ltr"
            className="font-latin text-sm uppercase mb-3"
            style={{ color: 'var(--color-product-title)' }}
          >
            {settings.about_title}
          </p>
        )}

        <p
          dir={isBodyArabic ? 'rtl' : 'ltr'}
          className={`${
            isBodyArabic ? 'font-arabic text-right' : 'font-latin text-left'
          } text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line`}
        >
          {body}
        </p>

        {settings.about_text_ar?.trim() && settings.about_text?.trim() && (
          <p
            dir="ltr"
            className="mt-4 pt-4 border-t border-slate-100 font-latin text-sm text-slate-700 leading-relaxed whitespace-pre-line text-left"
          >
            {settings.about_text}
          </p>
        )}
      </article>

      <BottomFooterBar />
    </PageShell>
  );
}
