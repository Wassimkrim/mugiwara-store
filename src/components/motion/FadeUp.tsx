import React from 'react';
import { motion } from 'motion/react';
import {
  MOTION_DURATIONS,
  MOTION_EASE,
  VIEWPORT_ONCE,
  useAppReducedMotion,
} from '../../lib/motion';

interface FadeUpProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
}

export default function FadeUp({
  children,
  className,
  delay = 0,
  distance = 14,
}: FadeUpProps) {
  const reduced = useAppReducedMotion();

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: distance }}
      whileInView={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{
        duration: reduced ? MOTION_DURATIONS.reduced : MOTION_DURATIONS.entrance,
        delay: reduced ? 0 : delay,
        ease: MOTION_EASE.out,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
