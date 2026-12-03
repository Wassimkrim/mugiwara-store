import React, { forwardRef } from 'react';
import { m, type TargetAndTransition, type Variants } from 'motion/react';
import { useAppReducedMotion } from '../../lib/motion';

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

const PageTransition = forwardRef<HTMLDivElement, PageTransitionProps>(function PageTransition(
  { children, className, mode },
  ref
) {
  const reduced = useAppReducedMotion();

  const variants: Variants = {
    initial: (c?: PageTransitionMode): TargetAndTransition => {
      const mMode = c || mode;
      if (mMode?.isPop || mMode?.skipOuterEnter) {
        return { opacity: 1 };
      }
      return { opacity: 0 };
    },
    animate: (c?: PageTransitionMode): TargetAndTransition => {
      const mMode = c || mode;
      if (mMode?.isPop || mMode?.skipOuterEnter) {
        return { opacity: 1, transition: { duration: 0 } };
      }
      return {
        opacity: 1,
        transition: { duration: reduced ? 0.1 : 0.16, ease: 'easeOut' },
      };
    },
    exit: (c?: PageTransitionMode): TargetAndTransition => {
      const mMode = c || mode;
      if (mMode?.isPop) {
        return { opacity: 1, transition: { duration: 0 } };
      }
      return {
        opacity: 0,
        transition: { duration: reduced ? 0.08 : 0.12, ease: 'easeOut' },
      };
    },
  };

  return (
    <m.div
      ref={ref}
      custom={mode}
      variants={variants}
      initial={mode?.isPop || mode?.skipOuterEnter ? false : 'initial'}
      animate="animate"
      exit="exit"
      className={className ? `w-full ${className}` : 'w-full'}
    >
      {children}
    </m.div>
  );
});

export default PageTransition;
