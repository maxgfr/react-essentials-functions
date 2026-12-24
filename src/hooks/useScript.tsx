import { useEffect, useState, useRef } from 'react';

export type UseScriptStatus = 'idle' | 'loading' | 'ready' | 'error';
export type UseScriptOptions = {
  /**
   * Callback called when script is loaded successfully
   */
  onLoad?: () => void;
  /**
   * Callback called when script fails to load
   */
  onError?: () => void;
  /**
   * Whether the script tag may be removed when the component unmounts. A tag
   * added by the hook goes away with its last component, unless one of them
   * asked to keep it
   * @default true
   */
  removeOnUnmount?: boolean;
};

type SharedScript = {
  /** A script element does not tell whether it has loaded: remember it */
  outcome?: 'ready' | 'error';
  /** Number of mounted components that use it */
  users: number;
  /** False when the page added it, or when a component asked to keep it */
  removable: boolean;
};

const sharedScripts = new WeakMap<HTMLScriptElement, SharedScript>();

function share(script: HTMLScriptElement, removable: boolean): SharedScript {
  let shared = sharedScripts.get(script);
  if (!shared) {
    const created: SharedScript = { users: 0, removable };
    // Not removed with the component: the next one needs the outcome
    script.addEventListener('load', () => (created.outcome = 'ready'));
    script.addEventListener('error', () => (created.outcome = 'error'));
    sharedScripts.set(script, created);
    shared = created;
  }
  return shared;
}

function getStatus(
  script: HTMLScriptElement,
  shared: SharedScript,
): 'ready' | 'error' | undefined {
  // Only old versions of Internet Explorer and some loaders set readyState
  const { readyState } = script as unknown as { readyState?: string };
  if (readyState === 'complete' || readyState === 'loaded') {
    return 'ready';
  }
  return shared.outcome;
}

/**
 * Hook to dynamically load external scripts.
 * Returns the loading status of the script.
 *
 * @param url - The URL of the script to load
 * @param options - Optional callbacks and configuration
 * @returns The current status of the script: 'idle' | 'loading' | 'ready' | 'error'
 *
 * @example
 * ```tsx
 * const status = useScript('https://example.com/script.js', {
 *   onLoad: () => console.log('Script loaded'),
 *   onError: () => console.error('Script failed to load'),
 * });
 *
 * if (status === 'loading') return <div>Loading...</div>;
 * if (status === 'error') return <div>Error loading script</div>;
 * ```
 */
export function useScript(
  url: string,
  options: UseScriptOptions = {},
): UseScriptStatus {
  const { onLoad, onError, removeOnUnmount = true } = options;

  const [state, setState] = useState<{ url: string; status: UseScriptStatus }>({
    url,
    status: 'idle',
  });
  const optionsRef = useRef({ onLoad, onError, removeOnUnmount });

  // Keep the options up to date
  useEffect(() => {
    optionsRef.current = { onLoad, onError, removeOnUnmount };
  }, [onLoad, onError, removeOnUnmount]);

  useEffect(() => {
    const setStatus = (status: UseScriptStatus) => setState({ url, status });

    // Find existing script safely (avoid CSS selector injection)
    // The src property is the full URL, whichever way each one is written
    const newScript = document.createElement('script');
    newScript.src = url;
    const existingScript = Array.from(document.querySelectorAll('script')).find(
      (s) => s.src === newScript.src || s.getAttribute('src') === url,
    );

    const script = existingScript ?? newScript;
    const shared = share(script, !existingScript);
    shared.users++;

    const handleLoad = () => {
      setStatus('ready');
      optionsRef.current.onLoad?.();
    };

    const handleError = () => {
      setStatus('error');
      optionsRef.current.onError?.();
    };

    const knownStatus = getStatus(script, shared);
    if (knownStatus) {
      setStatus(knownStatus);
    } else {
      setStatus('loading');
      script.addEventListener('load', handleLoad);
      script.addEventListener('error', handleError);
    }

    if (!existingScript) {
      script.async = true;
      document.body.appendChild(script);
    }

    return () => {
      script.removeEventListener('load', handleLoad);
      script.removeEventListener('error', handleError);

      shared.users--;
      if (!optionsRef.current.removeOnUnmount) {
        shared.removable = false;
      }
      if (shared.removable && shared.users === 0) {
        script.remove();
      }
    };
  }, [url]);

  // The state may still be the one of the previous url
  return state.url === url ? state.status : 'idle';
}
