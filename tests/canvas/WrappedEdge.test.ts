// @vitest-environment jsdom
import { getByAttributes, getByTag, getAllByTag } from '../domQueries';
import { GraphEditorCanvasContext } from '../../src/GraphEditorCanvasContext';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Position, type Edge, type EdgeProps } from '@xyflow/react';
import { labelLanePath } from '../../src/canvas/labelLanePath';
import { WrappedEdge, type WrappedEdgeData } from '../../src/canvas/WrappedEdge';
import { act, render, fireEvent, createEvent, type RenderResult } from '@testing-library/react';
vi.mock('@xyflow/react', () => ({
    Position: { Right: 'right', Left: 'left' },
    BaseEdge: ({ path }: { path: string }) => React.createElement('svg', null, React.createElement('path', { d: path })),
    EdgeLabelRenderer: ({ children }: { children: React.ReactNode }) => React.createElement('section', null, children),
    getStraightPath: () => ['straight', 100],
    getSmoothStepPath: ({ borderRadius }: { borderRadius: number }) => [`step-${borderRadius}`, 100],
}));
let renderer: RenderResult;
afterEach(() => act(() => renderer.unmount()));
it.each([
    ['straight', 'straight'], ['step', 'step-0'], ['smoothstep', 'step-5'],
] as const)('wraps %s labels in their allocated lane', (routeType, path) => {
    const props: EdgeProps<Edge<WrappedEdgeData>> = { id: 'e', source: 'a', target: 'b', sourceX: 0, sourceY: 20, targetX: 200, targetY: 60, sourcePosition: Position.Right, targetPosition: Position.Left, label: 'Long label', selected: true, data: { routeType, labelWidth: 120, labelOffsetY: 40 } };
    act(() => { renderer = render(React.createElement(WrappedEdge, props)); });
    expect(getByTag(renderer.container, 'path').getAttribute('d')).toBe(routeType === 'straight' ? path : labelLanePath({x:0,y:20}, {x:200,y:60},100,routeType === 'step' ? 0 : 5));
    expect(getByTag(renderer.container, 'div').style.width).toBe('120px');
    expect(getByTag(renderer.container, 'div').style.transform).toBe(`translate(-50%, -50%) translate(100px, ${routeType === 'straight' ? 40 : 100}px)`);
    expect(getByTag(renderer.container, 'div').getAttribute('aria-current')).toBe('true');
});
it('uses the path midpoint and default width without layout data and omits hidden labels', () => {
    const props: EdgeProps<Edge<WrappedEdgeData>> = { id: 'e', source: 'a', target: 'b', sourceX: 0, sourceY: 20, targetX: 200, targetY: 60, sourcePosition: Position.Right, targetPosition: Position.Left, label: 'Next' };
    act(() => { renderer = render(React.createElement(WrappedEdge, props)); });
    expect(getByTag(renderer.container, 'div').style.width).toBe('200px');
    expect(getByTag(renderer.container, 'div').style.transform).toBe('translate(-50%, -50%) translate(100px, 40px)');
    expect(getByTag(renderer.container, 'div').getAttribute('aria-current')).toBeNull();
    act(() => renderer.rerender(React.createElement(WrappedEdge, { ...props, label: undefined })));
    expect(getAllByTag(renderer.container, 'div')).toHaveLength(0);
});

it('selects the associated choice through a keyboard-accessible label button', () => {
    const select = vi.fn();
    const props: EdgeProps<Edge<WrappedEdgeData>> = { id: 'e', source: 'a', target: 'b', sourceX: 0, sourceY: 20, targetX: 200, targetY: 60, sourcePosition: Position.Right, targetPosition: Position.Left, label: 'Choice', data: {choiceId:'verify'} };
    function WithSelection() {
        const defaults = React.useContext(GraphEditorCanvasContext);
        return React.createElement(GraphEditorCanvasContext.Provider, {value:{...defaults,onSelectChoice:select}}, React.createElement(WrappedEdge,props));
    }
    act(() => { renderer = render(React.createElement(WithSelection)); });
    const button = getByAttributes(renderer.container, {className:'graph-editor-edge-label-choice'});
    const event = createEvent.click(button);
    const stopPropagation = vi.spyOn(event, 'stopPropagation');
    act(() => fireEvent(button, event));
    expect(button.getAttribute('href')).toBe('#choice-a-verify');
    expect(select).toHaveBeenCalledWith('a','verify');
    expect(stopPropagation).toHaveBeenCalledOnce();
});

it.each([true, false])('selects destination links independently of choices (callback %s)', (hasCallback) => {
    const selectNode = vi.fn(), selectChoice = vi.fn();
    const props: EdgeProps<Edge<WrappedEdgeData>> = { id:'e',source:'a',target:'END',sourceX:0,sourceY:20,targetX:200,targetY:60,sourcePosition:Position.Right,targetPosition:Position.Left,label:'Choice → END',data:{choiceId:'verify',choiceLabel:'Choice',destinationId:'END'} };
    function WithSelection() {
        const defaults = React.useContext(GraphEditorCanvasContext);
        return React.createElement(GraphEditorCanvasContext.Provider,{value:{...defaults,onSelectChoice:selectChoice,...(hasCallback?{onSelectNode:selectNode}:{})}},React.createElement(WrappedEdge,props));
    }
    act(()=>{renderer=render(React.createElement(WithSelection));});
    const link=getByAttributes(renderer.container, {className:'graph-editor-edge-label-target'});
    const event = createEvent.click(link);
    const preventDefault = vi.spyOn(event, 'preventDefault');
    const stopPropagation = vi.spyOn(event, 'stopPropagation');
    act(()=>fireEvent(link, event));
    expect(link.getAttribute('href')).toBe('#node-END');
    expect(link.textContent).toBe('END');
    expect(getByAttributes(renderer.container, {className:'graph-editor-edge-label-choice'}).textContent).toBe('Choice');
    expect(selectChoice).not.toHaveBeenCalled();
    expect(selectNode).toHaveBeenCalledTimes(hasCallback?1:0);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(stopPropagation).toHaveBeenCalledOnce();
});
