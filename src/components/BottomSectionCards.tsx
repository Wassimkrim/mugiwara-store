import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { optimizeStorageUrl } from '../lib/media';
import { useAppReducedMotion } from '../lib/motion';

interface BottomSectionCardsProps {
  includeMugs?: boolean;
}

export default function BottomSectionCards({ includeMugs = false }: BottomSectionCardsProps) {
  const { sections } = useStore();
  const prefersReducedMotion = useAppReducedMotion();

  const visibleSections = includeMugs
    ? sections
    : sections.filter((s) => s.slug !== 'mugs');

  return (
    <section
      aria-label="Store sections"
      className={`mt-5 grid ${
        includeMugs
          ? 'grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 lg:gap-6'
          : 'grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5'
      }`}
    >
      {visibleSections.map((sec, idx) => {
        const targetLink =
          sec.slug === 'mugs' && (!sec.link || sec.link === '/') ? '/mugs' : sec.link || '/';
        return (
        <motion.div
          key={sec.id}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.28, delay: Math.min(idx * 0.05, 0.2) }}
          whileHover={prefersReducedMotion ? undefined : { y: -4 }}
        >
          <Link
            to={targetLink}
            className={`block rounded-[24px] bg-white border border-white shadow-[0_4px_16px_rgba(0,110,160,0.1)] hover:shadow-[0_10px_26px_rgba(0,110,160,0.18)] transition-shadow focus-visible:outline-2 focus-visible:outline-[#00AEEF] ${
              includeMugs ? 'p-3 lg:p-3.5' : 'p-3'
            }`}
          >
            {/* Large image area (black rectangle placeholder when no image uploaded) */}
            <div
              className={`w-full overflow-hidden rounded-[16px] bg-black ${
                includeMugs ? 'aspect-[16/8.2] sm:aspect-[16/9]' : 'aspect-[16/8.2]'
              }`}
            >
              {sec.image_url ? (
                <img
                  src={optimizeStorageUrl(sec.image_url, { width: 800, quality: 78 })}
                  alt={`${sec.title_en} - ${sec.title_ar}`}
                  loading={includeMugs && idx < 2 ? 'eager' : 'lazy'}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                />
              ) : (
                <div className="h-full w-full bg-black" aria-hidden="true" />
              )}
            </div>

            {/* Bottom Title Row: English Left, Arabic Right in dark teal #1B5870 */}
            <div className="mt-2.5 px-1 flex items-center justify-between gap-2">
              <span
                className={`font-latin uppercase tracking-tight leading-none ${
                  includeMugs
                    ? 'text-xl sm:text-2xl lg:text-[26px]'
                    : 'text-xl md:text-base lg:text-lg xl:text-xl'
                }`}
                style={{ color: 'var(--color-section-teal)' }}
              >
                {sec.title_en}
              </span>
              <span
                dir="rtl"
                className={`font-arabic leading-tight text-right shrink-0 ${
                  includeMugs
                    ? 'text-lg sm:text-xl lg:text-2xl'
                    : 'text-lg md:text-sm lg:text-base xl:text-lg'
                }`}
                style={{ color: 'var(--color-section-teal)' }}
              >
                {sec.title_ar}
              </span>
            </div>
          </Link>
        </motion.div>
        );
      })}
    </section>
  );
}
