import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  const rootDir = import.meta.dirname;
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
      // Inline compiled CSS into dist/index.html at build time to eliminate
      // render-blocking stylesheet network requests (improves FCP & LCP with zero FOUC).
      (() => {
        const inlinedCssPaths = new Set<string>();
        return {
          name: 'inline-compiled-css',
          apply: 'build' as const,
          transformIndexHtml: {
            order: 'post' as const,
            handler(
              html: string,
              ctx: { bundle?: Record<string, { type: string; source?: string | Uint8Array }> }
            ) {
              const bundle = ctx.bundle;
              if (!bundle) return html;
              return html.replace(
                /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'](\/[^"']+\.css)["'][^>]*\/?>/gi,
                (fullTag, href: string) => {
                  const key = href.replace(/^\//, '');
                  const chunk = bundle[key];
                  if (!chunk || chunk.type !== 'asset' || !chunk.source) return fullTag;
                  const rawCss =
                    typeof chunk.source === 'string'
                      ? chunk.source
                      : Buffer.from(chunk.source).toString('utf-8');
                  if (!rawCss) return fullTag;
                  inlinedCssPaths.add(key);
                  const safeCss = rawCss.replace(/<\/style/gi, '<\\/style');
                  return `<style>${safeCss}</style>`;
                }
              );
            },
          },
          closeBundle(error?: Error): void {
            if (error || inlinedCssPaths.size === 0) return;
            const distDir = path.resolve(rootDir, 'dist');
            for (const rel of inlinedCssPaths) {
              const full = path.resolve(distDir, rel);
              if (fs.existsSync(full)) {
                fs.rmSync(full, { force: true });
              }
            }
          },
        };
      })(),
    ],
    resolve: {
      dedupe: ['react', 'react-dom', 'react-router-dom'],
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-router-dom',
        'lucide-react',
        'motion/react',
        '@supabase/supabase-js',
        'canvas-confetti',
        'heic2any',
      ],
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      minify: true,
      cssCodeSplit: true,
      modulePreload: { polyfill: false },
      chunkSizeWarningLimit: 500,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-supabase',
                test: /[\\/]node_modules[\\/]@supabase[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-motion',
                test: /[\\/]node_modules[\\/](motion|framer-motion)[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-icons',
                test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                priority: 15,
              },
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
