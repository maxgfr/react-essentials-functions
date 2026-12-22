import { useState, useEffect, useRef } from 'react';

/**
 * Hook that limits how often a changing value is passed on.
 * The first change after a quiet interval goes through at once, and the last
 * one of a burst always arrives.
 *
 * @param value - The value to throttle
 * @param interval - The minimum time between two updates in milliseconds
 * @returns The throttled value
 *
 * @example
 * ```tsx
 * const [scrollY, setScrollY] = useState(0);
 * const throttledScrollY = useThrottle(scrollY, 200);
 *
 * useEffect(() => {
 *   saveProgress(throttledScrollY); // At most 5 times per second
 * }, [throttledScrollY]);
 * ```
 */
export function useThrottle<T>(value: T, interval: number): T {
  const [throttledValue, setThrottledValue] = useState<T>(() => value);
  const lastUpdateRef = useRef(0);

  useEffect(() => {
    const update = () => {
      lastUpdateRef.current = Date.now();
      setThrottledValue(() => value);
    };

    const remaining = lastUpdateRef.current + interval - Date.now();
    if (remaining <= 0) {
      update();
      return;
    }

    const id = setTimeout(update, remaining);
    return () => clearTimeout(id);
  }, [value, interval]);

  return throttledValue;
}
