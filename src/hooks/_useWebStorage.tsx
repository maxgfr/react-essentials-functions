import { useState, useCallback, useRef } from 'react';

function readStorage<T>(
  storageName: 'localStorage' | 'sessionStorage',
  key: string,
  initialValue: T,
): T {
  if (typeof window === 'undefined') {
    return initialValue;
  }
  try {
    const item = window[storageName].getItem(key);
    return item !== null ? (JSON.parse(item) as T) : initialValue;
  } catch {
    return initialValue;
  }
}

/**
 * Shared implementation of useLocalStorage and useSessionStorage.
 *
 * @internal
 */
export function useWebStorage<T>(
  storageName: 'localStorage' | 'sessionStorage',
  key: string,
  initialValue: T,
): [T, (value: T | ((prev: T) => T)) => void, () => void] {
  const initialValueRef = useRef(initialValue);
  initialValueRef.current = initialValue;

  const [stored, setStored] = useState(() => ({
    key,
    value: readStorage(storageName, key, initialValue),
  }));

  // The state belongs to the previous key: read the new one before rendering
  let current = stored;
  if (stored.key !== key) {
    current = { key, value: readStorage(storageName, key, initialValue) };
    setStored(current);
  }

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStored((prev) => {
        const previous =
          prev.key === key
            ? prev.value
            : readStorage(storageName, key, initialValueRef.current);
        const valueToStore =
          value instanceof Function ? value(previous) : value;
        try {
          window[storageName].setItem(key, JSON.stringify(valueToStore));
        } catch {
          // The storage may not be available
        }
        return { key, value: valueToStore };
      });
    },
    [storageName, key],
  );

  const removeValue = useCallback(() => {
    try {
      window[storageName].removeItem(key);
    } catch {
      // The storage may not be available
    }
    setStored({ key, value: initialValue });
  }, [storageName, key, initialValue]);

  return [current.value, setValue, removeValue];
}
