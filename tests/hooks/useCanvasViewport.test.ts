// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, type RenderResult } from '@testing-library/react';

import { END_NODE_ID, GRAPH_SELECTION_KIND } from '@signalsafe/tree-spec-editor-core';

import { useCanvasViewport, type UseCanvasViewportOptions } from '../../src/hooks/useCanvasViewport';

function Harness({
    options,
}: {
    options: UseCanvasViewportOptions;
}) {
    useCanvasViewport(options);
    return null;
}

function buildRf(overrides: Partial<UseCanvasViewportOptions['rf']> = {}) {
    return {
        getNode: vi.fn(() => ({ position: { x: 10, y: 20 } })),
        setCenter: vi.fn().mockResolvedValue(true),
        fitView: vi.fn().mockResolvedValue(true),
        screenToFlowPosition: vi.fn(),
        ...overrides,
    } as UseCanvasViewportOptions['rf'];
}

async function mountViewport(options: UseCanvasViewportOptions) {
    let root: RenderResult | null = null;
    await act(async () => {
        root = render(React.createElement(Harness, { options }));
    });
    return {
        rerender: async (next: UseCanvasViewportOptions) => {
            await act(async () => {
                root!.rerender(React.createElement(Harness, { options: next }));
            });
        },
        unmount: async () => {
            await act(async () => {
                root?.unmount();
            });
        },
    };
}

