import 'dotenv/config';
import express, { type Request } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import compression from 'compression';
import { createClient } from '@supabase/supabase-js';
import {
  checkNotifyRateLimit,
  formatOrderTelegramHtml,
  getClientIp,
  getTelegramConfig,
  isDuplicateOrderNotification,
  sendTelegramMessage,
  validateOrderPayload,
} from './server/telegram.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://jhfoebxozcmhkoogzqcv.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpoZm9lYnhvemNtaGtvb2d6cWN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MTg5MTQsImV4cCI6MjExMTM5NDkxNH0.RtCRBCvA3taazwcgVDA0fevB34FeCTml6jyXS5SQ7I4';
const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyAdminBearer(
  req: Request
): Promise<{ ok: true; userId: string } | { ok: false; status: number; message: string }> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token) {
    return { ok: false, status: 401, message: 'غير مصرح: يرجى تسجيل الدخول كمدير' };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData?.user) {
    return { ok: false, status: 401, message: 'انتهت جلسة المدير، أعد تسجيل الدخول' };
  }

  const scopedClient = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: adminRow, error: adminErr } = await scopedClient
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    return { ok: false, status: 403, message: 'ليس لديك صلاحية المدير' };
  }

  return { ok: true, userId: userData.user.id };
}

async function isTelegramNotificationsEnabled(): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', 'telegram_notifications_enabled')
      .maybeSingle();
    if (error || !data) return true;
    return data.value !== false;
  } catch {
    return true;
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    compression({
      threshold: 512,
      filter: (req, res) => {
        if (req.headers['x-no-compression']) return false;
        const ct = String(res.getHeader('Content-Type') || '').toLowerCase();
        if (ct.includes('font') || ct.includes('ttf') || ct.includes('sfnt')) {
          return true;
        }
        return compression.filter(req, res);
      },
    })
  );

  app.use(['/fonts', '/assets'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    next();
  });

  app.use('/api', express.json({ limit: '64kb' }));

  app.get('/api/telegram/status', async (req, res) => {
    const auth = await verifyAdminBearer(req);
    if (!auth.ok) {
      res.status(auth.status).json({ ok: false, message: auth.message });
      return;
    }
    const cfg = getTelegramConfig();
    res.json({
      ok: true,
      configured: cfg.configured,
      hasToken: cfg.hasToken,
      hasChatId: cfg.hasChatId,
    });
  });

  app.post('/api/telegram/test', async (req, res) => {
    const auth = await verifyAdminBearer(req);
    if (!auth.ok) {
      res.status(auth.status).json({ ok: false, message: auth.message });
      return;
    }
    const result = await sendTelegramMessage(
      '✅ <b>رسالة تجريبية من لوحة تحكم المتجر</b>\nتم ربط إشعارات الطلبات الجديدة عبر تلجرام بنجاح!'
    );
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/orders/notify-telegram', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkNotifyRateLimit(ip)) {
      res.status(429).json({ ok: false, message: 'تم تجاوز الحد المسموح للإشعارات مؤقتاً' });
      return;
    }

    const parsed = validateOrderPayload(req.body);
    if (!parsed.valid) {
      res.status(400).json({ ok: false, message: parsed.error });
      return;
    }

    const cfg = getTelegramConfig();
    if (!cfg.configured) {
      res.json({ ok: false, skipped: true, reason: 'not_configured' });
      return;
    }

    const enabled = await isTelegramNotificationsEnabled();
    if (!enabled) {
      res.json({ ok: false, skipped: true, reason: 'disabled' });
      return;
    }

    if (isDuplicateOrderNotification(parsed.data.order_number)) {
      res.json({ ok: true, deduplicated: true });
      return;
    }

    const messageHtml = formatOrderTelegramHtml(parsed.data);
    const sendRes = await sendTelegramMessage(messageHtml);
    if (!sendRes.ok) {
      console.error('[Telegram Notify Error]', sendRes.error);
      res.status(502).json({ ok: false, message: sendRes.error });
      return;
    }

    res.json({ ok: true });
  });

  // Dynamic Sitemap Endpoint (cached in memory per origin for 5 minutes)
  const sitemapCache = new Map<string, { xml: string; expiresAt: number }>();
  const SITEMAP_TTL_MS = 5 * 60 * 1000;

  const escapeXml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  // Explicit AI agent & crawler discovery files (never fall back to SPA HTML)
  const serveDiscoveryFile = (relPath: string, contentType: string) => {
    const publicPath = path.resolve(__dirname, 'public', relPath);
    const distPath = path.resolve(__dirname, 'dist', relPath);
    return (_req: Request, res: express.Response) => {
      const target = isProd ? distPath : publicPath;
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(target, (err) => {
        if (err && !res.headersSent) {
          res.status(404).type('text/plain').send('Not found');
        }
      });
    };
  };
  app.get('/llms.txt', serveDiscoveryFile('llms.txt', 'text/plain; charset=utf-8'));
  app.get('/.well-known/ard.json', serveDiscoveryFile('.well-known/ard.json', 'application/json; charset=utf-8'));
  app.get('/robots.txt', serveDiscoveryFile('robots.txt', 'text/plain; charset=utf-8'));

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const protocol = rawProto === 'http' ? 'http' : 'https';
      const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || 'www.mugiwarastore.online')
        .split(',')[0]
        .trim();
      const host = /^[a-zA-Z0-9.:-]+$/.test(rawHost) ? rawHost : 'www.mugiwarastore.online';
      const baseUrl = `${protocol}://${host}`;

      const cached = sitemapCache.get(baseUrl);
      if (cached && cached.expiresAt > Date.now()) {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.send(cached.xml);
        return;
      }

      let products: { id: string; updated_at?: string }[] = [];
      let categories: { slug: string; updated_at?: string }[] = [];

      try {
        const [prodRes, catRes] = await Promise.all([
          supabase.from('products').select('id, updated_at').eq('active', true),
          supabase.from('categories').select('slug, updated_at').eq('active', true),
        ]);
        if (prodRes.data) products = prodRes.data;
        if (catRes.data) categories = catRes.data;
      } catch (e) {
        console.error('Sitemap DB fetch error:', e);
      }

      const staticPages = [
        { url: '/', changefreq: 'daily', priority: '1.0' },
        { url: '/mugs', changefreq: 'daily', priority: '0.9' },
        { url: '/section/frame', changefreq: 'weekly', priority: '0.8' },
        { url: '/puzzle', changefreq: 'weekly', priority: '0.8' },
        { url: '/custom-order', changefreq: 'monthly', priority: '0.7' },
        { url: '/about', changefreq: 'monthly', priority: '0.5' },
        { url: '/contact', changefreq: 'monthly', priority: '0.5' },
      ];

      const nowIso = new Date().toISOString().split('T')[0];

      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
      xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

      for (const page of staticPages) {
        xml += `  <url>\n`;
        xml += `    <loc>${escapeXml(`${baseUrl}${page.url}`)}</loc>\n`;
        xml += `    <lastmod>${nowIso}</lastmod>\n`;
        xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
        xml += `    <priority>${page.priority}</priority>\n`;
        xml += `  </url>\n`;
      }

      for (const cat of categories) {
        if (!cat.slug) continue;
        xml += `  <url>\n`;
        xml += `    <loc>${escapeXml(`${baseUrl}/category/${encodeURIComponent(cat.slug)}`)}</loc>\n`;
        xml += `    <lastmod>${cat.updated_at ? cat.updated_at.split('T')[0] : nowIso}</lastmod>\n`;
        xml += `    <changefreq>weekly</changefreq>\n`;
        xml += `    <priority>0.8</priority>\n`;
        xml += `  </url>\n`;
      }

      for (const prod of products) {
        if (!prod.id) continue;
        xml += `  <url>\n`;
        xml += `    <loc>${escapeXml(`${baseUrl}/product/${encodeURIComponent(prod.id)}`)}</loc>\n`;
        xml += `    <lastmod>${prod.updated_at ? prod.updated_at.split('T')[0] : nowIso}</lastmod>\n`;
        xml += `    <changefreq>weekly</changefreq>\n`;
        xml += `    <priority>0.8</priority>\n`;
        xml += `  </url>\n`;
      }

      xml += `</urlset>`;

      if (sitemapCache.size >= 8) {
        sitemapCache.clear();
      }
      sitemapCache.set(baseUrl, { xml, expiresAt: Date.now() + SITEMAP_TTL_MS });

      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(xml);
    } catch (err) {
      console.error('Error generating sitemap:', err);
      res.status(500).send('Error generating sitemap');
    }
  });

  // True-LRU cached proxy for Supabase Storage public assets with in-flight deduplication
  type StorageCacheEntry = { buf: Buffer; contentType: string; etag: string };
  const storageMemCache = new Map<string, StorageCacheEntry>();
  const inFlightStorage = new Map<string, Promise<StorageCacheEntry | { status: number }>>();
  const MAX_STORAGE_CACHE_ENTRIES = 128;
  const MAX_STORAGE_ENTRY_BYTES = 1536 * 1024;
  const MAX_STORAGE_TOTAL_BYTES = 48 * 1024 * 1024;
  let storageTotalBytes = 0;

  const setStorageCache = (key: string, entry: StorageCacheEntry) => {
    const existing = storageMemCache.get(key);
    if (existing) {
      storageTotalBytes -= existing.buf.length;
      storageMemCache.delete(key);
    }
    while (
      storageMemCache.size >= MAX_STORAGE_CACHE_ENTRIES ||
      storageTotalBytes + entry.buf.length > MAX_STORAGE_TOTAL_BYTES
    ) {
      const oldestKey = storageMemCache.keys().next().value;
      if (!oldestKey) break;
      const oldestEntry = storageMemCache.get(oldestKey);
      if (oldestEntry) storageTotalBytes -= oldestEntry.buf.length;
      storageMemCache.delete(oldestKey);
    }
    storageMemCache.set(key, entry);
    storageTotalBytes += entry.buf.length;
  };

  app.get('/sb-storage/*', async (req, res) => {
    try {
      const splat = (req.params as Record<string, string>)[0] || '';
      if (!splat || splat.includes('..')) {
        res.status(400).send('Invalid path');
        return;
      }

      const sendEntry = (entry: StorageCacheEntry) => {
        res.setHeader('Content-Type', entry.contentType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('ETag', entry.etag);
        if (req.headers['if-none-match'] === entry.etag) {
          res.status(304).end();
          return;
        }
        res.send(entry.buf);
      };

      const cached = storageMemCache.get(splat);
      if (cached) {
        // Touch entry for true LRU ordering
        storageMemCache.delete(splat);
        storageMemCache.set(splat, cached);
        sendEntry(cached);
        return;
      }

      let pending = inFlightStorage.get(splat);
      if (!pending) {
        pending = (async () => {
          const upstreamUrl = `${supabaseUrl}/storage/v1/object/public/${splat}`;
          const upstreamRes = await fetch(upstreamUrl, {
            signal: AbortSignal.timeout(15_000),
          });
          if (!upstreamRes.ok) {
            return { status: upstreamRes.status };
          }

          let contentType = upstreamRes.headers.get('content-type') || 'application/octet-stream';
          const lowerSplat = splat.toLowerCase();
          if (lowerSplat.endsWith('.ttf') && contentType.includes('octet-stream')) {
            contentType = 'font/ttf';
          } else if (lowerSplat.endsWith('.woff2') && contentType.includes('octet-stream')) {
            contentType = 'font/woff2';
          } else if (lowerSplat.endsWith('.webp') && contentType.includes('octet-stream')) {
            contentType = 'image/webp';
          }

          const buf = Buffer.from(await upstreamRes.arrayBuffer());
          const etag = `"${crypto.createHash('md5').update(buf).digest('hex')}"`;
          const entry: StorageCacheEntry = { buf, contentType, etag };

          if (buf.length <= MAX_STORAGE_ENTRY_BYTES) {
            setStorageCache(splat, entry);
          }
          return entry;
        })().finally(() => {
          inFlightStorage.delete(splat);
        });
        inFlightStorage.set(splat, pending);
      }

      const result = await pending;
      if ('status' in result) {
        res.status(result.status).send('Upstream error');
        return;
      }
      sendEntry(result);
    } catch (err) {
      const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      if (!isTimeout) {
        console.error('Storage proxy error:', err);
      }
      res.status(isTimeout ? 504 : 502).send(isTimeout ? 'Upstream timeout' : 'Storage proxy error');
    }
  });

  // Same-origin fallback proxy for Supabase REST / Auth / Storage when browser direct fetch fails
  app.all('/sb-proxy/*', async (req, res) => {
    res.setHeader('x-sb-proxy', '1');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    try {
      const splat = ((req.params as Record<string, string>)[0] || '').replace(/^\/+/, '');
      if (!splat || splat.includes('..')) {
        res.status(400).json({ message: 'Invalid proxy path' });
        return;
      }
      const qIndex = req.originalUrl.indexOf('?');
      const search = qIndex >= 0 ? req.originalUrl.slice(qIndex) : '';
      const targetUrl = `${supabaseUrl.replace(/\/+$/, '')}/${splat}${search}`;

      const forwardHeaders = new Headers();
      const allowedHeaders = [
        'apikey',
        'authorization',
        'content-type',
        'prefer',
        'range',
        'accept',
        'accept-profile',
        'content-profile',
        'x-client-info',
        'x-upsert',
      ];
      for (const h of allowedHeaders) {
        const val = req.headers[h];
        if (typeof val === 'string' && val.length > 0) {
          forwardHeaders.set(h, val);
        }
      }
      if (!forwardHeaders.has('apikey')) {
        forwardHeaders.set('apikey', supabaseKey);
      }

      let bodyBuffer: Buffer | undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        if (chunks.length > 0) {
          bodyBuffer = Buffer.concat(chunks);
        }
      }

      const upstreamRes = await fetch(targetUrl, {
        method: req.method,
        headers: forwardHeaders,
        body: bodyBuffer ? new Uint8Array(bodyBuffer) : undefined,
        signal: AbortSignal.timeout(15_000),
      });

      res.status(upstreamRes.status);
      const copyHeaders = [
        'content-type',
        'content-range',
        'preference-applied',
        'content-location',
        'etag',
        'cache-control',
      ];
      for (const h of copyHeaders) {
        const v = upstreamRes.headers.get(h);
        if (v) res.setHeader(h, v);
      }

      const respBuf = Buffer.from(await upstreamRes.arrayBuffer());
      res.send(respBuf);
    } catch (err) {
      const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      if (!isTimeout) {
        console.error('Supabase proxy error:', err);
      }
      res.status(isTimeout ? 504 : 502).json({
        code: isTimeout ? 'proxy_timeout' : 'proxy_error',
        message: isTimeout ? 'Upstream request timed out' : err instanceof Error ? err.message : 'Supabase proxy failed',
      });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {
  constructor() { super(); }
  close() { this.parentNode?.removeChild(this); }
}
if (typeof customElements !== 'undefined' && !customElements.get('vite-error-overlay')) {
  customElements.define('vite-error-overlay', ErrorOverlay);
}
`);
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(path.resolve(__dirname, 'dist'), {
        maxAge: '1y',
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
