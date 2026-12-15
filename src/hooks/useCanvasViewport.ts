import { useEffect } from 'react';
import type { ViewportSaveSuppression } from './viewportSaveSuppression.js';
import type { ReactFlowInstance } from '@xyflow/react';

import { END_NODE_ID, GRAPH_SELECTION_KIND, type GraphSelection } from '@signalsafe/tree-spec-editor-core';

export type UseCanvasViewportOptions = {
    rf: ReactFlowInstance;
    focusNodeId?: string | null;
    fitViewNonce?: number;
    contextualZoom?: boolean;
    selected?: GraphSelection;
    viewportSaveSuppression: ViewportSaveSuppression;
};

type ViewportTransitionOptions = {
    transition: () => Promise<void>;
    startAfter?: number;
    releaseAfter: number;
    viewportSaveSuppression: ViewportSaveSuppression;
};

/** Hold suppression until both the animation and its minimum settling window finish. */
function scheduleViewportTransition(options: ViewportTransitionOptions): () => void {
    const { transition, startAfter, releaseAfter, viewportSaveSuppression } = options;
    const releaseSuppression = viewportSaveSuppression.acquire();
    let active = true;
    let started = false;
    let settled = false;
    let windowElapsed = false;
    let startId: ReturnType<typeof globalThis.setTimeout> | undefined;
    let releaseId: ReturnType<typeof globalThis.setTimeout> | undefined;

    const release = () => {
        if (!active || !settled || !windowElapsed) return;
        active = false;
        unregister();
        releaseSuppression();
    };
    const cancel = () => {
        if (!active) return;
        active = false;
        globalThis.clearTimeout(startId);
        globalThis.clearTimeout(releaseId);
        unregister();
        releaseSuppression();
    };
    const unregister = viewportSaveSuppression.registerCleanup(cancel);
    const run = async () => {
        started = true;
        try {
            await transition();
        } catch {
            // Navigation is best effort; a failed transition must still release its lease.
        } finally {
            settled = true;
            release();
        }
    };
    releaseId = globalThis.setTimeout(() => {
        windowElapsed = true;
        release();
    }, releaseAfter);
    if (startAfter === undefined) void run();
    else startId = globalThis.setTimeout(() => { void run(); }, startAfter);

    return () => {
        // Removing focus/selection does not stop an already-running Flow animation.
        if (!started) cancel();
    };
}

export function useCanvasViewport(options: UseCanvasViewportOptions): void {
    const {
        rf,
        focusNodeId,
        fitViewNonce,
        contextualZoom = true,
        selected,
        viewportSaveSuppression,
    } = options;

    useEffect(() => () => viewportSaveSuppression.dispose(), [viewportSaveSuppression]);

    const selectedKind = selected?.kind;
    const selectedId = selected?.id;

    useEffect(() => {
        if (!focusNodeId) return;
        return scheduleViewportTransition({
            transition: async () => {
                const node = rf.getNode(focusNodeId);
                if (node) await rf.setCenter(node.position.x + 150, node.position.y + 60, { zoom: 1, duration: 300 });
            },
            releaseAfter: 350,
            viewportSaveSuppression,
        });
    }, [focusNodeId, rf, viewportSaveSuppression]);

    useEffect(() => {
        if (!fitViewNonce) return;
        return scheduleViewportTransition({
            transition: async () => {
                await rf.fitView({ padding: 0.2, duration: 300 });
            },
            startAfter: 100,
            releaseAfter: 450,
            viewportSaveSuppression,
        });
    }, [fitViewNonce, rf, viewportSaveSuppression]);

    useEffect(() => {
        if (!contextualZoom || !selectedId) return;
        if (selectedKind === GRAPH_SELECTION_KIND.EDGE) return;
        if (focusNodeId && selectedKind === GRAPH_SELECTION_KIND.NODE && focusNodeId === selectedId) {
            return;
        }

        const nodeIds: string[] = [];
        if (selectedKind === GRAPH_SELECTION_KIND.NODE && selectedId !== END_NODE_ID) {
            nodeIds.push(selectedId);
        }
        if (nodeIds.length === 0) return;

        return scheduleViewportTransition({
            transition: async () => {
                await rf.fitView({
                    nodes: nodeIds.map((nodeId) => ({ id: nodeId })),
                    padding: 0.35,
                    duration: 250,
                    maxZoom: 1.25,
                });
            },
            startAfter: 0,
            releaseAfter: 300,
            viewportSaveSuppression,
        });
    }, [contextualZoom, focusNodeId, rf, selectedKind, selectedId, viewportSaveSuppression]);
}
