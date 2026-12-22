import { useWebStorage } from './_useWebStorage';

/**
 * Hook that syncs state with sessionStorage.
 * Handles serialization/deserialization automatically with JSON.
 * Falls back gracefully when sessionStorage is unavailable.
 *
 * @param key - The sessionStorage key; its value is read again when it changes
 * @param initialValue - The initial value if nothing is stored
 * @returns A tuple of [storedValue, setValue, removeValue]
 *
 * @example
 * ```tsx
 * const [step, setStep, resetStep] = useSessionStorage('wizard-step', 0);
 *
 * return (
 *   <div>
 *     <p>Current step: {step}</p>
 *     <button onClick={() => setStep(prev => prev + 1)}>Next</button>
 *     <button onClick={resetStep}>Reset</button>
 *   </div>
 * );
 * ```
 */
export function useSessionStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((prev: T) => T)) => void, () => void] {
  return useWebStorage('sessionStorage', key, initialValue);
}
