/** One canvas instance owns every hydration and programmatic navigation lease. */
export type ViewportSaveSuppression = {
    readonly suppressed: boolean;
    acquire: () => () => void;
    beginHydration: () => () => void;
    registerCleanup: (cleanup: () => void) => () => void;
    dispose: () => void;
};

export function createViewportSaveSuppression(): ViewportSaveSuppression {
    const initialHydration = Symbol('initial-hydration');
    const leases = new Set([initialHydration]);
    const cleanups = new Set<() => void>();
    const acquire = () => {
        const lease = Symbol('viewport-save-suppression');
        leases.add(lease);
        return () => { leases.delete(lease); };
    };
    return {
        get suppressed() { return leases.size > 0; },
        acquire,
        beginHydration: () => {
            const release = acquire();
            leases.delete(initialHydration);
            return release;
        },
        registerCleanup: cleanup => {
            cleanups.add(cleanup);
            return () => { cleanups.delete(cleanup); };
        },
        dispose: () => {
            for (const cleanup of cleanups) cleanup();
            cleanups.clear();
            leases.clear();
            // Late callbacks stay suppressed; hydration atomically reactivates StrictMode replay.
            leases.add(initialHydration);
        },
    };
}
