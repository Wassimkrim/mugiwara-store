import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';

interface BottomSectionCardsProps {
  includeMugs?: boolean;
}

export default function BottomSectionCards({ includeMugs = false }: BottomSectionCardsProps) {
  const { sections } = useStore();
  const prefersReducedMotion = useReducedMotion();

  const visibleSections = includeMugs
    ? sections
    : sections.filter((s) => s.slug !== 'mugs');

  return (
    <section
      aria-label="Store sections"
      className={`mt-5 grid gap-3.5 sm:gap-5 ${
        includeMugs
          ? 'grid-cols-1 lg:grid-cols-4'
          : 'grid-cols-1 lg:grid-cols-3'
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
            className="block rounded-[24px] bg-white p-3 border border-white shadow-[0_4px_16px_rgba(0,110,160,0.1)] hover:shadow-[0_10px_26px_rgba(0,110,160,0.18)] transition-shadow focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
          >
            {/* Large image area (black rectangle placeholder when no image uploaded) */}
            <div className="w-full overflow-hidden rounded-[16px] bg-black aspect-[16/8.2]">
              {sec.image_url ? (
                <img
                  src={sec.image_url}
                  alt={`${sec.title_en} - ${sec.title_ar}`}
                  loading="lazy"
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
                className="font-latin text-xl sm:text-2xl uppercase tracking-tight leading-none"
                style={{ color: 'var(--color-section-teal)' }}
              >
                {sec.title_en}
              </span>
              <span
                dir="rtl"
                className="font-arabic text-lg sm:text-xl leading-tight text-right max-w-[115px]"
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
