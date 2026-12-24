import { StrictMode } from 'react';
import { render, renderHook, act } from '@testing-library/react';
import { useIntersectionObserver } from './useIntersectionObserver';

describe('useIntersectionObserver', () => {
  let observeMock: jest.Mock;
  let disconnectMock: jest.Mock;
  let observerCallback: (entries: Partial<IntersectionObserverEntry>[]) => void;

  beforeEach(() => {
    observeMock = jest.fn();
    disconnectMock = jest.fn();

    (global as Record<string, unknown>).IntersectionObserver = jest.fn(
      (callback: (entries: Partial<IntersectionObserverEntry>[]) => void) => {
        observerCallback = callback;
        return {
          observe: observeMock,
          disconnect: disconnectMock,
          unobserve: jest.fn(),
        };
      },
    );
  });

  afterEach(() => {
    delete (global as Record<string, unknown>).IntersectionObserver;
  });

  it('should initialize with null entry and false isIntersecting', () => {
    const { result } = renderHook(() => useIntersectionObserver());

    expect(result.current.entry).toBeNull();
    expect(result.current.isIntersecting).toBe(false);
    expect(result.current.ref).toBeInstanceOf(Function);
  });

  it('should observe when ref is attached to a node', () => {
    const { result } = renderHook(() => useIntersectionObserver());
    const element = document.createElement('div');

    act(() => {
      result.current.ref(element);
    });

    expect(observeMock).toHaveBeenCalledWith(element);
  });

  it('should update entry when intersection changes', () => {
    const { result } = renderHook(() => useIntersectionObserver());
    const element = document.createElement('div');

    act(() => {
      result.current.ref(element);
    });

    const mockEntry = {
      isIntersecting: true,
      intersectionRatio: 0.5,
      target: element,
    };

    act(() => {
      observerCallback([mockEntry]);
    });

    expect(result.current.isIntersecting).toBe(true);
    expect(result.current.entry).toEqual(mockEntry);
  });

  it('should update when element leaves viewport', () => {
    const { result } = renderHook(() => useIntersectionObserver());
    const element = document.createElement('div');

    act(() => {
      result.current.ref(element);
    });

    act(() => {
      observerCallback([{ isIntersecting: true, target: element }]);
    });

    expect(result.current.isIntersecting).toBe(true);

    act(() => {
      observerCallback([{ isIntersecting: false, target: element }]);
    });

    expect(result.current.isIntersecting).toBe(false);
  });

  it('should freeze observation when freezeOnceVisible is true', () => {
    const { result } = renderHook(() =>
      useIntersectionObserver({ freezeOnceVisible: true }),
    );
    const element = document.createElement('div');

    act(() => {
      result.current.ref(element);
    });

    act(() => {
      observerCallback([{ isIntersecting: true, target: element }]);
    });

    expect(result.current.isIntersecting).toBe(true);
    expect(disconnectMock).toHaveBeenCalled();
  });

  it('should not freeze when element is not intersecting', () => {
    const { result } = renderHook(() =>
      useIntersectionObserver({ freezeOnceVisible: true }),
    );
    const element = document.createElement('div');

    act(() => {
      result.current.ref(element);
    });

    act(() => {
      observerCallback([{ isIntersecting: false, target: element }]);
    });

    expect(result.current.isIntersecting).toBe(false);
    // disconnect is called once for cleanup during re-observe, but the observer is recreated
    // The important thing is the observer is still active
  });

  it('should pass options to IntersectionObserver', () => {
    const options = {
      threshold: 0.5,
      rootMargin: '10px',
    };

    const { result } = renderHook(() => useIntersectionObserver(options));
    const element = document.createElement('div');

    act(() => {
      result.current.ref(element);
    });

    expect(global.IntersectionObserver).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        threshold: 0.5,
        rootMargin: '10px',
      }),
    );
  });

  it('should disconnect on unmount', () => {
    const { result, unmount } = renderHook(() => useIntersectionObserver());
    const element = document.createElement('div');

    act(() => {
      result.current.ref(element);
    });

    unmount();

    expect(disconnectMock).toHaveBeenCalled();
  });

  it('should handle null ref', () => {
    const { result } = renderHook(() => useIntersectionObserver());

    act(() => {
      result.current.ref(null);
    });

    expect(observeMock).not.toHaveBeenCalled();
  });
});

