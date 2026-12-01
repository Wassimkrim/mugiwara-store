import { useEffect } from 'react';
import PageShell from '../components/PageShell';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import { useStore } from '../context/StoreContext';
import { prefetchRoute, scheduleIdleTask } from '../lib/prefetch';
import { getCanonicalUrl, resolveAbsoluteUrl, usePageSeo } from '../lib/seo';

export default function SectionsPage() {
  const { settings, sections, sectionsError } = useStore();
  const storeName = settings.store_name || 'MUGIWARA STORE';
  const description =
    'Shop custom printed mugs, magic mugs, anime posters, and infinite puzzle frames in Algeria with fast 58-wilaya delivery.';

  useEffect(() => {
    return scheduleIdleTask(() => {
      sections.slice(0, 4).forEach((sec) => {
        const target =
          sec.slug === 'mugs' && (!sec.link || sec.link === '/') ? '/mugs' : sec.link || '/';
        if (target && target !== '/') {
          prefetchRoute(target);
        }
      });
    }, 900);
  }, [sections]);

  usePageSeo({
    title: `${storeName} | Mugs, Posters & Custom Orders`,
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
          dir="ltr"
          className="mt-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-latin"
        >
          Supabase sections error ({sectionsError})
        </div>
      )}
      <div className="mt-2 lg:mt-4 mx-auto w-full lg:max-w-[1080px]">
        <BottomSectionCards includeMugs={true} />
      </div>
      <div className="mx-auto w-full lg:max-w-[1080px]">
        <BottomFooterBar />
      </div>
    </PageShell>
  );
}
