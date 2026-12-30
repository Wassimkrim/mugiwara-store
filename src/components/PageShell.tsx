import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { m, AnimatePresence } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { prefetchRoute } from '../lib/prefetch';
import { optimizeStorageUrl } from '../lib/media';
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
  const [enableSvgGlass] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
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

  const bg1 =
    optimizeStorageUrl(settings.bg1_url) ||
    '/assets/aistudio/BACKGROUND_9x16_part_1_93d9a2b9.jpg';
  const bg2 = optimizeStorageUrl(settings.bg2_url) || bg1;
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
      {/* Single shared SVG Liquid Glass filter (fine-pointer devices only to keep mobile ultra-light) */}
      {enableSvgGlass && (
        <svg
          aria-hidden="true"
          className="pointer-events-none fixed opacity-0 -z-10 h-0 w-0 overflow-hidden"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <filter
              id="mgw-liquid-glass-filter"
              colorInterpolationFilters="sRGB"
              x="0%"
              y="0%"
              width="100%"
              height="100%"
            >
              <feImage
                x="0"
                y="0"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                result="map"
                href="data:image/png;base64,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"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                id="redchannel"
                result="dispRed"
                scale="-20"
                xChannelSelector="R"
                yChannelSelector="G"
              />
              <feColorMatrix
                in="dispRed"
                type="matrix"
                values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"
                result="red"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                id="greenchannel"
                result="dispGreen"
                scale="-24"
                xChannelSelector="R"
                yChannelSelector="G"
              />
              <feColorMatrix
                in="dispGreen"
                type="matrix"
                values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"
                result="green"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                id="bluechannel"
                result="dispBlue"
                scale="-28"
                xChannelSelector="R"
                yChannelSelector="G"
              />
              <feColorMatrix
                in="dispBlue"
                type="matrix"
                values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"
                result="blue"
              />
              <feBlend in="red" in2="green" mode="screen" result="rg" />
              <feBlend in="rg" in2="blue" mode="screen" result="output" />
              <feGaussianBlur in="output" stdDeviation="3" />
            </filter>
          </defs>
        </svg>
      )}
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
            className="mgw-liquid-glass relative mx-auto h-[56px] sm:h-[64px] rounded-full px-2.5 sm:px-5 transition-colors duration-200"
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
                  className="mgw-liquid-glass-btn relative flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22 active:scale-90 transition-all focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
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
