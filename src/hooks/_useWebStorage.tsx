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

  // The latest value and default of each key, for the functions below: a
  // component may call the ones of a previous key, or several in one batch
  const latestRef = useRef({ ...current, initialValue });
  if (latestRef.current.key !== key) {
    latestRef.current = { ...current, initialValue };
  }
  latestRef.current.initialValue = initialValue;
  const own = latestRef.current;

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      const latest = latestRef.current;
      const previous =
        latest.key === key
          ? latest.value
          : readStorage(storageName, key, own.initialValue);
      const valueToStore = value instanceof Function ? value(previous) : value;
      if (latest.key === key) {
        latest.value = valueToStore;
      }
      // Not in the state updater: React may run it after a later removal
      try {
        window[storageName].setItem(key, JSON.stringify(valueToStore));
      } catch {
        // The storage may not be available
      }
      setStored((prev) =>
        prev.key === key ? { key, value: valueToStore } : prev,
      );
    },
    [storageName, key, own],
  );

  const removeValue = useCallback(() => {
    const latest = latestRef.current.key === key ? latestRef.current : own;
    const defaultValue = latest.initialValue;
    latest.value = defaultValue;
    try {
      window[storageName].removeItem(key);
    } catch {
      // The storage may not be available
    }
    setStored((prev) =>
      prev.key === key ? { key, value: defaultValue } : prev,
    );
  }, [storageName, key, own]);

  return [current.value, setValue, removeValue];
}
