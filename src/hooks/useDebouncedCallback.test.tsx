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

  it('should keep the pending call when the delay changes', () => {
    const callback = jest.fn();
    const { result, rerender, unmount } = renderHook(
      ({ delay }) => useDebouncedCallback(callback, delay),
      { initialProps: { delay: 100 }, wrapper: StrictMode },
    );
    const debounced = result.current;
    debounced('draft');
    rerender({ delay: 200 });
    expect(result.current).toBe(debounced);
    wait(300);
    expect(callback.mock.calls).toEqual([['draft']]);

    debounced('next');
    wait(199);
    expect(callback).toHaveBeenCalledTimes(1);
    wait(1);
    expect(callback).toHaveBeenCalledTimes(2);

    // A pending call is replaced and dropped as usual after a change
    debounced('old');
    rerender({ delay: 50 });
    debounced('new');
    wait(300);
    expect(callback.mock.calls.slice(2)).toEqual([['new']]);
    debounced('late');
    rerender({ delay: 100 });
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});
