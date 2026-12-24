/**
 * @jest-environment node
 */
import { renderToString } from 'react-dom/server';
import { useOnlineStatus } from './useOnlineStatus';

describe('useOnlineStatus on the server', () => {
  it('should be online where navigator has no onLine, as in Node 21+', () => {
    const own = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'Node.js/24' },
      configurable: true,
    });
    const values: unknown[] = [];
    function Probe() {
      values.push(useOnlineStatus());
      return null;
    }
    renderToString(<Probe />);
    if (own) {
      Object.defineProperty(globalThis, 'navigator', own);
    } else {
      delete (globalThis as Record<string, unknown>).navigator;
    }
    expect(values).toEqual([true]);
  });
});
