import { renderHook, act } from '@testing-library/react';
import { useThrottle } from './useThrottle';

describe('useThrottle', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const setup = () =>
    renderHook(({ value }) => useThrottle(value, 100), {
      initialProps: { value: 0 },
    });
  const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

  it('should return the initial value', () => {
    expect(setup().result.current).toBe(0);
  });

  it('should pass on the last value of a burst, once per interval', () => {
    const { result, rerender } = setup();
    const seen = new Set<number>();
    for (let value = 1; value <= 25; value++) {
      wait(10);
      rerender({ value });
      seen.add(result.current);
    }
    wait(100);
    seen.add(result.current);
    // 0 at the start, then one update per 100 ms
    expect(seen.size).toBeLessThanOrEqual(4);
    expect(result.current).toBe(25);
  });

  it('should update at once after a quiet interval', () => {
    const { result, rerender } = setup();
    wait(150);
    rerender({ value: 1 });
    expect(result.current).toBe(1);
  });

  it('should drop the pending update on unmount', () => {
    const { rerender, unmount } = setup();
    rerender({ value: 1 });
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('should pass a function on without calling it', () => {
    const first = jest.fn(() => 'executed');
    const second = jest.fn(() => 'executed');
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 100),
      { initialProps: { value: first } },
    );
    expect(result.current).toBe(first);
    rerender({ value: second });
    wait(100);
    expect(result.current).toBe(second);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });
});
