import { useWebStorage } from './_useWebStorage';

/**
 * Hook that syncs state with localStorage.
 * Handles serialization/deserialization automatically with JSON.
 * Falls back gracefully when localStorage is unavailable.
 *
 * @param key - The localStorage key; its value is read again when it changes
 * @param initialValue - The initial value if nothing is stored
 * @returns A tuple of [storedValue, setValue, removeValue]
 *
 * @example
 * ```tsx
 * const [name, setName, removeName] = useLocalStorage('user-name', '');
 *
 * return (
 *   <input
 *     value={name}
 *     onChange={(e) => setName(e.target.value)}
 *   />
 * );
 * ```
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((prev: T) => T)) => void, () => void] {
  return useWebStorage('localStorage', key, initialValue);
}
