import { useEffect, useState } from 'react';

/**
 * Delays showing a loading skeleton/spinner until `active` stays true
 * for at least `delayMs` (default 150ms), eliminating flash of loading UI
 * on cache hits and fast network responses.
 */
export function useDelayedFlag(active: boolean, delayMs = 150): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [active, delayMs]);

  return active && visible;
}
