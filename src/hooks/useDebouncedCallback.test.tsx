import { StrictMode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { useDebouncedCallback } from './useDebouncedCallback';

describe('useDebouncedCallback', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

  it('should run once after a pause, with the last arguments', () => {
    const callback = jest.fn();
    const { result } = renderHook(() => useDebouncedCallback(callback, 100), {
      wrapper: StrictMode,
    });
    result.current('a');
    wait(99);
    result.current('b');
    wait(99);
    expect(callback).not.toHaveBeenCalled();
    wait(1);
    expect(callback.mock.calls).toEqual([['b']]);
  });

  it('should be stable and use the latest callback', () => {
    const first = jest.fn();
    const second = jest.fn();
    const { result, rerender } = renderHook(
      ({ callback }) => useDebouncedCallback(callback, 100),
      { initialProps: { callback: first } },
    );
    const debounced = result.current;
    debounced();
    rerender({ callback: second });
    expect(result.current).toBe(debounced);
    wait(100);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('should drop the pending call on cancel and on unmount', () => {
    const callback = jest.fn();
    const { result, unmount } = renderHook(() =>
      useDebouncedCallback(callback, 100),
    );
    result.current();
    result.current.cancel();
    wait(200);
    result.current();
    unmount();
    wait(200);
    expect(callback).not.toHaveBeenCalled();
  });
});
