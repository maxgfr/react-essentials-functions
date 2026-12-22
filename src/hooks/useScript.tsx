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
   * Whether to remove the script tag when the component unmounts
   * @default true
   */
  removeOnUnmount?: boolean;
};

// A script element does not tell whether it has loaded: remember it
const settled = new WeakMap<HTMLScriptElement, 'ready' | 'error'>();

function getStatus(script: HTMLScriptElement): 'ready' | 'error' | undefined {
  // Only old versions of Internet Explorer and some loaders set readyState
  const { readyState } = script as unknown as { readyState?: string };
  if (readyState === 'complete' || readyState === 'loaded') {
    return 'ready';
  }
  return settled.get(script);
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

  const [status, setStatus] = useState<UseScriptStatus>('idle');
  const callbacksRef = useRef({ onLoad, onError });

  // Keep callbacks ref updated
  useEffect(() => {
    callbacksRef.current = { onLoad, onError };
  }, [onLoad, onError]);

  useEffect(() => {
    // Find existing script safely (avoid CSS selector injection)
    const existingScript = Array.from(document.querySelectorAll('script')).find(
      (s) => s.src === url || s.getAttribute('src') === url,
    );

    const knownStatus = existingScript && getStatus(existingScript);
    if (knownStatus) {
      setStatus(knownStatus);
      return;
    }

    setStatus('loading');

    const script = existingScript ?? document.createElement('script');

    const handleLoad = () => {
      setStatus('ready');
      callbacksRef.current.onLoad?.();
    };

    const handleError = () => {
      setStatus('error');
      callbacksRef.current.onError?.();
    };

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleError);

    if (!existingScript) {
      script.src = url;
      script.async = true;
      // Not removed with the component: the next one needs the outcome
      script.addEventListener('load', () => settled.set(script, 'ready'));
      script.addEventListener('error', () => settled.set(script, 'error'));
      document.body.appendChild(script);
    }

    return () => {
      script.removeEventListener('load', handleLoad);
      script.removeEventListener('error', handleError);

      if (!existingScript && removeOnUnmount && script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };
  }, [url, removeOnUnmount]);

  return status;
}