describe('useCanvasViewport', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('centers on focusNodeId and swallows setCenter errors', async () => {
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf({
            setCenter: vi.fn(() => {
                throw new Error('setCenter failed');
            }),
        });

        const ctx = await mountViewport({
            rf,
            focusNodeId: 'start',
            suppressViewportSaveRef,
        });

        expect(rf.setCenter).toHaveBeenCalledWith(160, 80, { zoom: 1, duration: 300 });
        await act(async () => {
            vi.advanceTimersByTime(350);
        });
        expect(suppressViewportSaveRef.current).toBe(false);
        await ctx.unmount();
    });

    it('cleans up focus timers on unmount', async () => {
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf();
        const ctx = await mountViewport({
            rf,
            focusNodeId: 'start',
            suppressViewportSaveRef,
        });

        expect(suppressViewportSaveRef.current).toBe(true);
        await ctx.unmount();
        await act(async () => {
            vi.advanceTimersByTime(350);
        });
        expect(suppressViewportSaveRef.current).toBe(false);
    });

    it('fits the view for fitViewNonce and swallows fitView errors', async () => {
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf({
            fitView: vi.fn(() => {
                throw new Error('fitView failed');
            }),
        });

        const ctx = await mountViewport({
            rf,
            fitViewNonce: 1,
            suppressViewportSaveRef,
        });

        await act(async () => {
            vi.advanceTimersByTime(100);
        });
        expect(rf.fitView).toHaveBeenCalledWith({ padding: 0.2, duration: 300 });

        await act(async () => {
            vi.advanceTimersByTime(350);
        });
        expect(suppressViewportSaveRef.current).toBe(false);
        await ctx.unmount();
    });

    it('cleans up fitView timers on unmount before fitView runs', async () => {
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf();
        const ctx = await mountViewport({
            rf,
            fitViewNonce: 1,
            suppressViewportSaveRef,
        });

        await ctx.unmount();
        await act(async () => {
            vi.advanceTimersByTime(200);
        });
        expect(rf.fitView).not.toHaveBeenCalled();
    });

    it('skips contextual zoom for edges, END nodes, and focused selections', async () => {
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf();

        const edgeCtx = await mountViewport({
            rf,
            selected: { kind: GRAPH_SELECTION_KIND.EDGE, id: 't1' },
            suppressViewportSaveRef,
        });
        await act(async () => {
            vi.advanceTimersByTime(300);
        });
        expect(rf.fitView).not.toHaveBeenCalled();
        await edgeCtx.unmount();

        rf.fitView.mockClear();
        const endCtx = await mountViewport({
            rf,
            selected: { kind: GRAPH_SELECTION_KIND.NODE, id: END_NODE_ID },
            suppressViewportSaveRef,
        });
        await act(async () => {
            vi.advanceTimersByTime(300);
        });
        expect(rf.fitView).not.toHaveBeenCalled();
        await endCtx.unmount();

        rf.fitView.mockClear();
        const focusedCtx = await mountViewport({
            rf,
            focusNodeId: 'start',
            selected: { kind: GRAPH_SELECTION_KIND.NODE, id: 'start' },
            suppressViewportSaveRef,
        });
        await act(async () => {
            vi.advanceTimersByTime(300);
        });
        expect(rf.fitView).not.toHaveBeenCalled();
        await focusedCtx.unmount();
    });

    it('contextually fits selected nodes and swallows fitView errors', async () => {
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf({
            fitView: vi.fn(() => {
                throw new Error('contextual fit failed');
            }),
        });

        const ctx = await mountViewport({
            rf,
            selected: { kind: GRAPH_SELECTION_KIND.NODE, id: 'review' },
            suppressViewportSaveRef,
        });

        await act(async () => {
            vi.advanceTimersByTime(0);
        });
        expect(rf.fitView).toHaveBeenCalledWith({
            nodes: [{ id: 'review' }],
            padding: 0.35,
            duration: 250,
            maxZoom: 1.25,
        });

        await act(async () => {
            vi.advanceTimersByTime(300);
        });
        expect(suppressViewportSaveRef.current).toBe(false);
        await ctx.unmount();
    });

    it('does not repeat contextual zoom for the same selection key', async () => {
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf();
        const selected = { kind: GRAPH_SELECTION_KIND.NODE, id: 'review' } as const;

        const ctx = await mountViewport({
            rf,
            selected,
            suppressViewportSaveRef,
        });

        await act(async () => {
            vi.advanceTimersByTime(300);
        });
        expect(rf.fitView).toHaveBeenCalledTimes(1);

        await ctx.rerender({
            rf,
            selected: { ...selected },
            suppressViewportSaveRef,
        });
        await act(async () => {
            vi.advanceTimersByTime(300);
        });
        expect(rf.fitView).toHaveBeenCalledTimes(1);
        await ctx.unmount();
    });

    const transitions = [
        { label: 'focus', request: { focusNodeId: 'start' }, startAfter: 0, releaseAfter: 350 },
        { label: 'explicit fit', request: { fitViewNonce: 1 }, startAfter: 100, releaseAfter: 450 },
        { label: 'contextual fit', request: { selected: { kind: GRAPH_SELECTION_KIND.NODE, id: 'review' } }, startAfter: 0, releaseAfter: 300 },
    ] as const;

    it.each(transitions)('holds $label suppression until a delayed successful operation settles', async ({ request, startAfter, releaseAfter }) => {
        const pending = Promise.withResolvers<boolean>();
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf({ setCenter: vi.fn(() => pending.promise), fitView: vi.fn(() => pending.promise) });
        const ctx = await mountViewport({ rf, ...request, suppressViewportSaveRef });
        await act(async () => { vi.advanceTimersByTime(startAfter + releaseAfter); });
        expect(suppressViewportSaveRef.current).toBe(true);
        await act(async () => { pending.resolve(true); });
        expect(suppressViewportSaveRef.current).toBe(false);
        await ctx.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it.each(transitions)('handles a rejected $label promise and releases suppression after its window', async ({ request, startAfter, releaseAfter }) => {
        const pending = Promise.withResolvers<boolean>();
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf({ setCenter: vi.fn(() => pending.promise), fitView: vi.fn(() => pending.promise) });
        const ctx = await mountViewport({ rf, ...request, suppressViewportSaveRef });
        await act(async () => { vi.advanceTimersByTime(startAfter); });
        await act(async () => { pending.reject(new Error('asynchronous viewport failure')); });
        expect(suppressViewportSaveRef.current).toBe(true);
        await act(async () => { vi.advanceTimersByTime(releaseAfter); });
        expect(suppressViewportSaveRef.current).toBe(false);
        await ctx.unmount();
    });

    it.each(transitions)('cancels a pending $label lease on unmount and ignores late rejection', async ({ request, startAfter, releaseAfter }) => {
        const pending = Promise.withResolvers<boolean>();
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf({ setCenter: vi.fn(() => pending.promise), fitView: vi.fn(() => pending.promise) });
        const ctx = await mountViewport({ rf, ...request, suppressViewportSaveRef });
        await act(async () => { vi.advanceTimersByTime(startAfter); });
        await ctx.unmount();
        expect(suppressViewportSaveRef.current).toBe(false);
        expect(vi.getTimerCount()).toBe(0);
        // A subsequent owner can acquire the same external ref after this hook unmounts.
        suppressViewportSaveRef.current = true;
        await act(async () => {
            pending.reject(new Error('late viewport failure'));
            vi.advanceTimersByTime(releaseAfter);
        });
        expect(suppressViewportSaveRef.current).toBe(true);
    });

    it('retains suppression for overlapping effects and ignores a replaced focus completion', async () => {
        const oldFocus = Promise.withResolvers<boolean>();
        const newFocus = Promise.withResolvers<boolean>();
        const fit = Promise.withResolvers<boolean>();
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf({ setCenter: vi.fn().mockReturnValueOnce(oldFocus.promise).mockReturnValueOnce(newFocus.promise), fitView: vi.fn(() => fit.promise) });
        const ctx = await mountViewport({ rf, focusNodeId: 'start', fitViewNonce: 1, suppressViewportSaveRef });
        await act(async () => { vi.advanceTimersByTime(450); });
        await ctx.rerender({ rf, focusNodeId: 'review', fitViewNonce: 1, suppressViewportSaveRef });
        await act(async () => { oldFocus.resolve(true); });
        expect(suppressViewportSaveRef.current).toBe(true);
        await ctx.rerender({ rf, fitViewNonce: 1, suppressViewportSaveRef });
        expect(suppressViewportSaveRef.current).toBe(true);
        await act(async () => { newFocus.resolve(true); });
        expect(suppressViewportSaveRef.current).toBe(true);
        await act(async () => { fit.resolve(true); });
        expect(suppressViewportSaveRef.current).toBe(false);
        await ctx.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('releases a missing-node focus without starting a transition', async () => {
        const suppressViewportSaveRef = { current: false };
        const rf = buildRf({ getNode: vi.fn().mockReturnValue(undefined) });
        const ctx = await mountViewport({ rf, focusNodeId: 'missing', suppressViewportSaveRef });
        expect(rf.setCenter).not.toHaveBeenCalled();
        await act(async () => { vi.advanceTimersByTime(350); });
        expect(suppressViewportSaveRef.current).toBe(false);
        await ctx.unmount();
    });

});
