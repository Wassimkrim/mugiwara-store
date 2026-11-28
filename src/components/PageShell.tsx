import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';

interface PageShellProps {
  children: React.ReactNode;
  centerLogo?: boolean;
  mirrorBg?: boolean;
}

export default function PageShell({
  children,
  centerLogo = false,
  mirrorBg = false,
}: PageShellProps) {
  const { settings, cartIconRef } = useStore();
  const { totalCount, setIsCartOpen, badgeBounceKey, flyingDots } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const bg1 = settings.bg1_url || '/assets/aistudio/BACKGROUND_9x16_part_1_93d9a2b9.jpg';
  const bg2 = settings.bg2_url || bg1;
  const logoUrl = settings.logo_url || '/assets/aistudio/LOGO_1_22a15a12.webp';
  const storeName = settings.store_name || 'MUGIWARA STORE';

  const navItems = [
    { label: 'HOME', to: '/' },
    { label: 'ABOUT US', to: '/about' },
    { label: 'CONTACT US', to: '/contact' },
  ];

  return (
    <div
      className="relative min-h-screen w-full overflow-x-hidden"
      style={{ backgroundColor: 'var(--color-bg-pale)' }}
    >
      {/* Wave Background Layer — Real uploaded background images fading into #C8EAF9 */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 overflow-hidden"
        style={{ height: '100vh' }}
      >
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : { y: [0, -10, 0] }
          }
          transition={
            prefersReducedMotion
              ? undefined
              : { duration: 14, repeat: Infinity, ease: 'easeInOut' }
          }
          className="relative w-full h-full"
        >
          {/* Mobile background (< 1024px) */}
          <div
            className="lg:hidden absolute inset-x-0 top-0 w-full h-full bg-no-repeat"
            style={{
              backgroundImage: `url("${mirrorBg ? bg2 : bg1}")`,
              backgroundSize: '100% auto',
              backgroundPosition: 'top center',
              transform: mirrorBg ? 'scaleX(-1)' : undefined,
            }}
          />

          {/* Desktop background (>= 1024px): two halves side by side (mirrored) */}
          <div className="hidden lg:grid lg:grid-cols-2 absolute inset-x-0 top-0 w-full h-full">
            <div
              className="w-full h-full bg-no-repeat"
              style={{
                backgroundImage: `url("${bg1}")`,
                backgroundSize: '100% auto',
                backgroundPosition: 'top left',
              }}
            />
            <div
              className="w-full h-full bg-no-repeat"
              style={{
                backgroundImage: `url("${bg2}")`,
                backgroundSize: '100% auto',
                backgroundPosition: 'top right',
                transform: 'scaleX(-1)',
              }}
            />
          </div>

          {/* Smooth bottom fade into #C8EAF9 */}
          <div
            className="absolute inset-x-0 bottom-0 h-44"
            style={{
              background:
                'linear-gradient(to bottom, rgba(200,234,249,0) 0%, var(--color-bg-pale) 100%)',
            }}
          />
        </motion.div>
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto w-full max-w-[1260px] px-3 sm:px-5 lg:px-8 pt-3 pb-10">
        {/* Sticky Translucent Dark-Blue Pill Header */}
        <header className="sticky top-2.5 z-40 mb-3">
          <div
            className={`relative mx-auto flex items-center justify-between rounded-full px-3 sm:px-5 transition-all duration-200 ${
              scrolled ? 'h-[48px] sm:h-[54px]' : 'h-[56px] sm:h-[64px]'
            }`}
            style={{
              backgroundColor: scrolled
                ? 'var(--color-header-pill-scrolled, rgba(0, 110, 160, 0.34))'
                : 'var(--color-header-pill, rgba(0, 110, 160, 0.20))',
            }}
          >
            {/* Left / Center Logo */}
            {centerLogo ? (
              <>
                <div className="w-11 shrink-0" />
                <Link
                  to="/"
                  aria-label={`${storeName} Home`}
                  className="mx-auto flex items-center justify-center focus-visible:outline-2 focus-visible:outline-white rounded-full transition-transform active:scale-95"
                >
                  <img
                    src={logoUrl}
                    alt={storeName}
                    className={`object-contain transition-all duration-200 drop-shadow ${
                      scrolled ? 'h-10 w-10 sm:h-11 sm:w-11' : 'h-12 w-12 sm:h-14 sm:w-14'
                    }`}
                  />
                </Link>
              </>
            ) : (
              <Link
                to="/"
                aria-label={`${storeName} Home`}
                className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-white rounded-full transition-transform hover:scale-105 active:scale-95"
              >
                <img
                  src={logoUrl}
                  alt={storeName}
                  className={`object-contain transition-all duration-200 drop-shadow ${
                    scrolled ? 'h-10 w-10 sm:h-11 sm:w-11' : 'h-12 w-12 sm:h-14 sm:w-14'
                  }`}
                />
              </Link>
            )}

            {/* Center 3 Links (mobile + desktop) on every page where logo is on the left */}
            {!centerLogo && (
              <nav
                aria-label="Primary navigation"
                className="flex items-center justify-center gap-[10px] min-[360px]:gap-[14px] lg:gap-8 whitespace-nowrap"
              >
                {navItems.map((item) => {
                  const isActive = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`relative font-latin uppercase whitespace-nowrap shrink-0 text-[10px] min-[360px]:text-[12px] lg:text-[15px] tracking-[0.5px] leading-none py-1 transition-opacity ${
                        isActive
                          ? 'text-white'
                          : 'text-white/80 hover:text-white active:opacity-60'
                      }`}
                    >
                      {item.label}
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-white"
                        />
                      )}
                    </Link>
                  );
                })}
              </nav>
            )}

            {/* Right Cart Icon Button */}
            <div className="shrink-0">
              <button
                ref={cartIconRef}
                type="button"
                onClick={() => setIsCartOpen(true)}
                aria-label="Open shopping cart"
                className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
              >
                <ShoppingCart className="h-5 w-5" strokeWidth={2.4} />
                <AnimatePresence mode="popLayout">
                  {totalCount > 0 && (
                    <motion.span
                      key={`${badgeBounceKey}-${totalCount}`}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                      className="absolute -top-0.5 -right-0.5 min-w-[20px] h-[20px] px-1 rounded-full text-[11px] font-latin text-white flex items-center justify-center shadow"
                      style={{ backgroundColor: 'var(--color-red-accent)' }}
                    >
                      {totalCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <motion.main
          key={location.pathname}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {children}
        </motion.main>
      </div>

      {/* Fly-to-cart animated orbs */}
      <div className="pointer-events-none fixed inset-0 z-50">
        {flyingDots.map((dot) => (
          <motion.div
            key={dot.id}
            initial={{
              x: dot.startX - 16,
              y: dot.startY - 16,
              scale: 1,
              opacity: 1,
            }}
            animate={{
              x: dot.endX - 10,
              y: dot.endY - 10,
              scale: 0.35,
              opacity: 0.2,
            }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 left-0 h-8 w-8 rounded-full overflow-hidden border-2 border-white shadow-lg bg-[#00AEEF]"
          >
            {dot.imageUrl && (
              <img src={dot.imageUrl} alt="" className="h-full w-full object-cover" />
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}
