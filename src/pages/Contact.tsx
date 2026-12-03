import React from 'react';
import { Phone, MessageCircle, MapPin, Clock, Share2 } from 'lucide-react';
import PageShell from '../components/PageShell';
import BottomFooterBar from '../components/BottomFooterBar';
import { useStore } from '../context/StoreContext';
import { getCanonicalUrl, usePageSeo } from '../lib/seo';

interface ContactCardItem {
  id: string;
  labelAr: string;
  labelEn: string;
  value: string;
  href?: string;
  external?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  isLatinValue?: boolean;
}

export default function Contact() {
  const { settings } = useStore();
  const storeName = settings.store_name || 'MUGIWARA STORE';
  const waClean = (settings.whatsapp || '').replace(/\D/g, '');
  const waMessage = encodeURIComponent(`مرحباً ${storeName}، أريد الاستفسار عن ...`);

  usePageSeo({
    title: `Contact Us | ${storeName}`,
    description: `Contact ${storeName} via WhatsApp, phone, or social channels for orders, custom designs, and delivery support across Algeria.`,
    image: settings.logo_url,
    imageAlt: `Contact ${storeName}`,
    type: 'website',
    siteName: storeName,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: `Contact ${storeName}`,
      url: getCanonicalUrl(),
    },
  });

  const cards: ContactCardItem[] = [];

  if (settings.phone?.trim()) {
    cards.push({
      id: 'phone',
      labelAr: 'الهاتف',
      labelEn: 'PHONE',
      value: settings.phone.trim(),
      href: `tel:${settings.phone.trim()}`,
      icon: Phone,
      isLatinValue: true,
    });
  }

  if (waClean) {
    cards.push({
      id: 'whatsapp',
      labelAr: 'واتساب',
      labelEn: 'WHATSAPP',
      value: settings.whatsapp.trim(),
      href: `https://wa.me/${waClean}?text=${waMessage}`,
      external: true,
      icon: MessageCircle,
      isLatinValue: true,
    });
  }

  if (settings.facebook?.trim()) {
    cards.push({
      id: 'facebook',
      labelAr: 'فيسبوك',
      labelEn: 'FACEBOOK',
      value: settings.facebook.trim(),
      href: settings.facebook.trim(),
      external: true,
      icon: Share2,
      isLatinValue: true,
    });
  }

  const igHref = settings.instagram?.trim() || 'https://www.instagram.com/mug.iwara_store/';
  const igMatch = igHref.match(/instagram\.com\/([^/?#]+)/i);
  const igDisplay = igMatch?.[1] ? `@${igMatch[1]}` : igHref;
  cards.push({
    id: 'instagram',
    labelAr: 'إنستغرام المتجر',
    labelEn: 'INSTAGRAM',
    value: igDisplay,
    href: igHref,
    external: true,
    icon: Share2,
    isLatinValue: true,
  });

  if (settings.tiktok?.trim()) {
    cards.push({
      id: 'tiktok',
      labelAr: 'تيك توك',
      labelEn: 'TIKTOK',
      value: settings.tiktok.trim(),
      href: settings.tiktok.trim(),
      external: true,
      icon: Share2,
      isLatinValue: true,
    });
  }

  if (settings.address?.trim()) {
    cards.push({
      id: 'address',
      labelAr: 'العنوان',
      labelEn: 'ADDRESS',
      value: settings.address.trim(),
      icon: MapPin,
      isLatinValue: !/[\u0600-\u06FF]/.test(settings.address),
    });
  }

  if (settings.working_hours?.trim()) {
    cards.push({
      id: 'working_hours',
      labelAr: 'أوقات العمل',
      labelEn: 'WORKING HOURS',
      value: settings.working_hours.trim(),
      icon: Clock,
      isLatinValue: !/[\u0600-\u06FF]/.test(settings.working_hours),
    });
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-2xl space-y-3.5">
        {cards.map((card) => {
          const Icon = card.icon;
          const inner = (
            <div className="flex min-h-[64px] items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                  style={{ backgroundColor: 'var(--color-blue-primary)' }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p
                    className="font-latin text-xs uppercase tracking-wide"
                    style={{ color: 'var(--color-section-teal)' }}
                  >
                    {card.labelEn}
                  </p>
                  <p
                    dir={card.isLatinValue ? 'ltr' : 'rtl'}
                    className={`${
                      card.isLatinValue ? 'font-latin text-left' : 'font-arabic text-right'
                    } text-sm sm:text-base text-slate-700 truncate`}
                  >
                    {card.value}
                  </p>
                </div>
              </div>

              <span
                dir="rtl"
                className="font-arabic text-base shrink-0"
                style={{ color: 'var(--color-section-teal)' }}
              >
                {card.labelAr}
              </span>
            </div>
          );

          const cardClass =
            'block w-full rounded-[24px] bg-white p-4 sm:p-5 border border-white shadow-[0_4px_16px_rgba(0,110,160,0.1)] transition-shadow hover:shadow-[0_8px_22px_rgba(0,110,160,0.16)]';

          if (card.href) {
            return (
              <a
                key={card.id}
                href={card.href}
                target={card.external ? '_blank' : undefined}
                rel={card.external ? 'noopener noreferrer' : undefined}
                className={cardClass}
              >
                {inner}
              </a>
            );
          }

          return (
            <div key={card.id} className={cardClass}>
              {inner}
            </div>
          );
        })}
      </div>

      <BottomFooterBar />
    </PageShell>
  );
}
