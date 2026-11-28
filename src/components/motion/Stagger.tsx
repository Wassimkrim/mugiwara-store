import React from 'react';
import { motion } from 'motion/react';
import {
  MAX_STAGGER_ITEMS,
  MOTION_DURATIONS,
  MOTION_EASE,
  STAGGER_STEP,
  VIEWPORT_ONCE,
  useAppReducedMotion,
} from '../../lib/motion';

interface StaggerProps {
  children: React.ReactNode;
  className?: string;
}

export function Stagger({ children, className }: StaggerProps) {
  return <div className={className}>{children}</div>;
}

interface StaggerItemProps {
  children: React.ReactNode;
  index: number;
  className?: string;
  distance?: number;
}

export function StaggerItem({
  children,
  index,
  className,
  distance = 12,
}: StaggerItemProps) {
  const reduced = useAppReducedMotion();
  const beyondLimit = index >= MAX_STAGGER_ITEMS;

  if (beyondLimit) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: distance }}
      whileInView={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{
        duration: reduced ? MOTION_DURATIONS.reduced : MOTION_DURATIONS.entrance,
        delay: reduced ? 0 : index * STAGGER_STEP,
        ease: MOTION_EASE.out,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export default Stagger;
