import { StrictMode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { useLocalStorage } from './useLocalStorage';
import { useSessionStorage } from './useSessionStorage';

describe.each([
  ['useLocalStorage', useLocalStorage, window.localStorage],
  ['useSessionStorage', useSessionStorage, window.sessionStorage],
] as const)('%s', (_name, useStorage, storage) => {
  type User = { name: string; saved?: boolean };
  const read = (key: string) => JSON.parse(storage.getItem(key) ?? 'null');

  beforeEach(() => storage.clear());
  afterEach(() => jest.restoreAllMocks());

  const setupUsers = () =>
    renderHook(({ id, name }) => useStorage<User>(id, { name }), {
      initialProps: { id: 'A', name: 'Alice' },
    });

  it('should keep the default of its key in a setter called later', () => {
    const { result, rerender } = setupUsers();
    const [, setAlice] = result.current;
    rerender({ id: 'B', name: 'Bob' });
    act(() => setAlice((prev) => ({ ...prev, saved: true })));

    expect(read('A')).toEqual({ name: 'Alice', saved: true });
    expect(read('B')).toBeNull();
    expect(result.current[0]).toEqual({ name: 'Bob' });
  });

  it('should leave the state of the current key alone', () => {
    // Nothing can be written: the state is the only copy
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    const { result, rerender } = setupUsers();
    const [, setAlice, removeAlice] = result.current;
    rerender({ id: 'B', name: 'Bob' });
    act(() => result.current[1]({ name: 'Bobby' }));
    act(() => setAlice({ name: 'Alicia' }));
    act(() => removeAlice());
    expect(result.current[0]).toEqual({ name: 'Bobby' });
  });

  it('should update the current value from the setter of an earlier visit', () => {
    const { result, rerender } = setupUsers();
    const [, setAlice, removeAlice] = result.current;
    rerender({ id: 'B', name: 'Bob' });
    rerender({ id: 'A', name: 'Alice' });
    act(() => result.current[1]({ name: 'Alicia' }));
    act(() => setAlice((prev) => ({ ...prev, saved: true })));
    expect(result.current[0]).toEqual({ name: 'Alicia', saved: true });
    act(() => removeAlice());
    expect(result.current[0]).toEqual({ name: 'Alice' });
    expect(read('A')).toBeNull();
  });

  it.each([undefined, StrictMode])(
    'should let the last call of a batch win (wrapper: %p)',
    (wrapper) => {
      const { result } = renderHook(() => useStorage('key', ''), { wrapper });
      act(() => {
        const [, set, remove] = result.current;
        set('one');
        set('two');
        remove();
      });
      expect(result.current[0]).toBe('');
      expect(storage.getItem('key')).toBeNull();

      act(() => {
        const [, set, remove] = result.current;
        remove();
        set((prev) => `${prev}a`);
        set((prev) => `${prev}b`);
      });
      expect(result.current[0]).toBe('ab');
      expect(read('key')).toBe('ab');
    },
  );

  it('should save every call made just before an unmount', () => {
    const { result, unmount } = renderHook(() => useStorage('key', ''));
    act(() => {
      result.current[1]('one');
      result.current[1]('two');
      unmount();
    });
    expect(read('key')).toBe('two');
  });

  it('should run an updater once', () => {
    const { result } = renderHook(() => useStorage('count', 0), {
      wrapper: StrictMode,
    });
    let calls = 0;
    act(() =>
      result.current[1]((prev) => {
        calls++;
        return prev + 1;
      }),
    );
    expect(calls).toBe(1);
    expect(result.current[0]).toBe(1);
  });

  it('should return the same functions with an inline default', () => {
    const { result, rerender } = setupUsers();
    const [, set, remove] = result.current;
    rerender({ id: 'A', name: 'Alice' });
    expect(result.current[1]).toBe(set);
    expect(result.current[2]).toBe(remove);
  });
});
