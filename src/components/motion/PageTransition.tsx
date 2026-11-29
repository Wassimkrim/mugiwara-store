import React from 'react';
import { motion, type TargetAndTransition, type Variants } from 'motion/react';
import {
  MOTION_DURATIONS,
  MOTION_EASE,
  useAppReducedMotion,
} from '../../lib/motion';

export interface PageTransitionMode {
  isPop?: boolean;
  skipOuterEnter?: boolean;
  lowMotionFade?: boolean;
}

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
  mode?: PageTransitionMode;
}

export default function PageTransition({
  children,
  className,
  mode,
}: PageTransitionProps) {
  const reduced = useAppReducedMotion();

  const variants: Variants = {
    initial: (c?: PageTransitionMode): TargetAndTransition => {
      const m = c || mode;
      if (m?.isPop || m?.skipOuterEnter) {
        return { opacity: 1, y: 0 };
      }
      if (reduced || m?.lowMotionFade) {
        return { opacity: 0 };
      }
      return { opacity: 0, y: 12 };
    },
    animate: (c?: PageTransitionMode): TargetAndTransition => {
      const m = c || mode;
      if (m?.isPop || m?.skipOuterEnter) {
        return { opacity: 1, y: 0, transition: { duration: 0 } };
      }
      if (reduced || m?.lowMotionFade) {
        return { opacity: 1, transition: { duration: MOTION_DURATIONS.reduced } };
      }
      return {
        opacity: 1,
        y: 0,
        transition: { duration: MOTION_DURATIONS.page, ease: MOTION_EASE.out },
      };
    },
    exit: (c?: PageTransitionMode): TargetAndTransition => {
      const m = c || mode;
      if (m?.isPop) {
        return { opacity: 1, y: 0, transition: { duration: 0 } };
      }
      if (reduced || m?.lowMotionFade) {
        return { opacity: 0, transition: { duration: MOTION_DURATIONS.reduced } };
      }
      return {
        opacity: 0,
        y: -8,
        transition: { duration: MOTION_DURATIONS.pageExit, ease: MOTION_EASE.out },
      };
    },
  };

  return (
    <motion.div
      custom={mode}
      variants={variants}
      initial={mode?.isPop || mode?.skipOuterEnter ? false : 'initial'}
      animate="animate"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}
