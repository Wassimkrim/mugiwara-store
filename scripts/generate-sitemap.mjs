import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outPath = path.resolve(rootDir, 'public', 'sitemap.xml');

const CANONICAL_ORIGIN = 'https://www.mugiwarastore.online';
const SUPABASE_URL = (
  process.env.VITE_SUPABASE_URL || 'https://jhfoebxozcmhkoogzqcv.supabase.co'
).replace(/\/+$/, '');
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpoZm9lYnhvemNtaGtvb2d6cWN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MTg5MTQsImV4cCI6MjExMTM5NDkxNH0.RtCRBCvA3taazwcgVDA0fevB34FeCTml6jyXS5SQ7I4';

// Canonical, non-duplicate, publicly indexable routes in src/App.tsx
// Excluded: /admin/*, /sections (alias of /), /section/mugs (alias of /mugs),
// /section/frame (alias of /section/poster), /section/puzzle (redirects to /puzzle)
const STATIC_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/mugs', changefreq: 'daily', priority: '0.9' },
  { path: '/section/poster', changefreq: 'daily', priority: '0.9' },
  { path: '/puzzle', changefreq: 'weekly', priority: '0.9' },
  { path: '/custom-order', changefreq: 'monthly', priority: '0.8' },
  { path: '/about', changefreq: 'monthly', priority: '0.5' },
  { path: '/contact', changefreq: 'monthly', priority: '0.5' },
];

const EXCLUDED_PREFIXES = ['/admin', '/cart', '/checkout', '/login'];
const PAGE_SIZE = 1000;

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDate(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const ts = Date.parse(raw);
  if (Number.isNaN(ts)) return null;
  return new Date(ts).toISOString().split('T')[0];
}

function hasValidImage(product) {
  return (
    Array.isArray(product?.images) &&
    product.images.some((u) => typeof u === 'string' && u.trim().length > 0)
  );
}

async function fetchAllRows(table, select) {
  const rows = [];
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    Accept: 'application/json',
  };

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = `${SUPABASE_URL}/rest/v1/${table}?select=${encodeURIComponent(
      select
    )}&limit=${PAGE_SIZE}&offset=${offset}`;
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      throw new Error(`Supabase REST ${table} returned HTTP ${res.status}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch)) {
      throw new Error(`Supabase REST ${table} returned unexpected payload`);
    }
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }

  return rows;
}

function isExcludedPath(p) {
  return EXCLUDED_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
}

export function buildSitemapXml({ products, categories, sections, hideWithoutImage }) {
  const seen = new Set();
  const entries = [];

  const pushEntry = ({ pathname, lastmod = null, changefreq, priority }) => {
    if (!pathname || !pathname.startsWith('/') || isExcludedPath(pathname)) return;
    if (pathname.includes('?') || pathname.includes('#')) return;
    const loc = `${CANONICAL_ORIGIN}${pathname}`;
    if (seen.has(loc)) return;
    seen.add(loc);
    entries.push({ loc, lastmod, changefreq, priority });
  };

  // 1. Core static canonical pages
  for (const route of STATIC_ROUTES) {
    pushEntry({
      pathname: route.path,
      changefreq: route.changefreq,
      priority: route.priority,
    });
  }

  // 2. Any extra active section links returned by the DB (deduplicated)
  for (const sec of sections) {
    if (!sec || sec.active === false || typeof sec.link !== 'string') continue;
    const clean = sec.link.trim();
    if (clean.startsWith('/') && !clean.startsWith('//')) {
      pushEntry({
        pathname: clean,
        lastmod: toIsoDate(sec.updated_at || sec.created_at),
        changefreq: 'daily',
        priority: '0.9',
      });
    }
  }

  // 3. Active visible products (sorted deterministically by created_at desc, then id)
  const visibleProducts = products
    .filter((p) => p && typeof p.id === 'string' && p.id.trim() && p.active !== false)
    .filter((p) => (!hideWithoutImage ? true : hasValidImage(p)));

  const productCountByCategory = new Map();
  for (const p of visibleProducts) {
    if (typeof p.category_id === 'string' && p.category_id) {
      productCountByCategory.set(
        p.category_id,
        (productCountByCategory.get(p.category_id) || 0) + 1
      );
    }
  }

  // 4. Active categories that have at least 1 visible product (prevents empty thin pages)
  const activeCategories = categories
    .filter((c) => c && c.active !== false && typeof c.slug === 'string' && c.slug.trim())
    .filter((c) => (productCountByCategory.get(c.id) || 0) > 0)
    .sort((a, b) => a.slug.localeCompare(b.slug));

  for (const cat of activeCategories) {
    pushEntry({
      pathname: `/category/${encodeURIComponent(cat.slug.trim())}`,
      lastmod: toIsoDate(cat.updated_at || cat.created_at),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  const sortedProducts = [...visibleProducts].sort((a, b) => {
    const tA = Date.parse(a.created_at || '') || 0;
    const tB = Date.parse(b.created_at || '') || 0;
    if (tB !== tA) return tB - tA;
    return a.id.localeCompare(b.id);
  });

  for (const prod of sortedProducts) {
    pushEntry({
      pathname: `/product/${encodeURIComponent(prod.id.trim())}`,
      lastmod: toIsoDate(prod.updated_at || prod.created_at),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const e of entries) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(e.loc)}</loc>`);
    if (e.lastmod) {
      lines.push(`    <lastmod>${escapeXml(e.lastmod)}</lastmod>`);
    }
    if (e.changefreq) {
      lines.push(`    <changefreq>${escapeXml(e.changefreq)}</changefreq>`);
    }
    if (e.priority) {
      lines.push(`    <priority>${escapeXml(e.priority)}</priority>`);
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return {
    xml: `${lines.join('\n')}\n`,
    stats: {
      total: entries.length,
      staticPages: STATIC_ROUTES.length,
      categories: activeCategories.length,
      products: sortedProducts.length,
    },
  };
}

async function main() {
  try {
    const [products, categories, sections, settings] = await Promise.all([
      fetchAllRows('products', 'id,category_id,section,active,images,created_at'),
      fetchAllRows('categories', 'id,slug,section,active'),
      fetchAllRows('sections', 'link,active'),
      fetchAllRows('settings', 'key,value'),
    ]);

    const hideSetting = settings.find((s) => s && s.key === 'hide_products_without_image');
    const hideWithoutImage = hideSetting?.value !== false;

    const { xml, stats } = buildSitemapXml({
      products,
      categories,
      sections,
      hideWithoutImage,
    });

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, xml, 'utf-8');
    console.log(
      `[sitemap] Generated public/sitemap.xml (${stats.total} URLs: ${stats.staticPages} static, ${stats.categories} categories, ${stats.products} products)`
    );
  } catch (err) {
    if (fs.existsSync(outPath)) {
      console.warn(
        `[sitemap] Live fetch failed (${err instanceof Error ? err.message : String(err)}); keeping existing public/sitemap.xml.`
      );
      return;
    }
    throw err;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[sitemap] Failed to generate sitemap:', err);
    process.exit(1);
  });
}
