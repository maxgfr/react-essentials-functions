import { useEffect, useMemo, useRef } from 'react';

/** Debounced function returned by useDebouncedCallback */
export type DebouncedCallback<Args extends unknown[]> = {
  (...args: Args): void;
  /** Drop the pending call, if any */
  cancel: () => void;
};

/**
 * Hook that returns a function which waits for a pause in its calls before it
 * runs the callback, with the arguments of the last call.
 * A pending call is dropped on unmount.
 *
 * @param callback - The function to run; the latest one is always used
 * @param delay - The pause to wait for in milliseconds; a new delay applies to
 * the next call, and the pending one keeps its own
 * @returns A stable debounced function, with a `cancel` method
 *
 * @example
 * ```tsx
 * const save = useDebouncedCallback((text: string) => saveDraft(text), 500);
 *
 * return <textarea onChange={(e) => save(e.target.value)} />;
 * ```
 */
export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number,
): DebouncedCallback<Args> {
  const callbackRef = useRef(callback);
  const delayRef = useRef(delay);

  // Not during the render: React may drop it, and its callback with it
  useEffect(() => {
    callbackRef.current = callback;
    delayRef.current = delay;
  });

  const debounced = useMemo(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    const cancel = () => clearTimeout(id);
    const run = (...args: Args) => {
      cancel();
      id = setTimeout(() => callbackRef.current(...args), delayRef.current);
    };
    return Object.assign(run, { cancel });
  }, []);

  useEffect(() => debounced.cancel, [debounced]);

  return debounced;
}
