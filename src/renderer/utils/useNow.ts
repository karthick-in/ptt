import { useEffect, useState } from 'react';

/**
 * Returns epoch ms ticking every 500ms only when `enabled` is true.
 */
export function useNow(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [enabled]);

  return now;
}
