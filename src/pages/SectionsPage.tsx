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
      '@type': 'Store',
      name: storeName,
      description,
      url: getCanonicalUrl(),
      image: resolveAbsoluteUrl(settings.logo_url),
      sameAs: [settings.instagram || 'https://www.instagram.com/mug.iwara_store/'],
      currenciesAccepted: 'DZD',
      areaServed: 'DZ',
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
