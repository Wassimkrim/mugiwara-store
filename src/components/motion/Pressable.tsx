import React from 'react';
import { m } from 'motion/react';
import { MOTION_SPRINGS, useAppReducedMotion } from '../../lib/motion';

interface PressableProps {
  children: React.ReactNode;
  className?: string;
  hoverLift?: number;
  tapScale?: number;
}

export default function Pressable({
  children,
  className,
  hoverLift = 0,
  tapScale = 0.97,
}: PressableProps) {
  const reduced = useAppReducedMotion();

  return (
    <m.div
      whileHover={reduced || !hoverLift ? undefined : { y: -hoverLift }}
      whileTap={reduced ? undefined : { scale: tapScale }}
      transition={MOTION_SPRINGS.tap}
      className={className}
    >
      {children}
    </m.div>
  );
}
