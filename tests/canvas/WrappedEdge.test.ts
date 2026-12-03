import { GraphEditorCanvasContext } from '../../src/GraphEditorCanvasContext';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Position, type EdgeProps } from 'reactflow';
import { labelLanePath } from '../../src/canvas/labelLanePath';
import { WrappedEdge, type WrappedEdgeData } from '../../src/canvas/WrappedEdge';
import { TestRenderer, act } from '../reactTestRenderer';
vi.mock('reactflow', () => ({
    Position: { Right: 'right', Left: 'left' },
    BaseEdge: (props: object) => React.createElement('path', props),
    EdgeLabelRenderer: ({ children }: { children: React.ReactNode }) => React.createElement('section', null, children),
    getStraightPath: () => ['straight', 100],
    getSmoothStepPath: ({ borderRadius }: { borderRadius: number }) => [`step-${borderRadius}`, 100],
}));
let renderer: TestRenderer.ReactTestRenderer;
afterEach(() => act(() => renderer.unmount()));
it.each([
    ['straight', 'straight'], ['step', 'step-0'], ['smoothstep', 'step-5'],
] as const)('wraps %s labels in their allocated lane', (routeType, path) => {
    const props: EdgeProps<WrappedEdgeData> = { id: 'e', source: 'a', target: 'b', sourceX: 0, sourceY: 20, targetX: 200, targetY: 60, sourcePosition: Position.Right, targetPosition: Position.Left, label: 'Long label', selected: true, data: { routeType, labelWidth: 120, labelOffsetY: 40 } };
    act(() => { renderer = TestRenderer.create(React.createElement(WrappedEdge, props)); });
    expect(renderer.root.findByType('path').props.path).toBe(routeType === 'straight' ? path : labelLanePath({x:0,y:20}, {x:200,y:60},100,routeType === 'step' ? 0 : 5));
    expect(renderer.root.findByType('div').props.style).toEqual({ width: 120, transform: `translate(-50%, -50%) translate(100px, ${routeType === 'straight' ? 40 : 100}px)` });
    expect(renderer.root.findByType('div').props['aria-current']).toBe('true');
});
it('uses the path midpoint and default width without layout data and omits hidden labels', () => {
    const props: EdgeProps<WrappedEdgeData> = { id: 'e', source: 'a', target: 'b', sourceX: 0, sourceY: 20, targetX: 200, targetY: 60, sourcePosition: Position.Right, targetPosition: Position.Left, label: 'Next' };
    act(() => { renderer = TestRenderer.create(React.createElement(WrappedEdge, props)); });
    expect(renderer.root.findByType('div').props.style).toEqual({ width: 200, transform: 'translate(-50%, -50%) translate(100px, 40px)' });
    expect(renderer.root.findByType('div').props['aria-current']).toBeUndefined();
    act(() => renderer.update(React.createElement(WrappedEdge, { ...props, label: undefined })));
    expect(renderer.root.findAllByType('div')).toHaveLength(0);
});

it('selects the associated choice through a keyboard-accessible label button', () => {
    const select = vi.fn();
    const props: EdgeProps<WrappedEdgeData> = { id: 'e', source: 'a', target: 'b', sourceX: 0, sourceY: 20, targetX: 200, targetY: 60, sourcePosition: Position.Right, targetPosition: Position.Left, label: 'Choice', data: {choiceId:'verify'} };
    function WithSelection() {
        const defaults = React.useContext(GraphEditorCanvasContext);
        return React.createElement(GraphEditorCanvasContext.Provider, {value:{...defaults,onSelectChoice:select}}, React.createElement(WrappedEdge,props));
    }
    act(() => { renderer = TestRenderer.create(React.createElement(WithSelection)); });
    const button = renderer.root.findByProps({className:'graph-editor-edge-label-choice'});
    const event = {preventDefault:vi.fn(),stopPropagation:vi.fn()};
    act(() => button.props.onClick(event));
    expect(button.props.href).toBe('#choice-a-verify');
    expect(select).toHaveBeenCalledWith('a','verify');
    expect(event.stopPropagation).toHaveBeenCalledOnce();
});

it.each([true, false])('selects destination links independently of choices (callback %s)', (hasCallback) => {
    const selectNode = vi.fn(), selectChoice = vi.fn();
    const props: EdgeProps<WrappedEdgeData> = { id:'e',source:'a',target:'END',sourceX:0,sourceY:20,targetX:200,targetY:60,sourcePosition:Position.Right,targetPosition:Position.Left,label:'Choice → END',data:{choiceId:'verify',choiceLabel:'Choice',destinationId:'END'} };
    function WithSelection() {
        const defaults = React.useContext(GraphEditorCanvasContext);
        return React.createElement(GraphEditorCanvasContext.Provider,{value:{...defaults,onSelectChoice:selectChoice,...(hasCallback?{onSelectNode:selectNode}:{})}},React.createElement(WrappedEdge,props));
    }
    act(()=>{renderer=TestRenderer.create(React.createElement(WithSelection));});
    const link=renderer.root.findByProps({className:'graph-editor-edge-label-target'});
    const event={preventDefault:vi.fn(),stopPropagation:vi.fn()};
    act(()=>link.props.onClick(event));
    expect(link.props.href).toBe('#node-END');
    expect(link.children).toEqual(['END']);
    expect(renderer.root.findByProps({className:'graph-editor-edge-label-choice'}).children).toEqual(['Choice']);
    expect(selectChoice).not.toHaveBeenCalled();
    expect(selectNode).toHaveBeenCalledTimes(hasCallback?1:0);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(event.stopPropagation).toHaveBeenCalledOnce();
});
