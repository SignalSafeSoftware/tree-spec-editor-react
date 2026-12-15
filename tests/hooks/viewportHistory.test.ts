// @vitest-environment jsdom
import React from 'react';
import { act, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ReactFlowProvider, useReactFlow } from '@xyflow/react';
import type { EditorTree } from '@signalsafe/tree-spec-editor-core';
import { useEditorHistory } from '../../src/hooks/useEditorHistory';
import { useCanvasGraphState } from '../../src/hooks/useCanvasGraphState';
import { useCanvasViewport } from '../../src/hooks/useCanvasViewport';
import { createViewportSaveSuppression } from '../../src/hooks/viewportSaveSuppression';

it('keeps real history authoritative across viewport provider replacement and later user zoom', async () => {
    vi.useFakeTimers();
    const oldTransition = Promise.withResolvers<boolean>();
    const newTransition = Promise.withResolvers<boolean>();
    const original: EditorTree = { start_node: 'start', nodes: { start: { id: 'start', type: 'prompt', prompt: 'Original', choices: [] } }, transitions: [] };
    let latest: ReturnType<typeof useEditorHistory> | undefined;
    let replaceProvider: (() => void) | undefined;
    let moveEnd: ReturnType<typeof useCanvasGraphState>['onMoveEnd'] | undefined;
    function CanvasState({ tree, onChange, generation }: { tree: EditorTree; onChange: (tree: EditorTree) => void; generation: number }) {
        const base = useReactFlow();
        const rf = React.useMemo(() => ({
            ...base,
            getNode: () => ({ id: 'start', data: {}, position: { x: 10, y: 20 } }),
            setCenter: () => generation === 0 ? oldTransition.promise : newTransition.promise,
        }), [base, generation]);
        const [viewportSaveSuppression] = React.useState(createViewportSaveSuppression);
        const isResizingRef = React.useRef(false);
        const graph = useCanvasGraphState({ tree, onChange, issues: [], issuesByNode: new Map(), readOnly: false, resizeHeightByNodeId: {}, isResizingRef, viewportSaveSuppression });
        useCanvasViewport({ rf, focusNodeId: 'start', contextualZoom: false, viewportSaveSuppression });
        moveEnd = graph.onMoveEnd;
        return null;
    }
    function Owner() {
        const history = useEditorHistory(false);
        const [generation, setGeneration] = React.useState(0);
        latest = history;
        replaceProvider = () => setGeneration(1);
        React.useEffect(() => { history.replaceTreeWithoutHistory(original); }, [history.replaceTreeWithoutHistory]);
        return history.tree ? React.createElement(CanvasState, { tree: history.tree, onChange: history.commitTree, generation }) : null;
    }
    let renderer: ReturnType<typeof render> | undefined;
    try {
        await act(async () => { renderer = render(React.createElement(ReactFlowProvider, null, React.createElement(Owner))); });
        await act(async () => { latest!.commitTree({ ...original, nodes: { start: { ...original.nodes.start, prompt: 'Edited' } }, _meta: {} }); });
        const oldProviderEnd = moveEnd;
        await act(async () => { replaceProvider?.(); await vi.advanceTimersByTimeAsync(1); });
        await act(async () => { oldProviderEnd?.(null, { x: 20, y: 30, zoom: 1 }); });
        await act(async () => { oldTransition.resolve(false); await vi.advanceTimersByTimeAsync(500); });
        await act(async () => { moveEnd?.(null, { x: 40, y: 50, zoom: 1.1 }); });
        await act(async () => { expect(latest!.undo()).toBe(true); });
        expect(latest!.tree!.nodes.start.prompt).toBe('Original');
        await act(async () => { newTransition.resolve(true); await vi.advanceTimersByTimeAsync(500); });
        await act(async () => { moveEnd?.(null, { x: 1, y: 2, zoom: 1.4 }); });
        expect(latest!.tree!._meta?.graph_editor?.viewport).toEqual({ x: 1, y: 2, zoom: 1.4 });
    } finally {
        await act(async () => { renderer?.unmount(); });
        expect(vi.getTimerCount()).toBe(0);
        vi.useRealTimers();
    }
});
