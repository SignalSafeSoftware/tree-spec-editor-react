import { useEffect, useRef } from 'react';
import type { ReactFlowInstance } from '@xyflow/react';

import { END_NODE_ID, GRAPH_SELECTION_KIND, type GraphSelection } from '@signalsafe/tree-spec-editor-core';

export type UseCanvasViewportOptions = {
    rf: ReactFlowInstance;
    focusNodeId?: string | null;
    fitViewNonce?: number;
    contextualZoom?: boolean;
    selected?: GraphSelection;
    suppressViewportSaveRef: { current: boolean };
};

type ViewportTransitionOptions = {
    transition: () => Promise<void>;
    startAfter?: number;
    releaseAfter: number;
    requests: Set<symbol>;
    suppressViewportSaveRef: { current: boolean };
};

/** Hold suppression until both the animation and its minimum settling window finish. */
function scheduleViewportTransition(options: ViewportTransitionOptions): () => void {
    const { transition, startAfter, releaseAfter, requests, suppressViewportSaveRef } = options;
    const request = Symbol('viewport-transition');
    requests.add(request);
    suppressViewportSaveRef.current = true;
    let active = true;
    let settled = false;
    let windowElapsed = false;

    const release = () => {
        if (!active || !settled || !windowElapsed) return;
        active = false;
        requests.delete(request);
        suppressViewportSaveRef.current = requests.size > 0;
    };
    const run = async () => {
        try {
            await transition();
        } catch {
            // Navigation is best effort; a failed transition must still release its lease.
        } finally {
            settled = true;
            release();
        }
    };
    const startId = startAfter === undefined ? undefined : globalThis.setTimeout(() => {
        void run();
    }, startAfter);
    if (startAfter === undefined) void run();
    const releaseId = globalThis.setTimeout(() => {
        windowElapsed = true;
        release();
    }, releaseAfter);

    return () => {
        if (!active) return;
        active = false;
        globalThis.clearTimeout(startId);
        globalThis.clearTimeout(releaseId);
        requests.delete(request);
        suppressViewportSaveRef.current = requests.size > 0;
    };
}

export function useCanvasViewport(options: UseCanvasViewportOptions): void {
    const {
        rf,
        focusNodeId,
        fitViewNonce,
        contextualZoom = true,
        selected,
        suppressViewportSaveRef,
    } = options;

    const viewportRequestsRef = useRef(new Set<symbol>());
    const lastContextualSelectionRef = useRef<string | null>(null);

    useEffect(() => {
        if (!focusNodeId) return;
        return scheduleViewportTransition({
            transition: async () => {
                const node = rf.getNode(focusNodeId);
                if (node) await rf.setCenter(node.position.x + 150, node.position.y + 60, { zoom: 1, duration: 300 });
            },
            releaseAfter: 350,
            requests: viewportRequestsRef.current,
            suppressViewportSaveRef,
        });
    }, [focusNodeId, rf, suppressViewportSaveRef]);

    useEffect(() => {
        if (!fitViewNonce) return;
        return scheduleViewportTransition({
            transition: async () => {
                await rf.fitView({ padding: 0.2, duration: 300 });
            },
            startAfter: 100,
            releaseAfter: 450,
            requests: viewportRequestsRef.current,
            suppressViewportSaveRef,
        });
    }, [fitViewNonce, rf, suppressViewportSaveRef]);

    useEffect(() => {
        if (!contextualZoom || !selected?.id) return;
        if (selected.kind === GRAPH_SELECTION_KIND.EDGE) return;
        if (focusNodeId && selected.kind === GRAPH_SELECTION_KIND.NODE && focusNodeId === selected.id) {
            return;
        }

        const selectionKey = `${selected.kind}:${selected.id}`;
        if (lastContextualSelectionRef.current === selectionKey) return;
        lastContextualSelectionRef.current = selectionKey;

        const nodeIds: string[] = [];
        if (selected.kind === GRAPH_SELECTION_KIND.NODE && selected.id !== END_NODE_ID) {
            nodeIds.push(selected.id);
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
            requests: viewportRequestsRef.current,
            suppressViewportSaveRef,
        });
    }, [contextualZoom, focusNodeId, rf, selected, suppressViewportSaveRef]);
}
