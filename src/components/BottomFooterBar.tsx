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
        className="w-full rounded-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white/95 backdrop-blur-sm"
        style={{ backgroundColor: 'rgba(0, 110, 160, 0.35)' }}
      >
        <span className="font-latin text-[10px] sm:text-xs tracking-wide">
          {settings.footer_text || `© 2026 ${storeName}. All rights reserved.`}
        </span>

        <div className="flex items-center gap-3 text-xs">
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

          {settings.instagram && (
            <a
              href={settings.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="font-latin text-[10px] uppercase hover:text-white"
            >
              IG
            </a>
          )}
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
    </footer>
  );
}