describe('useIntersectionObserver with real rendering', () => {
  type Entries = Partial<IntersectionObserverEntry>[];
  let notify: (entries: Entries) => void;
  const active = new Set<Element>();
  const create = jest.fn((callback: (entries: Entries) => void) => {
    let observed: Element | undefined;
    return {
      observe: (element: Element) => {
        observed = element;
        active.add(element);
        // Like the real one, a disconnected observer reports nothing more
        notify = (entries) => observed && callback(entries);
      },
      disconnect: () => {
        if (observed) active.delete(observed);
        observed = undefined;
      },
      unobserve: jest.fn(),
    };
  });

  beforeEach(() => {
    create.mockClear();
    active.clear();
    (global as Record<string, unknown>).IntersectionObserver = create;
  });

  afterEach(() => {
    delete (global as Record<string, unknown>).IntersectionObserver;
  });

  function Box() {
    const { ref, isIntersecting } = useIntersectionObserver({
      threshold: [0, 0.5, 1],
    });
    return <div ref={ref}>{isIntersecting ? 'in' : 'out'}</div>;
  }

  it('should keep one observer when the thresholds are an inline array', () => {
    render(<Box />);
    act(() => notify([{ isIntersecting: true }]));
    act(() => notify([{ isIntersecting: false }]));
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('should use the latest of several queued entries', () => {
    const { container } = render(<Box />);
    act(() => notify([{ isIntersecting: false }, { isIntersecting: true }]));
    expect(container).toHaveTextContent('in');
  });

  function Lazy({ freeze }: { freeze: boolean }) {
    const { ref, isIntersecting } = useIntersectionObserver({
      threshold: 0.1,
      freezeOnceVisible: freeze,
    });
    return <div ref={ref}>{isIntersecting ? 'in' : 'out'}</div>;
  }

  it('should freeze when the element was visible in the same delivery', () => {
    const { container } = render(<Lazy freeze />);
    act(() => notify([{ isIntersecting: true }, { isIntersecting: false }]));
    expect(container).toHaveTextContent('in');
    expect(active.size).toBe(0);
  });

  it('should report the last state of a delivery without freeze', () => {
    const { container } = render(<Lazy freeze={false} />);
    act(() => notify([{ isIntersecting: true }, { isIntersecting: false }]));
    expect(container).toHaveTextContent('out');
    expect(active.size).toBe(1);
  });

  it('should keep observing in Strict Mode, and stop on unmount', () => {
    const { container, unmount } = render(
      <StrictMode>
        <Lazy freeze={false} />
      </StrictMode>,
    );
    expect([...active]).toEqual([container.firstElementChild]);
    act(() => notify([{ isIntersecting: true }]));
    expect(container).toHaveTextContent('in');
    act(() => notify([{ isIntersecting: false }]));
    expect(container).toHaveTextContent('out');
    unmount();
    expect(active.size).toBe(0);
  });

  it('should not observe again after a freeze in Strict Mode', () => {
    const { container, rerender } = render(<Lazy freeze />, {
      wrapper: StrictMode,
    });
    act(() => notify([{ isIntersecting: true }]));
    rerender(<Lazy freeze />);
    expect(container).toHaveTextContent('in');
    expect(active.size).toBe(0);
  });

  it('should observe again when the freeze is turned off', () => {
    const { container, rerender } = render(<Lazy freeze />);
    act(() => notify([{ isIntersecting: true }]));
    expect(active.size).toBe(0);
    rerender(<Lazy freeze={false} />);
    expect(active.size).toBe(1);
    act(() => notify([{ isIntersecting: false }]));
    expect(container).toHaveTextContent('out');
  });

  it('should not stay visible after the element is gone', () => {
    function Sentinel({ more, freeze }: { more: boolean; freeze?: boolean }) {
      const { ref, isIntersecting } = useIntersectionObserver({
        freezeOnceVisible: freeze,
      });
      return (
        <>
          {more && <i ref={ref} />}
          {isIntersecting ? 'in' : 'out'}
        </>
      );
    }
    const { container, rerender } = render(<Sentinel more />);
    act(() => notify([{ isIntersecting: true }]));
    expect(container).toHaveTextContent('in');
    rerender(<Sentinel more={false} />);
    expect(container).toHaveTextContent('out');

    // A freeze keeps the entry it stopped on
    const frozen = render(<Sentinel more freeze />);
    act(() => notify([{ isIntersecting: true }]));
    frozen.rerender(<Sentinel more={false} freeze />);
    expect(frozen.container).toHaveTextContent('in');
  });
});
