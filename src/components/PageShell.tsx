import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { m, AnimatePresence } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { prefetchRoute } from '../lib/prefetch';
import {
  MOTION_DURATIONS,
  MOTION_SPRINGS,
  useAppReducedMotion,
} from '../lib/motion';
import FloatingWhatsAppButton from './FloatingWhatsAppButton';

const ShellContext = createContext(false);

interface PageShellProps {
  children: React.ReactNode;
  centerLogo?: boolean;
  mirrorBg?: boolean;
  isRootShell?: boolean;
}

export default function PageShell({
  children,
  centerLogo = false,
  mirrorBg = false,
  isRootShell = false,
}: PageShellProps) {
  const insidePersistentShell = useContext(ShellContext);
  if (insidePersistentShell && !isRootShell) {
    return <>{children}</>;
  }

  return (
    <ShellContext.Provider value={true}>
      <PageShellFrame centerLogo={centerLogo} mirrorBg={mirrorBg}>
        {children}
      </PageShellFrame>
    </ShellContext.Provider>
  );
}

function PageShellFrame({
  children,
  centerLogo,
  mirrorBg,
}: {
  children: React.ReactNode;
  centerLogo: boolean;
  mirrorBg: boolean;
}) {
  const { settings, cartIconRef } = useStore();
  const { totalCount, setIsCartOpen, badgeBounceKey, flyingDots } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const location = useLocation();
  const reduced = useAppReducedMotion();

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 24;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      setTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const bg1 = settings.bg1_url || '/assets/aistudio/BACKGROUND_9x16_part_1_93d9a2b9.jpg';
  const bg2 = settings.bg2_url || bg1;
  const logoUrl = settings.logo_url || '/assets/aistudio/LOGO_4_7ac904b3.webp';
  const storeName = settings.store_name || 'MUGIWARA STORE';

  const navItems = [
    { label: 'HOME', to: '/' },
    { label: 'ABOUT US', to: '/about' },
    { label: 'CONTACT US', to: '/contact' },
  ];

  const animationsPaused = reduced || tabHidden;
  const shouldDriftBg = !animationsPaused;

  const skyBubbles: Array<{
    left: string;
    size: number;
    dur: string;
    delay: string;
    sway: string;
    opacity: number;
    isRing?: boolean;
  }> = [
    { left: '10%', size: 22, dur: '15s', delay: '-2s', sway: '16px', opacity: 0.32 },
    { left: '28%', size: 34, dur: '20s', delay: '-9s', sway: '-18px', opacity: 0.24, isRing: true },
    { left: '54%', size: 16, dur: '13s', delay: '-5s', sway: '14px', opacity: 0.34 },
    { left: '76%', size: 28, dur: '18s', delay: '-11s', sway: '-14px', opacity: 0.26, isRing: true },
    { left: '90%', size: 18, dur: '14s', delay: '-7s', sway: '-12px', opacity: 0.3 },
  ];

  return (
    <div
      className={`relative min-h-[100dvh] w-full overflow-x-clip ${
        animationsPaused ? 'mgw-motion-paused' : ''
      }`}
      style={{ backgroundColor: 'var(--color-bg-pale)' }}
    >
      {/* Wave Background Layer — Real uploaded background images fading into #C8EAF9 */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 overflow-hidden"
        style={{ height: '100dvh', contain: 'strict' }}
      >
        <div
          className={`relative w-full h-full scale-[1.04] ${shouldDriftBg ? 'mgw-bg-drift' : ''}`}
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
        </div>

        {/* Ultra-lightweight ambient ocean bubbles (pure transform + opacity, zero blur) */}
        {!reduced &&
          skyBubbles.map((b, idx) => (
            <span
              key={idx}
              className={`mgw-bubble-rise absolute top-0 rounded-full ${
                idx >= 3 ? 'hidden sm:block' : ''
              }`}
              style={
                {
                  left: b.left,
                  width: `${b.size}px`,
                  height: `${b.size}px`,
                  backgroundColor: b.isRing ? 'transparent' : 'rgba(255, 255, 255, 0.35)',
                  border: b.isRing
                    ? '1.5px solid rgba(255, 255, 255, 0.45)'
                    : '1px solid rgba(255, 255, 255, 0.45)',
                  '--bubble-dur': b.dur,
                  '--bubble-delay': b.delay,
                  '--sway-x': b.sway,
                  '--bubble-opacity': b.opacity,
                } as React.CSSProperties
              }
            />
          ))}
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto w-full max-w-[1260px] px-3 sm:px-5 lg:px-8 pt-3 pb-10">
        {/* Sticky Translucent Dark-Blue Pill Header (stays mounted across routes) */}
        <header dir="ltr" className="sticky top-2.5 z-40 mb-3">
          <div
            className={`relative mx-auto h-[56px] sm:h-[64px] rounded-full px-2.5 sm:px-5 transition-colors duration-200 ${
              scrolled ? 'backdrop-blur-xs sm:backdrop-blur-md' : 'backdrop-blur-xs'
            }`}
            style={{
              backgroundColor: scrolled
                ? 'var(--color-header-pill-scrolled, rgba(0, 110, 160, 0.34))'
                : 'var(--color-header-pill, rgba(0, 110, 160, 0.20))',
            }}
          >
            <div
              className={`flex h-full w-full items-center justify-between gap-2 sm:gap-4 transition-transform duration-200 ${
                scrolled && !reduced ? 'scale-[0.97]' : 'scale-100'
              }`}
            >
              {/* Left / Center Logo */}
              {centerLogo ? (
                <>
                  <div className="w-10 sm:w-11 shrink-0" />
                  <Link
                    to="/"
                    aria-label={`${storeName} Home`}
                    className="mx-auto flex items-center justify-center focus-visible:outline-2 focus-visible:outline-white rounded-full transition-transform active:scale-95"
                  >
                    <img
                      src={logoUrl}
                      alt={storeName}
                      width={56}
                      height={56}
                      fetchPriority="high"
                      decoding="async"
                      className="mgw-logo-float h-11 w-11 sm:h-14 sm:w-14 object-contain drop-shadow"
                    />
                  </Link>
                </>
              ) : (
                <Link
                  to="/"
                  aria-label={`${storeName} Home`}
                  onMouseEnter={() => prefetchRoute('/')}
                  className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-white rounded-full transition-transform hover:scale-105 active:scale-95"
                >
                  <img
                    src={logoUrl}
                    alt={storeName}
                    width={56}
                    height={56}
                    fetchPriority="high"
                    decoding="async"
                    className="mgw-logo-float h-10 w-10 sm:h-14 sm:w-14 object-contain drop-shadow"
                  />
                </Link>
              )}

              {/* Center 3 Links (mobile + desktop) on every page where logo is on the left */}
              {!centerLogo && (
                <nav
                  aria-label="Primary navigation"
                  className="flex-1 min-w-0 flex items-center justify-center gap-2 min-[375px]:gap-3 sm:gap-5 lg:gap-8 whitespace-nowrap"
                >
                  {navItems.map((item) => {
                    const isActive = location.pathname === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onMouseEnter={() => prefetchRoute(item.to)}
                        onTouchStart={() => prefetchRoute(item.to)}
                        className={`relative font-latin uppercase whitespace-nowrap shrink-0 text-[9.5px] min-[375px]:text-[11px] sm:text-[13px] lg:text-[15px] tracking-normal sm:tracking-[0.5px] leading-none py-1 transition-opacity ${
                          isActive
                            ? 'text-white'
                            : 'text-white/80 hover:text-white active:opacity-60'
                        }`}
                      >
                        {item.label}
                        {isActive && (
                          <m.span
                            aria-hidden="true"
                            initial={reduced ? false : { scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={
                              reduced
                                ? { duration: 0 }
                                : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                            }
                            className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-white origin-center"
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
                  onMouseEnter={() => {
                    void import('./CartDrawer');
                  }}
                  onTouchStart={() => {
                    void import('./CartDrawer');
                  }}
                  onClick={() => setIsCartOpen(true)}
                  aria-label="Open shopping cart"
                  className="relative flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 active:scale-90 transition-all focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
                >
                  <m.span
                    key={`cart-icon-${badgeBounceKey}`}
                    initial={false}
                    animate={
                      reduced || badgeBounceKey === 0
                        ? undefined
                        : { rotate: [0, -14, 10, 0], scale: [1, 1.16, 1] }
                    }
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-center justify-center"
                  >
                    <ShoppingCart className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.4} />
                  </m.span>
                  <AnimatePresence mode="popLayout">
                    {totalCount > 0 && (
                      <m.span
                        key={`${badgeBounceKey}-${totalCount}`}
                        initial={reduced ? { opacity: 0 } : { scale: 0.5, opacity: 0 }}
                        animate={reduced ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={
                          reduced
                            ? { duration: MOTION_DURATIONS.reduced }
                            : MOTION_SPRINGS.badge
                        }
                        className="absolute -top-0.5 -right-0.5 min-w-[20px] h-[20px] px-1 rounded-full text-[11px] font-latin text-white flex items-center justify-center shadow"
                        style={{ backgroundColor: 'var(--color-red-accent)' }}
                      >
                        {totalCount}
                      </m.span>
                    )}
                  </AnimatePresence>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main>{children}</main>
      </div>

      {/* Fly-to-cart animated orbs */}
      <div className="pointer-events-none fixed inset-0 z-50" style={{ contain: 'layout style' }}>
        {flyingDots.map((dot) => (
          <m.div
            key={dot.id}
            initial={{
              x: dot.startX - 16,
              y: dot.startY - 16,
              scale: 1,
              rotate: 0,
              opacity: 1,
            }}
            animate={{
              x: dot.endX - 10,
              y: dot.endY - 10,
              scale: [1, 1.32, 0.35],
              rotate: [0, 14, -8],
              opacity: [1, 0.95, 0.2],
            }}
            transition={{ duration: 0.54, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 left-0 h-8 w-8 rounded-full overflow-hidden border-2 border-white shadow-lg bg-[#00AEEF]"
          >
            {dot.imageUrl && (
              <img src={dot.imageUrl} alt="" className="h-full w-full object-cover" />
            )}
          </m.div>
        ))}
      </div>

      {/* Storefront Floating WhatsApp Button */}
      <FloatingWhatsAppButton />
    </div>
  );
}
