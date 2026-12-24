import { useState, useEffect } from 'react';

function readQuery(query: string): { query: string; matches: boolean } {
  return {
    query,
    matches: typeof window !== 'undefined' && window.matchMedia(query).matches,
  };
}

/**
 * Hook that tracks whether a CSS media query matches.
 * Listens for changes and updates automatically.
 *
 * @param query - The CSS media query string (e.g. '(min-width: 768px)')
 * @returns Whether the media query currently matches
 *
 * @example
 * ```tsx
 * const isMobile = useMediaQuery('(max-width: 767px)');
 * const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
 * const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
 *
 * return isMobile ? <MobileLayout /> : <DesktopLayout />;
 * ```
 */
export function useMediaQuery(query: string): boolean {
  const [stored, setStored] = useState(() => readQuery(query));

  // The answer to another query is not kept, not even for one render
  const answer = stored.query === query ? stored : readQuery(query);
  if (answer !== stored) {
    setStored(answer);
  }

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const mediaQuery = window.matchMedia(query);
    const update = (matches: boolean) =>
      setStored((former) =>
        former.query === query && former.matches === matches
          ? former
          : { query, matches },
      );
    update(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      update(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, [query]);

  return answer.matches;
}
