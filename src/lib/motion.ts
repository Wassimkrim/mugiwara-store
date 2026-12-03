import { useEffect, useState } from 'react';
import type { Transition, Variants } from 'motion/react';

export const MOTION_DURATIONS = {
  micro: 0.16,
  fast: 0.2,
  page: 0.24,
  pageExit: 0.14,
  entrance: 0.34,
  reduced: 0.12,
  splashHoldMs: 180,
  splashExit: 0.2,
  bgDrift: 16,
  imageFade: 0.2,
} as const;

export const MOTION_EASE = {
  out: [0.22, 1, 0.36, 1] as const,
  inOut: 'easeInOut' as const,
};

export const MOTION_SPRINGS = {
  tap: { type: 'spring' as const, stiffness: 300, damping: 24 } satisfies Transition,
  bounce: { type: 'spring' as const, stiffness: 340, damping: 20 } satisfies Transition,
  pill: { type: 'spring' as const, stiffness: 320, damping: 26 } satisfies Transition,
  badge: { type: 'spring' as const, stiffness: 420, damping: 18 } satisfies Transition,
  categorySlide: { type: 'spring' as const, stiffness: 380, damping: 30 } satisfies Transition,
};

export const VIEWPORT_ONCE = {
  once: true,
  margin: '-10%',
} as const;

export const STAGGER_STEP = 0.035;
export const MAX_STAGGER_ITEMS = 10;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function useAppReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(REDUCED_MOTION_QUERY);
    setReduced(mql.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, []);

  return reduced;
}

export function useSkipCategorySlide(): boolean {
  const reduced = useAppReducedMotion();
  const isLowEnd =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 4;
  return reduced || isLowEnd;
}

export function createFadeUpVariants(reduced: boolean, distance = 14): Variants {
  if (reduced) {
    return {
      hidden: { opacity: 0 },
      visible: {
        opacity: 1,
        transition: { duration: MOTION_DURATIONS.reduced },
      },
    };
  }
  return {
    hidden: { opacity: 0, y: distance },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: MOTION_DURATIONS.entrance, ease: MOTION_EASE.out },
    },
  };
}

export function createStaggerContainerVariants(reduced: boolean): Variants {
  return {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduced ? 0 : STAGGER_STEP,
      },
    },
  };
}

export function createPageTransitionVariants(reduced: boolean): Variants {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: {
        opacity: 1,
        transition: { duration: MOTION_DURATIONS.reduced },
      },
      exit: {
        opacity: 0,
        transition: { duration: MOTION_DURATIONS.reduced },
      },
    };
  }
  return {
    initial: { opacity: 0, y: 12 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { duration: MOTION_DURATIONS.page, ease: MOTION_EASE.out },
    },
    exit: {
      opacity: 0,
      y: -8,
      transition: { duration: MOTION_DURATIONS.pageExit, ease: MOTION_EASE.out },
    },
  };
}
