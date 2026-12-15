// @vitest-environment jsdom
import React from 'react';
import { act, screen } from '@testing-library/react';
import { resolveGraphViewport } from '@signalsafe/tree-spec-editor-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mounted = vi.hoisted(() => ({ canvas: vi.fn(), createRoot: vi.fn(), roots: [] }));
vi.mock('react-dom/client', async (importOriginal) => {
    const original = await importOriginal();
    mounted.createRoot.mockImplementation((container) => {
        const root = original.createRoot(container);
        mounted.roots.push(root);
        return root;
    });
    return { ...original, createRoot: mounted.createRoot };
});
vi.mock('../dist/index.js', () => ({
    default: (props) => {
        mounted.canvas(props);
        return React.createElement('div', { 'data-testid': 'documentation-canvas' });
    },
}));

afterEach(() => vi.clearAllMocks());

describe('the installed documentation preview', () => {
    it('mounts the read-only incident graph with the declared viewport and complete terminal paths', async () => {
        const container = document.createElement('div');
        container.id = 'root';
        document.body.append(container);
        try {
            await act(async () => { await import('../docs/demo/main.jsx'); });
            expect(mounted.createRoot).toHaveBeenCalledExactlyOnceWith(container);
            expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Incident response decision tree');
            expect(screen.getByTestId('documentation-canvas')).toBeDefined();
            const [props] = mounted.canvas.mock.calls.at(-1);
            expect(props.readOnly).toBe(true);
            expect(props.showMiniMap).toBe(false);
            expect(props.contextualZoom).toBe(false);
            expect(props.className).toBe('graph-editor-canvas-root');
            expect(props.tree.start_node).toBe('triage');
            expect(Object.keys(props.tree.nodes)).toEqual(['triage', 'investigate', 'recovery']);
            expect(props.tree.transitions).toHaveLength(5);
            expect(props.tree.transitions.filter((transition) => transition.toNodeId === 'END').map((transition) => transition.outcome)).toEqual(['compromised', 'at_risk', 'safe']);
            expect(resolveGraphViewport(props.tree)).toEqual({ x: 36, y: 72, zoom: 0.82 });
            expect(props.onChange(props.tree)).toBeUndefined();
        } finally {
            act(() => mounted.roots.splice(0).forEach((root) => root.unmount()));
            container.remove();
        }
    });
});
