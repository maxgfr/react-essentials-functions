import { renderHook, act } from '@testing-library/react';
import { useClipboard } from './useClipboard';

describe('useClipboard', () => {
  let writeTextMock: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    writeTextMock = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should initialize with copied false and no error', () => {
    const { result } = renderHook(() => useClipboard());

    expect(result.current.copied).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should copy text to clipboard', async () => {
    const { result } = renderHook(() => useClipboard());

    await act(async () => {
      await result.current.copy('hello');
    });

    expect(writeTextMock).toHaveBeenCalledWith('hello');
    expect(result.current.copied).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('should reset copied state after default delay', async () => {
    const { result } = renderHook(() => useClipboard());

    await act(async () => {
      await result.current.copy('hello');
    });

    expect(result.current.copied).toBe(true);

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(result.current.copied).toBe(false);
  });

  it('should reset copied state after custom delay', async () => {
    const { result } = renderHook(() => useClipboard({ resetDelay: 500 }));

    await act(async () => {
      await result.current.copy('hello');
    });

    expect(result.current.copied).toBe(true);

    act(() => {
      jest.advanceTimersByTime(499);
    });

    expect(result.current.copied).toBe(true);

    act(() => {
      jest.advanceTimersByTime(1);
    });

    expect(result.current.copied).toBe(false);
  });

  it('should handle clipboard write failure', async () => {
    writeTextMock.mockRejectedValue(new Error('Permission denied'));

    const { result } = renderHook(() => useClipboard());

    await act(async () => {
      await result.current.copy('hello');
    });

    expect(result.current.copied).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe('Permission denied');
  });

  it('should handle missing clipboard API', async () => {
    Object.assign(navigator, { clipboard: undefined });

    const { result } = renderHook(() => useClipboard());

    await act(async () => {
      await result.current.copy('hello');
    });

    expect(result.current.copied).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe(
      'Clipboard API is not available',
    );
  });

  it('should clear previous timeout on successive copies', async () => {
    const { result } = renderHook(() => useClipboard({ resetDelay: 1000 }));

    await act(async () => {
      await result.current.copy('first');
    });

    act(() => {
      jest.advanceTimersByTime(800);
    });

    expect(result.current.copied).toBe(true);

    await act(async () => {
      await result.current.copy('second');
    });

    // Should still be copied after 800ms from second copy
    act(() => {
      jest.advanceTimersByTime(800);
    });

    expect(result.current.copied).toBe(true);

    act(() => {
      jest.advanceTimersByTime(200);
    });

    expect(result.current.copied).toBe(false);
  });

  it('should cleanup timeout on unmount', async () => {
    const { result, unmount } = renderHook(() => useClipboard());

    await act(async () => {
      await result.current.copy('hello');
    });

    expect(jest.getTimerCount()).toBe(1);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('should not start a timeout when a copy ends after unmount', async () => {
    const { result, unmount } = renderHook(() => useClipboard());
    await act(async () => {
      const pending = result.current.copy('hello');
      unmount();
      await pending;
    });
    expect(jest.getTimerCount()).toBe(0);
  });

  describe('with copies that settle out of order', () => {
    let settle: { resolve: () => void; reject: (error: Error) => void }[];

    beforeEach(() => {
      settle = [];
      writeTextMock.mockImplementation(
        () =>
          new Promise<void>((resolve, reject) => {
            settle.push({ resolve, reject });
          }),
      );
    });

    const setup = () => {
      const { result } = renderHook(() => useClipboard());
      act(() => {
        void result.current.copy('first');
        void result.current.copy('second');
      });
      return result;
    };

    it('should keep the failure of the latest copy', async () => {
      const result = setup();
      await act(async () => settle[1].reject(new Error('Denied')));
      await act(async () => settle[0].resolve());
      expect(result.current.copied).toBe(false);
      expect(result.current.error?.message).toBe('Denied');
    });

    it('should keep the success of the latest copy', async () => {
      const result = setup();
      await act(async () => settle[1].resolve());
      await act(async () => settle[0].reject(new Error('Denied')));
      expect(result.current.copied).toBe(true);
      expect(result.current.error).toBeNull();
      act(() => {
        jest.advanceTimersByTime(2000);
      });
      expect(result.current.copied).toBe(false);
    });
  });
});
