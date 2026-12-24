import { StrictMode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { useScript } from './useScript';

describe('useScript', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    // Clean up any script tags
    const scripts = document.querySelectorAll('script');
    scripts.forEach((script) => script.remove());
  });

  it('should start with loading status', () => {
    const { result } = renderHook(() =>
      useScript('https://example.com/script.js'),
    );
    expect(result.current).toBe('loading');
  });

  it('should create and append script to body', () => {
    renderHook(() => useScript('https://example.com/script.js'));

    const script = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );
    expect(script).toBeInTheDocument();
    expect(script?.async).toBe(true);
  });

  it('should set status to loading when script is added', () => {
    const { result } = renderHook(() =>
      useScript('https://example.com/script.js'),
    );

    expect(result.current).toBe('loading');
  });

  it('should set status to ready on successful load', async () => {
    const { result } = renderHook(() =>
      useScript('https://example.com/script.js'),
    );

    const script = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );

    // Simulate script load
    await act(async () => {
      script?.dispatchEvent(new Event('load'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(result.current).toBe('ready');
  });

  it('should set status to error on load failure', async () => {
    const { result } = renderHook(() =>
      useScript('https://example.com/script.js'),
    );

    const script = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );

    // Simulate script error
    await act(async () => {
      script?.dispatchEvent(new Event('error'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(result.current).toBe('error');
  });

  it('should call onLoad callback when script loads', async () => {
    const onLoad = jest.fn();

    renderHook(() => useScript('https://example.com/script.js', { onLoad }));

    const script = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );

    await act(async () => {
      script?.dispatchEvent(new Event('load'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onLoad).toHaveBeenCalled();
  });

  it('should call onError callback when script fails to load', async () => {
    const onError = jest.fn();

    renderHook(() => useScript('https://example.com/script.js', { onError }));

    const script = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );

    await act(async () => {
      script?.dispatchEvent(new Event('error'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onError).toHaveBeenCalled();
  });

  it('should remove script on unmount when removeOnUnmount is true', () => {
    const { unmount } = renderHook(() =>
      useScript('https://example.com/script.js', { removeOnUnmount: true }),
    );

    const script = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );
    expect(script).toBeInTheDocument();

    unmount();

    const scriptAfterUnmount = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );
    expect(scriptAfterUnmount).not.toBeInTheDocument();
  });

  it('should keep script on unmount when removeOnUnmount is false', () => {
    const { unmount } = renderHook(() =>
      useScript('https://example.com/script.js', { removeOnUnmount: false }),
    );

    const script = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );
    expect(script).toBeInTheDocument();

    unmount();

    const scriptAfterUnmount = document.querySelector(
      'script[src="https://example.com/script.js"]',
    );
    expect(scriptAfterUnmount).toBeInTheDocument();
  });

  it('should detect already loaded script', () => {
    // Pre-add script to DOM
    const script = document.createElement('script');
    script.src = 'https://example.com/script.js';
    script.readyState = 'complete';
    document.body.appendChild(script);

    const { result } = renderHook(() =>
      useScript('https://example.com/script.js'),
    );

    expect(result.current).toBe('ready');
  });
});

describe('useScript with a shared script', () => {
  const url = 'https://example.com/shared.js';
  const fire = (type: string) =>
    act(() => {
      document
        .querySelector(`script[src="${url}"]`)
        ?.dispatchEvent(new Event(type));
    });

  afterEach(() => {
    document.querySelectorAll('script').forEach((script) => script.remove());
  });

  it('should tell every component when the script loads', () => {
    const onLoad = jest.fn();
    const first = renderHook(() => useScript(url));
    const second = renderHook(() => useScript(url, { onLoad }));
    expect(document.querySelectorAll('script')).toHaveLength(1);
    expect(second.result.current).toBe('loading');

    fire('load');
    expect(first.result.current).toBe('ready');
    expect(second.result.current).toBe('ready');
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('should be ready at once for a component mounted after the load', () => {
    renderHook(() => useScript(url));
    fire('load');
    expect(renderHook(() => useScript(url)).result.current).toBe('ready');
  });

  it('should remember the outcome of a script kept after unmount', () => {
    const { unmount } = renderHook(() =>
      useScript(url, { removeOnUnmount: false }),
    );
    unmount();
    fire('error');
    expect(renderHook(() => useScript(url)).result.current).toBe('error');
  });

  it('should not remove a script that it did not add', () => {
    const script = document.createElement('script');
    script.src = url;
    document.body.appendChild(script);
    renderHook(() => useScript(url)).unmount();
    expect(document.body.contains(script)).toBe(true);
  });

  const addToPage = () => {
    const script = document.createElement('script');
    script.src = url;
    document.body.appendChild(script);
    return script;
  };
  const tags = () => document.querySelectorAll('script').length;

  it.each(['load', 'error'])(
    'should remember the %s of a script that the page added',
    (type) => {
      addToPage();
      const first = renderHook(() => useScript(url));
      const status = type === 'load' ? 'ready' : 'error';
      fire(type);
      expect(first.result.current).toBe(status);
      expect(renderHook(() => useScript(url)).result.current).toBe(status);
      first.unmount();
      expect(renderHook(() => useScript(url)).result.current).toBe(status);
    },
  );

  it('should learn the outcome after the component that followed it left', () => {
    addToPage();
    renderHook(() => useScript(url)).unmount();
    fire('load');
    expect(renderHook(() => useScript(url)).result.current).toBe('ready');
  });

  it('should keep the script while another component uses it', () => {
    const creator = renderHook(() => useScript(url));
    const second = renderHook(() => useScript(url));
    creator.unmount();
    expect(tags()).toBe(1);
    fire('load');
    expect(second.result.current).toBe('ready');
    second.unmount();
    expect(tags()).toBe(0);
  });

  it.each([true, false])(
    'should keep the script that one component asks to keep (creator first: %p)',
    (creatorFirst) => {
      const creator = renderHook(() => useScript(url));
      const keeper = renderHook(() =>
        useScript(url, { removeOnUnmount: false }),
      );
      fire('load');
      const order = creatorFirst ? [creator, keeper] : [keeper, creator];
      order.forEach(({ unmount }) => unmount());
      expect(tags()).toBe(1);
      expect(renderHook(() => useScript(url)).result.current).toBe('ready');
      expect(tags()).toBe(1);
    },
  );

  it('should follow the latest removeOnUnmount without a second load', () => {
    const { rerender, unmount } = renderHook(
      ({ removeOnUnmount }) => useScript(url, { removeOnUnmount }),
      { initialProps: { removeOnUnmount: true } },
    );
    const script = document.querySelector('script');
    rerender({ removeOnUnmount: false });
    rerender({ removeOnUnmount: true });
    expect(document.querySelector('script')).toBe(script);
    unmount();
    expect(tags()).toBe(0);
  });

  it('should leave one script in Strict Mode, and none after unmount', () => {
    const { result, unmount } = renderHook(() => useScript(url), {
      wrapper: StrictMode,
    });
    expect(tags()).toBe(1);
    fire('load');
    expect(result.current).toBe('ready');
    unmount();
    expect(tags()).toBe(0);
  });

  it('should not report the outcome of the previous url', () => {
    const seen: string[] = [];
    const { rerender } = renderHook(
      ({ url }) => {
        const status = useScript(url);
        seen.push(`${url} ${status}`);
      },
      { initialProps: { url: 'https://example.com/a.js' } },
    );
    act(() => {
      document.querySelector('script')?.dispatchEvent(new Event('load'));
    });
    expect(seen).toContain('https://example.com/a.js ready');
    rerender({ url: 'https://example.com/b.js' });
    expect(seen).not.toContain('https://example.com/b.js ready');
    expect(seen[seen.length - 1]).toBe('https://example.com/b.js loading');
  });

  it('should share a script asked for by a relative and a full url', () => {
    renderHook(() => useScript(`${location.origin}/sdk.js`));
    renderHook(() => useScript('/sdk.js'));
    expect(document.querySelectorAll('script')).toHaveLength(1);
  });
});
