import React from 'react';
import { motion } from 'motion/react';
import {
  createPageTransitionVariants,
  useAppReducedMotion,
} from '../../lib/motion';

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

export default function PageTransition({
  children,
  className,
}: PageTransitionProps) {
  const reduced = useAppReducedMotion();
  const variants = createPageTransitionVariants(reduced);

  return (
    <motion.div
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}
