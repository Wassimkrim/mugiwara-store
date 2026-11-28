import { useEffect } from 'react';
import type { Category, Product } from '../types/store';

export interface PageSeoConfig {
  title: string;
  description: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'product';
  siteName?: string;
  robots?: string;
  priceAmount?: number;
  priceCurrency?: string;
  structuredData?: Record<string, unknown> | null;
}

export function stripHtmlToText(input: string, maxLength = 158): string {
  const clean = input
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

export function resolveAbsoluteUrl(urlOrPath?: string | null): string {
  if (typeof window === 'undefined') return urlOrPath || '';
  const origin = window.location.origin;
  if (!urlOrPath) return `${origin}/assets/aistudio/LOGO_4_7ac904b3.webp`;
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  const normalized = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`;
  return `${origin}${normalized}`;
}

export function getCanonicalUrl(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.origin}${window.location.pathname}`;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string) {
  const el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertStructuredData(data: Record<string, unknown> | null | undefined) {
  let script = document.getElementById('structured-data') as HTMLScriptElement | null;
  if (!data) {
    if (script) script.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.id = 'structured-data';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function applyPageSeo(config: PageSeoConfig) {
  if (typeof document === 'undefined') return;

  const siteName = config.siteName || 'MUGIWARA STORE';
  const canonicalUrl = getCanonicalUrl();
  const absoluteImage = resolveAbsoluteUrl(config.image);
  const description = stripHtmlToText(config.description, 160);
  const type = config.type || 'website';

  document.title = config.title;

  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', config.robots || 'index, follow');
  upsertCanonical(canonicalUrl);

  upsertMeta('property', 'og:type', type);
  upsertMeta('property', 'og:site_name', siteName);
  upsertMeta('property', 'og:title', config.title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', absoluteImage);
  upsertMeta('property', 'og:image:alt', config.imageAlt || config.title);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', config.title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', absoluteImage);

  if (type === 'product' && typeof config.priceAmount === 'number') {
    upsertMeta('property', 'product:price:amount', String(config.priceAmount));
    upsertMeta('property', 'product:price:currency', config.priceCurrency || 'DZD');
  } else {
    removeMeta('property', 'product:price:amount');
    removeMeta('property', 'product:price:currency');
  }

  upsertStructuredData(config.structuredData);
}

export function buildProductSeo(params: {
  product?: Product | null;
  storeName?: string;
  currencyLabel?: string;
  fallbackImage?: string;
}): PageSeoConfig {
  const storeName = params.storeName || 'MUGIWARA STORE';
  const currencyLabel = params.currencyLabel || 'DA';
  const { product } = params;

  if (!product) {
    return {
      title: `Product Not Found | ${storeName}`,
      description: `Discover custom printed mugs, posters and infinite puzzle frames at ${storeName}.`,
      image: params.fallbackImage,
      imageAlt: storeName,
      type: 'website',
      siteName: storeName,
      structuredData: null,
    };
  }

  const description = stripHtmlToText(
    product.description ||
      `Order ${product.name} for ${product.price} ${currencyLabel} from ${storeName}. Fast ZR EXPRESS delivery across 58 Algerian wilayas with cash on delivery.`,
    160
  );

  return {
    title: `${product.name} | ${storeName}`,
    description,
    image: product.images?.[0] || params.fallbackImage,
    imageAlt: product.name,
    type: 'product',
    siteName: storeName,
    priceAmount: product.price,
    priceCurrency: 'DZD',
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      image: (product.images || []).filter(Boolean).map((img) => resolveAbsoluteUrl(img)),
      description,
      sku: product.id,
      brand: {
        '@type': 'Brand',
        name: storeName,
      },
      offers: {
        '@type': 'Offer',
        url: getCanonicalUrl(),
        priceCurrency: 'DZD',
        price: String(product.price),
        availability: product.in_stock
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      },
    },
  };
}

export function buildCategorySeo(params: {
  category?: Category | null;
  fallbackTitle?: string;
  products?: Product[];
  storeName?: string;
  fallbackImage?: string;
}): PageSeoConfig {
  const storeName = params.storeName || 'MUGIWARA STORE';
  const products = params.products || [];
  const { category } = params;

  const collectionTitle = category
    ? `${category.name}${category.name_ar ? ` (${category.name_ar})` : ''}`
    : params.fallbackTitle || 'Categories';

  const description = `Browse ${products.length} ${collectionTitle} designs at ${storeName}. Fast ZR EXPRESS cash-on-delivery shipping across all 58 Algerian wilayas.`;
  const image =
    category?.image_url || products[0]?.images?.[0] || params.fallbackImage;

  return {
    title: `${collectionTitle} | ${storeName}`,
    description,
    image,
    imageAlt: `${collectionTitle} - ${storeName}`,
    type: 'website',
    siteName: storeName,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: collectionTitle,
      description,
      url: getCanonicalUrl(),
      numberOfItems: products.length,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: products.slice(0, 10).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: resolveAbsoluteUrl(`/product/${item.id}`),
          name: item.name,
        })),
      },
    },
  };
}

export function usePageSeo(config: PageSeoConfig) {
  const serialized = JSON.stringify(config);
  useEffect(() => {
    applyPageSeo(JSON.parse(serialized) as PageSeoConfig);
  }, [serialized]);
}

export function useProductSeo(params: Parameters<typeof buildProductSeo>[0]) {
  usePageSeo(buildProductSeo(params));
}

export function useCategorySeo(params: Parameters<typeof buildCategorySeo>[0]) {
  usePageSeo(buildCategorySeo(params));
}
