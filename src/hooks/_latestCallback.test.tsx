import { Suspense, startTransition, useState } from 'react';
import { act, render } from '@testing-library/react';
import { useDebouncedCallback } from './useDebouncedCallback';
import { useEventListener } from './useEventListener';
import { useInterval } from './useInterval';
import { useKeyPress } from './useKeyPress';
import { useTimeout } from './useTimeout';

describe('hooks that use the latest callback', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  let debounced: () => void = () => {};
  const press = () =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));

  it.each<[string, (callback: () => void) => void, () => void]>([
    ['useInterval', (callback) => useInterval(callback, 100), () => {}],
    ['useTimeout', (callback) => useTimeout(callback, 100), () => {}],
    [
      'useDebouncedCallback',
      (callback) => {
        debounced = useDebouncedCallback(callback, 100);
      },
      () => debounced(),
    ],
    ['useKeyPress', (callback) => useKeyPress('a', callback), press],
    [
      'useEventListener',
      (callback) => useEventListener('resize', callback),
      () => window.dispatchEvent(new Event('resize')),
    ],
  ])(
    'should not use the one of a render that was not committed: %s',
    (_, useHook, trigger) => {
      const never = new Promise(() => {});
      const seen: string[] = [];
      let open: (id: string) => void = () => {};
      // Suspends for good: the render of "b" is never committed
      function Content({ id }: { id: string }) {
        if (id === 'b') throw never;
        return null;
      }
      function Editor() {
        const [id, setId] = useState('a');
        open = setId;
        useHook(() => seen.push(id));
        return <Content id={id} />;
      }
      render(
        <Suspense fallback="loading">
          <Editor />
        </Suspense>,
      );
      act(() => startTransition(() => open('b')));
      act(() => {
        trigger();
        jest.advanceTimersByTime(100);
      });
      expect(seen).toEqual(['a']);
    },
  );
});
