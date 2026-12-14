import React from 'react';
import { resolveGraphViewport } from '@signalsafe/tree-spec-editor-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestRenderer, act } from './reactTestRenderer';

const mounted = vi.hoisted(() => ({ render: vi.fn(), createRoot: vi.fn() }));
vi.mock('react-dom/client', () => ({ createRoot: mounted.createRoot }));
vi.mock('../dist/index.js', () => ({
    default: (props) => React.createElement('documentation-canvas', props),
}));

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe('the installed documentation preview', () => {
    it('mounts the read-only incident graph with the declared viewport and complete terminal paths', async () => {
        const container = {};
        const lookup = vi.fn(() => container);
        vi.stubGlobal('document', { getElementById: lookup });
        mounted.createRoot.mockReturnValue({ render: mounted.render });
        await import('../docs/demo/main.jsx');
        expect(lookup).toHaveBeenCalledExactlyOnceWith('root');
        expect(mounted.createRoot).toHaveBeenCalledExactlyOnceWith(container);
        let renderer;
        act(() => { renderer = TestRenderer.create(mounted.render.mock.calls[0][0]); });
        try {
            expect(renderer.root.findByType('h1').children).toEqual(['Incident response decision tree']);
            const canvas = renderer.root.findByType('documentation-canvas');
            expect(canvas.props.readOnly).toBe(true);
            expect(canvas.props.showMiniMap).toBe(false);
            expect(canvas.props.contextualZoom).toBe(false);
            expect(canvas.props.className).toBe('graph-editor-canvas-root');
            expect(canvas.props.tree.start_node).toBe('triage');
            expect(Object.keys(canvas.props.tree.nodes)).toEqual(['triage', 'investigate', 'recovery']);
            expect(canvas.props.tree.transitions).toHaveLength(5);
            expect(canvas.props.tree.transitions.filter((transition) => transition.toNodeId === 'END').map((transition) => transition.outcome)).toEqual(['compromised', 'at_risk', 'safe']);
            expect(resolveGraphViewport(canvas.props.tree)).toEqual({ x: 36, y: 72, zoom: 0.82 });
            expect(canvas.props.onChange(canvas.props.tree)).toBeUndefined();
        } finally {
            act(() => renderer.unmount());
        }
    });
});
