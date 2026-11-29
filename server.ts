import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://jhfoebxozcmhkoogzqcv.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpoZm9lYnhvemNtaGtvb2d6cWN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MTg5MTQsImV4cCI6MjExMTM5NDkxNH0.RtCRBCvA3taazwcgVDA0fevB34FeCTml6jyXS5SQ7I4';
const supabase = createClient(supabaseUrl, supabaseKey);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  // Dynamic Sitemap Endpoint
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.headers['x-forwarded-host'] || req.get('host') || 'mugiwarastore.dz';
      const baseUrl = `${protocol}://${host}`;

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
        { url: '/section/poster', changefreq: 'weekly', priority: '0.8' },
        { url: '/section/puzzle', changefreq: 'weekly', priority: '0.8' },
        { url: '/custom-order', changefreq: 'monthly', priority: '0.7' },
        { url: '/about', changefreq: 'monthly', priority: '0.5' },
        { url: '/contact', changefreq: 'monthly', priority: '0.5' },
      ];

      const nowIso = new Date().toISOString().split('T')[0];

      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
      xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

      for (const page of staticPages) {
        xml += `  <url>\n`;
        xml += `    <loc>${baseUrl}${page.url}</loc>\n`;
        xml += `    <lastmod>${nowIso}</lastmod>\n`;
        xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
        xml += `    <priority>${page.priority}</priority>\n`;
        xml += `  </url>\n`;
      }

      for (const cat of categories) {
        if (!cat.slug) continue;
        xml += `  <url>\n`;
        xml += `    <loc>${baseUrl}/category/${cat.slug}</loc>\n`;
        xml += `    <lastmod>${cat.updated_at ? cat.updated_at.split('T')[0] : nowIso}</lastmod>\n`;
        xml += `    <changefreq>weekly</changefreq>\n`;
        xml += `    <priority>0.8</priority>\n`;
        xml += `  </url>\n`;
      }

      for (const prod of products) {
        if (!prod.id) continue;
        xml += `  <url>\n`;
        xml += `    <loc>${baseUrl}/product/${prod.id}</loc>\n`;
        xml += `    <lastmod>${prod.updated_at ? prod.updated_at.split('T')[0] : nowIso}</lastmod>\n`;
        xml += `    <changefreq>weekly</changefreq>\n`;
        xml += `    <priority>0.8</priority>\n`;
        xml += `  </url>\n`;
      }

      xml += `</urlset>`;

      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.send(xml);
    } catch (err) {
      console.error('Error generating sitemap:', err);
      res.status(500).send('Error generating sitemap');
    }
  });

  // Cached proxy for Supabase Storage public assets
  app.get('/sb-storage/*', async (req, res) => {
    try {
      const splat = (req.params as Record<string, string>)[0] || '';
      if (!splat || splat.includes('..')) {
        res.status(400).send('Invalid path');
        return;
      }
      const upstreamUrl = `${supabaseUrl}/storage/v1/object/public/${splat}`;
      const upstreamRes = await fetch(upstreamUrl);
      if (!upstreamRes.ok) {
        res.status(upstreamRes.status).send('Upstream error');
        return;
      }
      const contentType = upstreamRes.headers.get('content-type');
      if (contentType) {
        res.setHeader('Content-Type', contentType);
      }
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      const buf = Buffer.from(await upstreamRes.arrayBuffer());
      res.send(buf);
    } catch (err) {
      console.error('Storage proxy error:', err);
      res.status(502).send('Storage proxy error');
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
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
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
