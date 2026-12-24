import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Options for the useIntersectionObserver hook.
 */
export type UseIntersectionObserverOptions = {
  /** Threshold(s) at which the callback is invoked (0 to 1) */
  threshold?: number | number[];
  /** Element used as the viewport for checking visibility */
  root?: Element | null;
  /** Margin around the root element */
  rootMargin?: string;
  /** If true, stops observing once the element becomes visible */
  freezeOnceVisible?: boolean;
};

/**
 * Return type for the useIntersectionObserver hook.
 */
export type UseIntersectionObserverReturn = {
  /** Callback ref to attach to the element to observe */
  ref: (node: Element | null) => void;
  /** The latest IntersectionObserverEntry, or null */
  entry: IntersectionObserverEntry | null;
  /** Whether the element is currently intersecting */
  isIntersecting: boolean;
};

/**
 * Hook that observes whether a DOM element is visible in the viewport
 * using the IntersectionObserver API.
 * Useful for lazy loading, infinite scroll, and scroll-triggered animations.
 *
 * @param options - Optional IntersectionObserver configuration
 * @returns Object with a callback ref, the observer entry, and isIntersecting boolean
 *
 * @example
 * ```tsx
 * const { ref, isIntersecting } = useIntersectionObserver({
 *   threshold: 0.5,
 *   freezeOnceVisible: true,
 * });
 *
 * return (
 *   <div ref={ref}>
 *     {isIntersecting ? <img src="photo.jpg" /> : <Placeholder />}
 *   </div>
 * );
 * ```
 */
export function useIntersectionObserver(
  options?: UseIntersectionObserverOptions,
): UseIntersectionObserverReturn {
  const {
    threshold = 0,
    root = null,
    rootMargin = '0px',
    freezeOnceVisible = false,
  } = options ?? {};

  const [entry, setEntry] = useState<IntersectionObserverEntry | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const nodeRef = useRef<Element | null>(null);
  const frozenRef = useRef(false);

  // An inline array is a new one on every render: compare its content, or each
  // render would create an observer, whose first entry triggers a new render
  const thresholdRef = useRef(threshold);
  thresholdRef.current = threshold;
  const thresholdKey = String(threshold);

  const cleanup = useCallback(() => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
  }, []);

  const observe = useCallback(() => {
    cleanup();

    if (!freezeOnceVisible) {
      frozenRef.current = false;
    }

    if (
      typeof IntersectionObserver === 'undefined' ||
      !nodeRef.current ||
      frozenRef.current
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        // Entries are queued in order: the last one is the current state, but
        // an element that was visible in between has been seen
        const observerEntry =
          (freezeOnceVisible && entries.find((e) => e.isIntersecting)) ||
          entries[entries.length - 1];
        setEntry(observerEntry);
        if (freezeOnceVisible && observerEntry.isIntersecting) {
          frozenRef.current = true;
          observer.disconnect();
        }
      },
      { threshold: thresholdRef.current, root, rootMargin },
    );

    observer.observe(nodeRef.current);
    observerRef.current = observer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thresholdKey, root, rootMargin, freezeOnceVisible, cleanup]);

  const observeRef = useRef(observe);
  observeRef.current = observe;

  const ref = useCallback(
    (node: Element | null) => {
      nodeRef.current = node;
      observe();
      // The element is gone, and its observer will not say so. With another
      // `observe`, only the options changed: the new ref gets the element next
      if (!node && !frozenRef.current && observeRef.current === observe) {
        setEntry(null);
      }
    },
    [observe],
  );

  useEffect(() => {
    // Strict Mode runs the cleanup, then this effect again, and React 18 does
    // not call the ref again: observe the same node again
    if (!observerRef.current) {
      observeRef.current();
    }
    return cleanup;
  }, [cleanup]);

  const isIntersecting = entry?.isIntersecting ?? false;

  return { ref, entry, isIntersecting };
}
