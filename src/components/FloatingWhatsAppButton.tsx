import React from 'react';
import { motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { useAppReducedMotion } from '../lib/motion';

function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `213${digits.slice(1)}`;
  }
  return digits;
}

export default function FloatingWhatsAppButton() {
  const { settings } = useStore();
  const reduced = useAppReducedMotion();

  const waNumber = normalizeWhatsappNumber(settings.whatsapp || settings.phone || '');
  if (!waNumber) return null;

  const storeName = settings.store_name || 'MUGIWARA STORE';
  const defaultMsg = encodeURIComponent(`مرحباً ${storeName}، أريد الاستفسار عن منتجاتكم`);
  const href = `https://wa.me/${waNumber}?text=${defaultMsg}`;

  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label="تواصل معنا عبر واتساب"
      title="تواصل معنا عبر واتساب"
      initial={reduced ? false : { opacity: 0, scale: 0.85, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      whileHover={reduced ? undefined : { scale: 1.07 }}
      whileTap={reduced ? undefined : { scale: 0.94 }}
      transition={{ duration: 0.22 }}
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full border-2 border-white bg-[#25D366] text-white shadow-[0_6px_20px_rgba(37,211,102,0.45)] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00AEEF]"
    >
      <svg
        viewBox="0 0 32 32"
        className="h-7 w-7 fill-current"
        aria-hidden="true"
      >
        <path d="M16.004 3.2c-7.068 0-12.8 5.731-12.8 12.8 0 2.256.59 4.456 1.71 6.395L3.2 28.8l6.58-1.724a12.74 12.74 0 0 0 6.224 1.624h.006c7.066 0 12.794-5.732 12.794-12.8 0-3.42-1.331-6.635-3.75-9.054A12.72 12.72 0 0 0 16.004 3.2Zm7.454 18.088c-.315.887-1.832 1.696-2.55 1.802-.652.097-1.477.138-2.382-.15-.55-.175-1.255-.408-2.16-.798-3.8-1.64-6.283-5.468-6.473-5.72-.19-.253-1.544-2.054-1.544-3.918 0-1.864.976-2.78 1.322-3.16.346-.378.756-.472 1.008-.472.252 0 .504.002.724.013.232.012.543-.088.85.649.315.756 1.07 2.617 1.164 2.806.095.19.158.41.032.662-.126.253-.19.41-.378.63-.19.22-.398.493-.567.662-.19.19-.388.395-.167.774.22.378.98 1.617 2.104 2.62 1.445 1.288 2.663 1.688 3.042 1.877.378.19.599.158.82-.095.22-.252.945-1.102 1.197-1.48.252-.378.504-.315.85-.19.347.127 2.205 1.04 2.583 1.23.378.188.63.283.724.44.095.158.095.914-.22 1.801Z" />
      </svg>
    </motion.a>
  );
}
