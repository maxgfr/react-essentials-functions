import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import { useIsFirstRender } from './useIsFirstRender';

describe('useIsFirstRender', () => {
  it('should return true on the first render', () => {
    const { result } = renderHook(() => useIsFirstRender());
    expect(result.current).toBe(true);
  });

  it('should return false on subsequent renders', () => {
    const { result, rerender } = renderHook(() => useIsFirstRender());

    expect(result.current).toBe(true);

    rerender();
    expect(result.current).toBe(false);

    rerender();
    expect(result.current).toBe(false);

    rerender();
    expect(result.current).toBe(false);
  });

  it('should be true until the first commit in Strict Mode', () => {
    const seen: boolean[] = [];
    const { result, rerender } = renderHook(
      () => {
        const isFirst = useIsFirstRender();
        seen.push(isFirst);
        return isFirst;
      },
      { wrapper: StrictMode },
    );
    // Strict Mode renders twice: both are the first render
    expect(seen).toEqual([true, true]);
    rerender();
    expect(result.current).toBe(false);
  });
});
