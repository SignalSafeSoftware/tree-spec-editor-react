import { expect, it } from 'vitest';
import { createViewportSaveSuppression } from '../../src/hooks/viewportSaveSuppression';

it('primes each canvas independently and releases only the hydration or transition lease it owns', () => {
    const first = createViewportSaveSuppression();
    const second = createViewportSaveSuppression();
    expect(first.suppressed).toBe(true);
    expect(second.suppressed).toBe(true);
    const releaseFocus = first.acquire();
    const releaseHydration = first.beginHydration();
    releaseHydration();
    expect(first.suppressed).toBe(true);
    const releaseFit = first.acquire();
    releaseFocus();
    releaseFocus();
    expect(first.suppressed).toBe(true);
    releaseFit();
    expect(first.suppressed).toBe(false);
    expect(second.suppressed).toBe(true);
    const releaseNextHydration = first.beginHydration();
    expect(first.suppressed).toBe(true);
    releaseHydration();
    expect(first.suppressed).toBe(true);
    releaseNextHydration();
    expect(first.suppressed).toBe(false);
    second.beginHydration()();
    expect(second.suppressed).toBe(false);
});


it('disposes registered work, guards stale callbacks and re-primes StrictMode hydration atomically', () => {
    const suppression = createViewportSaveSuppression();
    suppression.beginHydration()();
    const releaseOld = suppression.acquire();
    let stopped = 0;
    suppression.registerCleanup(() => { stopped += 1; releaseOld(); });
    const unregisterUnused = suppression.registerCleanup(() => { stopped += 10; });
    unregisterUnused();
    suppression.dispose();
    expect(stopped).toBe(1);
    expect(suppression.suppressed).toBe(true);
    const releaseReplay = suppression.beginHydration();
    releaseOld();
    expect(suppression.suppressed).toBe(true);
    releaseReplay();
    expect(suppression.suppressed).toBe(false);
    suppression.dispose();
    expect(stopped).toBe(1);
    expect(suppression.suppressed).toBe(true);
});
