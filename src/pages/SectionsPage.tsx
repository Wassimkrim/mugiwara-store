import PageShell from '../components/PageShell';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import { useStore } from '../context/StoreContext';
import { getCanonicalUrl, resolveAbsoluteUrl, usePageSeo } from '../lib/seo';

export default function SectionsPage() {
  const { settings, sectionsError } = useStore();
  const storeName = settings.store_name || 'MUGIWARA STORE';
  const description =
    'Shop custom printed mugs, magic mugs, anime frames, and infinite puzzle frames in Algeria with fast 58-wilaya delivery.';

  usePageSeo({
    title: `${storeName} | Mugs, Frames & Custom Orders`,
    description,
    image: settings.logo_url,
    imageAlt: storeName,
    type: 'website',
    siteName: storeName,
    structuredData: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'OnlineStore',
          '@id': 'https://www.mugiwarastore.online/#store',
          name: storeName,
          alternateName: 'متجر موغيوارا',
          url: getCanonicalUrl(),
          logo: resolveAbsoluteUrl(settings.logo_url),
          image: resolveAbsoluteUrl(settings.logo_url),
          description,
          sameAs: [settings.instagram || 'https://www.instagram.com/mug.iwara_store/'],
          currenciesAccepted: 'DZD',
          paymentAccepted: 'Cash on Delivery',
          areaServed: {
            '@type': 'Country',
            name: 'Algeria',
          },
          availableLanguage: ['Arabic', 'English', 'French'],
          hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: `${storeName} Catalog`,
            itemListElement: [
              { '@type': 'OfferCatalog', name: 'Printed & Magic Mugs (أكواب مطبوعة وسحرية)' },
              { '@type': 'OfferCatalog', name: 'Anime Frames & Wall Posters (إطارات ولوحات أنمي)' },
              { '@type': 'OfferCatalog', name: 'Infinite Puzzle Hexagonal Wall Frames (بازل سداسي مخصص)' },
              { '@type': 'OfferCatalog', name: 'Custom Photo Gifts (طباعة مخصصة حسب الطلب)' },
            ],
          },
        },
        {
          '@type': 'WebSite',
          '@id': 'https://www.mugiwarastore.online/#website',
          url: getCanonicalUrl(),
          name: storeName,
          inLanguage: ['ar-DZ', 'en', 'fr'],
          publisher: { '@id': 'https://www.mugiwarastore.online/#store' },
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Does MUGIWARA STORE deliver to all wilayas in Algeria?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Yes, we deliver to all 58 Algerian wilayas via ZR EXPRESS (home delivery or stop-desk pickup) within 24 to 72 hours.',
              },
            },
            {
              '@type': 'Question',
              name: 'How can I pay for my order?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Payment is Cash on Delivery (الدفع عند الاستلام) in Algerian Dinar (DZD) after receiving your order.',
              },
            },
            {
              '@type': 'Question',
              name: 'Can I order a mug or frame with my own custom photo or design?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Yes, through the Custom Order page or the Infinite Puzzle builder, you can upload your own images and customize your mug or hexagonal wall frame set.',
              },
            },
          ],
        },
      ],
    },
  });

  return (
    <PageShell centerLogo={true}>
      {sectionsError && (
        <div
          dir="rtl"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/95 border border-red-200 px-4 py-2.5 text-sm text-[#1B5870] shadow-xs"
        >
          <span className="font-arabic">تعذر تحميل الأقسام مؤقتاً، يرجى المحاولة مجدداً.</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-[#00AEEF] px-3.5 py-1 font-arabic text-xs text-white cursor-pointer"
          >
            إعادة التحميل
          </button>
        </div>
      )}
      <div className="mt-2 lg:mt-4 mx-auto w-full lg:max-w-[1080px]">
        <BottomSectionCards homeGrid />
      </div>
      <div className="mx-auto w-full lg:max-w-[1080px]">
        <BottomFooterBar />
      </div>
    </PageShell>
  );
}
