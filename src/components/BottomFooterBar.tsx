import { Link } from 'react-router-dom';
import { Phone, MessageCircle, LayoutGrid } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function BottomFooterBar() {
  const { settings } = useStore();
  const storeName = settings.store_name || 'MUGIWARA STORE';
  const waMessage = encodeURIComponent(`مرحباً ${storeName}، أريد الاستفسار عن ...`);
  const waClean = (settings.whatsapp || '').replace(/\D/g, '');
  const waHref = waClean ? `https://wa.me/${waClean}?text=${waMessage}` : '#';

  return (
    <footer className="mt-5">
      <div
        className="w-full rounded-full px-4 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 text-white/95 backdrop-blur-sm"
        style={{ backgroundColor: 'rgba(0, 110, 160, 0.35)' }}
      >
        <span className="font-latin text-[10px] sm:text-xs lg:text-[13px] tracking-wide">
          {settings.footer_text || `© 2026 ${storeName}. All rights reserved.`}
        </span>

        <div className="flex items-center gap-3 lg:gap-4 text-xs lg:text-sm">
          <Link
            to="/"
            className="inline-flex items-center gap-1 font-arabic hover:text-white underline-offset-2 hover:underline"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>الأقسام</span>
          </Link>

          {settings.phone && (
            <a
              href={`tel:${settings.phone}`}
              className="inline-flex items-center gap-1 font-latin hover:text-white"
              aria-label="Call store"
            >
              <Phone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline tabular-nums">{settings.phone}</span>
            </a>
          )}

          {waClean && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-arabic hover:text-white"
              aria-label="WhatsApp"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">واتساب</span>
            </a>
          )}

          {(() => {
            const igHref = settings.instagram || 'https://www.instagram.com/mug.iwara_store/';
            const igHandle = igHref.match(/instagram\.com\/([^/?#]+)/i)?.[1] || 'mug.iwara_store';
            return (
              <a
                href={igHref}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="font-latin text-[10px] sm:text-xs hover:text-white underline-offset-2 hover:underline"
                aria-label="Store Instagram"
              >
                IG: @{igHandle}
              </a>
            );
          })()}
          {settings.facebook && (
            <a
              href={settings.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="font-latin text-[10px] uppercase hover:text-white"
            >
              FB
            </a>
          )}
          {settings.tiktok && (
            <a
              href={settings.tiktok}
              target="_blank"
              rel="noopener noreferrer"
              className="font-latin text-[10px] uppercase hover:text-white"
            >
              TT
            </a>
          )}
        </div>
      </div>

      {/* Agency Credit: Aetex Agency */}
      <div dir="rtl" className="mt-2.5 flex justify-center">
        <div
          className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full px-4 py-1.5 text-[11px] sm:text-xs backdrop-blur-xs"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.5)',
            color: 'var(--color-section-teal)',
          }}
        >
          <span className="font-arabic">تم تصميم وتطوير هذا الموقع بواسطة</span>
          <a
            href="https://aetex-beta.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className="font-latin font-bold text-[#006EA0] hover:text-[#00AEEF] underline-offset-2 hover:underline transition-colors"
          >
            Aetex Agency
          </a>
          <span className="text-slate-400">•</span>
          <a
            href="https://www.instagram.com/aetex.agency/"
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className="font-latin text-[#1B5870] hover:text-[#00AEEF] underline-offset-2 hover:underline transition-colors"
          >
            @aetex.agency
          </a>
        </div>
      </div>
    </footer>
  );
}
