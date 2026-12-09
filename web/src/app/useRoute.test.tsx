// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { createAppRegistry } from '@core/categories';
import { useRoute } from './useRoute';

afterEach(() => { cleanup(); vi.restoreAllMocks(); history.replaceState(null, '', '/'); });

let api: ReturnType<typeof useRoute>;
function Probe() { api = useRoute(createAppRegistry()); return null; }
const setScrollY = (y: number) => Object.defineProperty(window, 'scrollY', { configurable: true, value: y });

describe('useRoute scroll restore', () => {
  it('remembers the position on navigate, opens the new page at the top, restores it on Back', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    history.replaceState(null, '', '/calculators');
    render(<Probe />);
    setScrollY(640);
    act(() => api.navigate('calc-split'));
    expect(location.pathname).toBe('/calc-split');
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0 });

    // The previous entry now carries its scroll position; Back (popstate) restores it.
    setScrollY(0);
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: { scroll: 640 } })); });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 640 });
  });

  it('setItem keeps the remembered position (opening an entry does not wipe history.state)', () => {
    history.replaceState({ scroll: 320 }, '', '/food');
    render(<Probe />);
    act(() => api.setItem('x'));
    expect(history.state).toEqual({ scroll: 320 });
    expect(location.search).toBe('?item=x');
  });

  it('popstate without a saved position does not scroll', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    render(<Probe />);
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: null })); });
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
