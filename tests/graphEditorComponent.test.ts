// @vitest-environment jsdom
import { getByAttributes, getAllByAttributes, getAllByTag, filterElements, getMatchingElement, hasDirectText } from './domQueries';
import { useGraphEditorCanvas } from '../src/GraphEditorCanvasContext';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, fireEvent, type RenderResult } from '@testing-library/react';
import TreeSpecGraphEditor from '../src/TreeSpecGraphEditor';
import { useEditorHistory } from '../src/hooks/useEditorHistory';
import { NodeChangeset, EdgeChangeset } from '@xyflow/react';
import { END_NODE_ID, DEFAULT_GRAPH_NODE_WIDTH, GRAPH_SELECTION_KIND, type EditorTree, type GraphEditorIssue } from '@signalsafe/tree-spec-editor-core';
import {
    CANVAS_CLASS,
    CANVAS_NODE_SELECTED_CLASS,
    CHOICE_DRAG_HANDLE_CLASS,
    CHOICE_DROP_APPEND_CLASS,
    CHOICE_DROP_TARGET_CLASS,
} from '../src/canvas/constants';
import { EDITOR_CANVAS_ROOT } from '../src/ui/editorClasses';
import { collectBootstrapViolations } from './bootstrapClassDenylist';

const reactFlowState = {
    latestProps: null as any,
    getNode: vi.fn(),
    setCenter: vi.fn(),
    fitView: vi.fn(),
    screenToFlowPosition: vi.fn(({ x, y }: { x: number; y: number }) => ({ x: x - 140, y: y - 70 })),
    setNodes: null as null | ((value: any) => void),
    setEdges: null as null | ((value: any) => void),
    initialNodesTransform: null as null | ((nodes: any[]) => any[]),
    initialEdgesTransform: null as null | ((edges: any[]) => any[]),
};

vi.mock('@xyflow/react', async (importOriginal) => {
    const { NodeChangeset, EdgeChangeset } = await importOriginal<typeof import('@xyflow/react')>();
    function MockReactFlow(props: any, ref: React.ForwardedRef<HTMLDivElement>) {
        reactFlowState.latestProps = props;
        return React.createElement(
            'div',
            {
                'data-testid': 'reactflow',
                role: 'application',
                'aria-label': props['aria-label'],
                ref,
                tabIndex: props.tabIndex,
                onKeyDown: props.onKeyDown,
            },
            [
                React.createElement('button', {
                    key: 'pane',
                    type: 'button',
                    'data-testid': 'pane',
                    onClick: () => props.onPaneClick?.(),
                }),
                ...(props.nodes ?? []).map((node: any) => {
                    const NodeType = props.nodeTypes?.[node.type];
                    return React.createElement(
                        'div',
                        {
                            key: `node-${node.id}`,
                            type: 'button',
                            'data-testid': `node-${node.id}`,
                            className: 'react-flow__node',
                            'data-id': node.id,
                            tabIndex: 0,
                            onContextMenu: (event: React.MouseEvent) => props.onNodeContextMenu(event, node),
                            'data-selected': String(Boolean(node.selected)),
                            onClick: (event?: { target?: unknown }) =>
                                props.onNodeClick?.({ target: event?.target ?? null }, node),
                        },
                        NodeType ? React.createElement(NodeType, { data: node.data, id: node.id, selected: node.selected }) : node.id
                    );
                }),
                ...(props.edges ?? []).map((edge: any) =>
                    React.createElement(
                        'button',
                        {
                            key: `edge-${edge.id}`,
                            type: 'button',
                            'data-testid': `edge-${edge.id}`,
                            'data-selected': String(Boolean(edge.selected)),
                            'data-stroke-dasharray': String(edge.style?.strokeDasharray ?? ''),
                            onClick: () => props.onEdgeClick?.({}, edge),
                        },
                        String(edge.label ?? '')
                    )
                ),
                props.children,
            ]
        );
    }

    return {
        NodeChangeset,
        EdgeChangeset,
        ReactFlow: React.forwardRef(MockReactFlow),
        Background: () => React.createElement('div', { 'data-testid': 'background' }),
        Controls: () => React.createElement('div', { 'data-testid': 'controls' }),
        Handle: (props: any) =>
            React.createElement('span', {
                'data-testid': `handle-${props.type}-${props.id ?? 'default'}`,
            }),
        MiniMap: (props: { pannable?: boolean; ariaLabel?: string }) =>
            React.createElement('div', {
                'data-testid': 'minimap',
                'data-pannable': String(Boolean(props.pannable)),
                'aria-label': props.ariaLabel,
            }),
        Position: { Left: 'left', Right: 'right' },
        ConnectionMode: { Strict: 'strict', Loose: 'loose' },
        MarkerType: { ArrowClosed: 'arrowclosed' },
        NodeToolbar: ({ children }: { children?: React.ReactNode }) =>
            React.createElement('div', { 'data-testid': 'node-toolbar' }, children),
        NodeResizer: (props: {
            onResize?: () => void;
            onResizeStart?: (event: unknown, params: { width: number; height: number }) => void;
            onResizeEnd?: (event: unknown, params: { width: number; height: number }) => void;
        }) =>
            React.createElement('button', {
                type: 'button',
                'data-testid': 'node-resizer',
                onPointerDown: () => props.onResizeStart?.({}, { width: 300, height: 150 }),
                onClick: () => {
                    props.onResizeStart?.({}, { width: 300, height: 150 });
                    props.onResize?.();
                    props.onResizeEnd?.({}, { width: 320, height: 160 });
                },
            }),
        ReactFlowProvider: ({ children }: { children: React.ReactNode }) =>
            React.createElement('div', { 'data-testid': 'provider' }, children),
        addEdge: (edge: any, edges: any[]) => [...edges, edge],
        useNodesState: (initial: any[]) => {
            const [nodes, setNodes] = React.useState(() =>
                reactFlowState.initialNodesTransform ? reactFlowState.initialNodesTransform(initial) : initial
            );
            reactFlowState.setNodes = setNodes;
            const onNodesChange = (changes: NodeChangeset) => {
                setNodes((prev) => changes.applyTo(prev));
            };
            return [nodes, setNodes, onNodesChange];
        },
        useEdgesState: (initial: any[]) => {
            const [edges, setEdges] = React.useState(() =>
                reactFlowState.initialEdgesTransform ? reactFlowState.initialEdgesTransform(initial) : initial
            );
            reactFlowState.setEdges = setEdges;
            const onEdgesChange = (changes: EdgeChangeset) => {
                setEdges((prev) => changes.applyTo(prev));
            };
            return [edges, setEdges, onEdgesChange];
        },
        useReactFlow: () => ({
            getNode: reactFlowState.getNode,
            setCenter: reactFlowState.setCenter,
            fitView: reactFlowState.fitView,
            screenToFlowPosition: reactFlowState.screenToFlowPosition,
        }),
        useUpdateNodeInternals: () => vi.fn(),
    };
});

function createTree(): EditorTree {
    return {
        start_node: 'start',
        nodes: {
            start: {
                id: 'start',
                type: 'prompt',
                prompt: 'Review the message',
                choices: [
                    { id: 'c1', label: 'Investigate' },
                    { id: 'c2', label: 'Escalate' },
                ],
                position: { x: 10, y: 20 },
            },
            review: {
                id: 'review',
                type: 'info',
                prompt: '',
                choices: [],
                position: { x: 200, y: 50 },
            },
        },
        transitions: [
            { id: 't1', fromNodeId: 'start', fromChoiceId: 'c1', toNodeId: 'review' },
            { id: 't2', fromNodeId: 'start', fromChoiceId: 'c2', toNodeId: END_NODE_ID, outcome: 'safe' },
        ],
    };
}

function createIssues(): GraphEditorIssue[] {
    return [
        { severity: 'error', message: 'Bad transition', node_id: 'start', choice_id: 'c1' },
        { severity: 'warning', message: 'Needs review', node_id: 'start', choice_id: 'c2' },
        { severity: 'info', message: 'FYI', node_id: 'review' },
    ];
}

async function flushMicrotasks() {
    await act(async () => {
        await Promise.resolve();
    });
}

let renderer: RenderResult | null = null;

beforeEach(() => {
    reactFlowState.latestProps = null;
    reactFlowState.getNode.mockReset();
    reactFlowState.setCenter.mockReset();
    reactFlowState.fitView.mockReset();
    reactFlowState.setNodes = null;
    reactFlowState.setEdges = null;
    reactFlowState.initialNodesTransform = null;
    reactFlowState.initialEdgesTransform = null;
});

afterEach(() => {
    renderer?.unmount();
    renderer = null;
    vi.useRealTimers();
});

describe('TreeSpecGraphEditor', () => {
    it('renders node cards, END, badges, and selected edges', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    issues: createIssues(),
                    onChange: vi.fn(),
                    selected: { kind: 'edge', id: 't2' },
                })
            );
        });

        const root = renderer!.container;
        expect(getByAttributes(root, { 'data-testid': 'provider' })).toBeTruthy();
        expect(getByAttributes(root, { 'data-testid': 'reactflow' })).toBeTruthy();
        expect(getByAttributes(root, { 'data-testid': 'minimap' })).toBeTruthy();
        expect(getByAttributes(root, { 'data-testid': 'minimap' }).getAttribute('data-pannable')).toBe('true');
        expect(getByAttributes(root, { title: '1 errors, 1 warnings, 0 info' })).toBeTruthy();
        expect(getByAttributes(root, { title: '0 errors, 0 warnings, 1 info' })).toBeTruthy();
        expect(getByAttributes(root, { 'data-testid': 'edge-t1' }).getAttribute('data-stroke-dasharray')).toBe('6 4');
        expect(getByAttributes(root, { 'data-testid': 'edge-t2' }).getAttribute('data-selected')).toBe('true');
        expect(filterElements(root, (node) => node.tagName.toLowerCase() === 'em' && hasDirectText(node, '(empty prompt)'))).toHaveLength(1);
        expect(filterElements(root, (node) => node.tagName.toLowerCase() === 'em' && hasDirectText(node, 'No choices'))).toHaveLength(1);
        expect(filterElements(root, (node) => node.tagName.toLowerCase() === 'div' && hasDirectText(node, 'END')).length).toBeGreaterThan(0);
    });

    it('applies default graph-editor canvas hooks when className is omitted', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                }),
            );
        });

        const canvasRoot = getMatchingElement(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.classList.contains(CANVAS_CLASS),
        );
        const className = canvasRoot.getAttribute('class') ?? '';
        expect(className).toContain(EDITOR_CANVAS_ROOT);
        expect(className).toContain(CANVAS_CLASS);
        expect(collectBootstrapViolations(renderer!.container)).toEqual([]);
    });

    it('merges a host className with the canvas hook without Bootstrap classes', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    className: 'host-canvas-shell',
                }),
            );
        });

        const canvasRoot = getMatchingElement(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.classList.contains(CANVAS_CLASS),
        );
        const className = canvasRoot.getAttribute('class') ?? '';
        expect(className).toContain(CANVAS_CLASS);
        expect(className).toContain('host-canvas-shell');
        expect(collectBootstrapViolations(renderer!.container)).toEqual([]);
    });

    it('renders warning-only nodes with the warning border class', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    issues: [{ severity: 'warning', message: 'Needs review', node_id: 'start', choice_id: 'c2' }],
                    onChange: vi.fn(),
                })
            );
        });

        const warningCards = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-canvas-node--border-warning')
        );

        expect(warningCards.length).toBeGreaterThan(0);
    });

    it('highlights a focused choice instead of the whole node card', async () => {
        const tree = createTree();
        const onChoiceSelect = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                    focusChoiceId: 'c2',
                    onChoiceSelect,
                }),
            );
        });

        const nodeCard = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-canvas-node') &&
                node.className.includes('graph-editor-canvas__selected'),
        );
        expect(nodeCard).toHaveLength(0);

        const focusedChoice = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-canvas-choice-selected') &&
                node.className.includes('graph-editor-canvas__selected'),
        );
        expect(focusedChoice).toHaveLength(1);

        const choiceButtons = getAllByTag(focusedChoice[0], 'button');
        const selectButton = choiceButtons.find(
            (btn) =>
                typeof btn.className === 'string' &&
                btn.className.includes('graph-editor-choice-row-selectable'),
        );
        expect(selectButton).toBeDefined();

        await act(async () => {
            fireEvent.click(selectButton!, { stopPropagation: vi.fn() });
        });
        expect(onChoiceSelect).toHaveBeenCalledWith('start', 'c2');
    });

    it('does not call onSelect when a choice row is clicked and onChoiceSelect is provided', async () => {
        const onSelect = vi.fn();
        const onChoiceSelect = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                    onSelect,
                    onChoiceSelect,
                }),
            );
        });

        const choiceButton = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'button' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-choice-row-selectable'),
        );
        expect(choiceButton.length).toBeGreaterThan(0);

        onSelect.mockClear();
        const choiceTarget = {
            closest: (selector: string) => (selector === '.graph-editor-choice-row' ? choiceTarget : null),
        };
        await act(async () => {
            fireEvent.click(choiceButton[0]);
            reactFlowState.latestProps.onNodeClick?.({ target: choiceTarget }, { id: 'start' });
        });

        expect(onChoiceSelect).toHaveBeenCalled();
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('handles missing optional graph data branches', async () => {
        const tree = createTree();
        tree.nodes.start = {
            ...tree.nodes.start,
            position: undefined,
        } as unknown as EditorTree['nodes'][string];
        tree.nodes.review = {
            ...tree.nodes.review,
            choices: undefined,
        } as unknown as EditorTree['nodes'][string];
        tree.transitions = [
            {
                id: 'edge-without-choice',
                fromNodeId: 'missing-node',
                fromChoiceId: 'fallback-choice',
                toNodeId: END_NODE_ID,
            } as unknown as EditorTree['transitions'][number],
        ];

        reactFlowState.initialEdgesTransform = (edges) =>
            edges.map((edge) => ({
                ...edge,
                sourceHandle: undefined,
                style: { stroke: 'blue' },
            }));

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    issues: [
                        { severity: 'warning', message: 'Missing node id' },
                        { severity: 'warning', message: 'Missing choice id', node_id: 'start' },
                    ] as GraphEditorIssue[],
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                })
            );
        });

        const root = renderer!.container;
        expect(getByAttributes(root, { 'data-testid': 'node-start' }).getAttribute('data-selected')).toBe('true');
        expect(getByAttributes(root, { 'data-testid': 'edge-edge-without-choice' }).getAttribute('data-stroke-dasharray')).toBe('');
        expect(filterElements(root, (node) => node.tagName.toLowerCase() === 'em' && hasDirectText(node, 'No choices'))).toHaveLength(1);
        expect(getByAttributes(root, { 'data-testid': 'edge-edge-without-choice' }).textContent).toContain(
            'fallback-choice  →  END'
        );
    });

    it('constrains default node width to 280px and wraps long prompt text', async () => {
        const longPrompt =
            'Account Recovery: SIM Swap Warning — You are prompted to reset a password urgently. What should you check first?';
        const tree = createTree();
        tree.nodes.start = {
            ...tree.nodes.start,
            prompt: longPrompt,
            choices: [
                {
                    id: 'c1',
                    label: 'Go through the official portal (typed URL) instead of clicking email links',
                },
                { id: 'c2', label: 'Escalate' },
            ],
        };

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    onChange: vi.fn(),
                }),
            );
        });

        const startNode = reactFlowState.latestProps.nodes.find((n: { id: string }) => n.id === 'start');
        expect(startNode?.style?.width).toBe(DEFAULT_GRAPH_NODE_WIDTH);

        const promptCards = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-node-text-wrap') &&
                hasDirectText(node, longPrompt),
        );
        expect(promptCards).toHaveLength(1);

        const card = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-canvas-node') &&
                node.style?.width === '100%',
        );
        expect(card.length).toBeGreaterThan(0);
    });

    it('applies text-truncate when textWrap is truncate', async () => {
        const longPrompt = 'This is a very long prompt that should be truncated with an ellipsis on the canvas';
        const tree = createTree();
        tree.nodes.start = {
            ...tree.nodes.start,
            prompt: longPrompt,
            render_hints: { editor: { textWrap: 'truncate' } },
        };

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    onChange: vi.fn(),
                }),
            );
        });

        const truncatedPrompt = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-node-text-truncate') &&
                hasDirectText(node, longPrompt),
        );
        expect(truncatedPrompt).toHaveLength(1);
    });

    it('restores END position and viewport from _meta.graph_editor', async () => {
        const tree = createTree();
        tree._meta = {
            graph_editor: {
                end_position: { x: 1200, y: 300 },
                viewport: { x: -50, y: 25, zoom: 0.75 },
            },
        };

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    onChange: vi.fn(),
                }),
            );
        });

        const endNode = reactFlowState.latestProps.nodes.find((n: { id: string }) => n.id === END_NODE_ID);
        expect(endNode?.position).toEqual({ x: 1200, y: 300 });
        expect(reactFlowState.latestProps.defaultViewport).toEqual({ x: -50, y: 25, zoom: 0.75 });
    });

    it('applies a highlight background class to the selected node card', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    issues: [],
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'review' },
                }),
            );
        });

        const startBtn = getByAttributes(renderer!.container, { 'data-testid': 'node-review' });
        const highlighted = filterElements(startBtn,
            (n) =>
                n.tagName.toLowerCase() === 'div' &&
                typeof n.className === 'string' &&
                n.className.includes('graph-editor-canvas__selected'),
        );
        expect(highlighted.length).toBeGreaterThan(0);
    });

    it('merges issue styling into existing edge styles', async () => {
        reactFlowState.initialEdgesTransform = (edges) =>
            edges.map((edge) =>
                edge.id === 't1'
                    ? {
                          ...edge,
                          style: { stroke: 'blue' },
                      }
                    : edge
            );

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    issues: createIssues(),
                    onChange: vi.fn(),
                })
            );
        });

        expect(getByAttributes(renderer!.container, { 'data-testid': 'edge-t1' }).getAttribute('data-stroke-dasharray')).toBe('6 4');
    });

    it('supports node and edge selection callbacks and optional minimap hiding', async () => {
        const onSelect = vi.fn();
        const issues = createIssues();
        issues.push({ message: 'No severity provided', node_id: 'start' } as GraphEditorIssue);

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    issues,
                    onChange: vi.fn(),
                    onSelect,
                    showMiniMap: false,
                })
            );
        });

        const root = renderer!.container;
        expect(getAllByAttributes(root, { 'data-testid': 'minimap' })).toHaveLength(0);

        await act(async () => {
            fireEvent.click(getByAttributes(root, { 'data-testid': 'node-start' }));
            fireEvent.click(getByAttributes(root, { 'data-testid': 'edge-t1' }));
        });

        expect(onSelect).toHaveBeenNthCalledWith(1, { kind: 'node', id: 'start' });
        expect(onSelect).toHaveBeenNthCalledWith(2, { kind: 'edge', id: 't1' });
    });

    it('clears selection when the canvas pane is clicked', async () => {
        const onSelect = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    onSelect,
                }),
            );
        });

        await act(async () => {
            fireEvent.click(getByAttributes(renderer!.container, { 'data-testid': 'pane' }));
        });

        expect(onSelect).toHaveBeenCalledWith({ kind: null, id: null });
    });

    it('contextually fits the viewport when a node is selected', async () => {
        vi.useFakeTimers();
        reactFlowState.fitView.mockClear();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                }),
            );
        });

        await act(async () => {
            vi.advanceTimersByTime(300);
        });

        expect(reactFlowState.fitView).toHaveBeenCalledWith(
            expect.objectContaining({ padding: 0.35, maxZoom: 1.25 }),
        );
        vi.useRealTimers();
    });

    it('does not contextually fit the viewport when an edge is selected', async () => {
        vi.useFakeTimers();
        reactFlowState.fitView.mockClear();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'edge', id: 't1' },
                }),
            );
        });

        await act(async () => {
            vi.advanceTimersByTime(300);
        });

        expect(reactFlowState.fitView).not.toHaveBeenCalled();
        vi.useRealTimers();
    });

    it('focuses and fits the graph when requested and swallows reactflow errors', async () => {
        vi.useFakeTimers();
        reactFlowState.getNode.mockReturnValueOnce({ position: { x: 10, y: 20 } });
        reactFlowState.getNode.mockImplementationOnce(() => {
            throw new Error('focus failed');
        });
        reactFlowState.fitView.mockImplementationOnce(() => undefined);
        reactFlowState.fitView.mockImplementationOnce(() => {
            throw new Error('fit failed');
        });

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    focusNodeId: 'start',
                    fitViewNonce: 1,
                })
            );
        });

        expect(reactFlowState.setCenter).toHaveBeenCalledWith(160, 80, { zoom: 1, duration: 300 });

        await act(async () => {
            vi.advanceTimersByTime(100);
        });
        expect(reactFlowState.fitView).toHaveBeenCalledWith({ padding: 0.2, duration: 300 });

        await act(async () => {
            renderer!.rerender(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    focusNodeId: 'start',
                    fitViewNonce: 2,
                })
            );
        });

        await act(async () => {
            vi.advanceTimersByTime(100);
        });
        expect(reactFlowState.fitView).toHaveBeenCalledTimes(2);

        reactFlowState.getNode.mockReturnValueOnce(null);
        await act(async () => {
            renderer!.rerender(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    focusNodeId: 'start',
                    fitViewNonce: 3,
                })
            );
        });
    });

    it('creates transitions from connections and ignores incomplete connections', async () => {
        const onChange = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                })
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onConnect({
                source: 'start',
                target: END_NODE_ID,
                sourceHandle: 'choice:c2',
            });
        });
        expect(onChange.mock.calls[0][0].transitions.at(-1)).toMatchObject({
            fromNodeId: 'start',
            fromChoiceId: 'c2',
            toNodeId: END_NODE_ID,
            outcome: 'safe',
        });

        onChange.mockClear();
        await act(async () => {
            reactFlowState.latestProps.onConnect({
                source: 'start',
                target: 'review',
                sourceHandle: 'plain-choice',
            });
        });
        expect(onChange).not.toHaveBeenCalled();

        onChange.mockClear();
        await act(async () => {
            reactFlowState.latestProps.onConnect({
                source: 'start',
                target: 'review',
            });
        });
        expect(onChange).not.toHaveBeenCalled();
    });

    it('replaces an existing transition when reconnecting the same choice handle', async () => {
        const onChange = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                }),
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onConnect({
                source: 'start',
                target: END_NODE_ID,
                sourceHandle: 'choice:c1',
            });
        });

        const nextTree = onChange.mock.calls[0][0];
        expect(nextTree.transitions.filter((t: { fromChoiceId: string }) => t.fromChoiceId === 'c1')).toHaveLength(1);
        expect(nextTree.transitions.find((t: { fromChoiceId: string }) => t.fromChoiceId === 'c1')?.toNodeId).toBe(
            END_NODE_ID,
        );
    });

    it('validates connections, reconnects targets, and deletes edges through callbacks', async () => {
        const onChange = vi.fn();
        const tree = createTree();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    onChange,
                }),
            );
        });

        expect(
            reactFlowState.latestProps.isValidConnection({
                source: 'start',
                target: 'missing-node',
                sourceHandle: 'choice:c1',
            }),
        ).toBe(false);
        expect(reactFlowState.latestProps.connectionMode).toBe('strict');

        onChange.mockClear();
        await act(async () => {
            reactFlowState.latestProps.onReconnect(
                { id: 't1', source: 'start', sourceHandle: 'choice:c1', target: 'review' },
                { source: 'start', target: END_NODE_ID, targetHandle: 'in' },
            );
        });
        expect(onChange.mock.calls[0][0].transitions[0]).toMatchObject({
            id: 't1',
            toNodeId: END_NODE_ID,
            outcome: 'at_risk',
        });

        onChange.mockClear();
        await act(async () => {
            reactFlowState.latestProps.onEdgesDelete([{ id: 't1' }]);
        });
        expect(onChange.mock.calls[0][0].transitions).toHaveLength(1);
        expect(onChange.mock.calls[0][0].transitions[0]?.id).toBe('t2');
    });

    it('commits node and edge changes while skipping selection-only updates', async () => {
        const onChange = vi.fn();
        reactFlowState.initialEdgesTransform = (edges) =>
            edges.map((edge) =>
                edge.id === 't1'
                    ? {
                          ...edge,
                          id: undefined,
                      }
                    : edge
            );

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                })
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onNodesChange(new NodeChangeset([{ id: 'start', type: 'select', selected: true }]));
            reactFlowState.latestProps.onNodesChange(new NodeChangeset([{ id: 'start', type: 'dimensions', dimensions: { width: 420, height: 240 } }]));
            reactFlowState.latestProps.onNodesChange(new NodeChangeset([
                { id: 'start', type: 'position', position: { x: 110, y: 210 }, dragging: true },
            ]));
        });
        await flushMicrotasks();
        expect(onChange).not.toHaveBeenCalled();

        await act(async () => {
            reactFlowState.latestProps.onNodeDragStart();
            reactFlowState.latestProps.onNodesChange(new NodeChangeset([
                { id: 'start', type: 'position', position: { x: 120, y: 220 }, dragging: false },
            ]));
        });
        await flushMicrotasks();
        expect(onChange).not.toHaveBeenCalled();

        await act(async () => {
            reactFlowState.latestProps.onNodeDragStop();
        });
        expect(onChange.mock.calls[0][0].nodes.start.position).toEqual({ x: 120, y: 220 });
        expect(onChange.mock.calls[0][0].nodes.start.render_hints?.editor?.width).toBeUndefined();
        expect(onChange.mock.calls[0][0].nodes.start.render_hints?.editor?.height).toBeUndefined();
        expect(onChange.mock.calls[0][0].transitions[0].id).toBeTruthy();

        onChange.mockClear();
        await act(async () => {
            reactFlowState.setNodes?.((prev: any[]) => [
                ...prev,
                {
                    id: 'ghost',
                    type: 'promptNode',
                    position: { x: 300, y: 400 },
                    data: {
                        node: {
                            id: 'ghost',
                            type: 'prompt',
                            prompt: 'Ghost',
                            choices: [],
                            position: { x: 300, y: 400 },
                        },
                        isStart: false,
                        issuesTotal: 0,
                        issuesErrors: 0,
                        issuesWarnings: 0,
                        issuesInfo: 0,
                    },
                },
            ]);
            reactFlowState.latestProps.onNodesChange(new NodeChangeset([
                { id: 'start', type: 'position', position: { x: 140, y: 240 }, dragging: false },
            ]));
            reactFlowState.latestProps.onEdgesChange(new EdgeChangeset([{ id: 't1', type: 'select', selected: true }]));
        });
        await flushMicrotasks();
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0][0].nodes.start.position).toEqual({ x: 140, y: 240 });

        onChange.mockClear();
        await act(async () => {
            reactFlowState.latestProps.onEdgesChange(new EdgeChangeset([{ id: 't1', type: 'remove' }]));
        });
        await flushMicrotasks();
        expect(onChange.mock.calls[0][0].transitions).toHaveLength(1);
        expect(onChange.mock.calls[0][0].transitions[0]).toMatchObject({
            fromNodeId: 'start',
            fromChoiceId: 'c2',
            toNodeId: END_NODE_ID,
            outcome: 'safe',
        });
        expect(onChange.mock.calls[0][0].transitions[0].id).not.toBe('');
    });

    it('marks locked nodes as not draggable', async () => {
        const base = createTree();
        const tree: EditorTree = {
            ...base,
            nodes: {
                ...base.nodes,
                start: {
                    ...base.nodes.start!,
                    render_hints: { editor: { locked: true } },
                },
            },
        };

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    issues: [],
                    onChange: vi.fn(),
                }),
            );
        });

        const startNode = reactFlowState.latestProps.nodes.find((n: { id: string }) => n.id === 'start');
        expect(startNode?.draggable).toBe(false);
    });

    it('applies theme render hints to the node card', async () => {
        const base = createTree();
        const tree: EditorTree = {
            ...base,
            nodes: {
                ...base.nodes,
                review: {
                    ...base.nodes.review!,
                    render_hints: {
                        editor: { backgroundColor: '#abcdef', foregroundColor: '#123456' },
                    },
                },
            },
        };

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    issues: [],
                    colorMode: 'dark',
                    onChange: vi.fn(),
                }),
            );
        });

        expect(reactFlowState.latestProps.forceColorMode).toBe('dark');
        const reviewBtn = getByAttributes(renderer!.container, { 'data-testid': 'node-review' });
        const styled = filterElements(reviewBtn,
            (n) =>
                n.tagName.toLowerCase() === 'div' &&
                n.style?.backgroundColor === 'rgb(171, 205, 239)' &&
                n.style?.color === 'rgb(18, 52, 86)',
        );
        expect(styled.length).toBeGreaterThan(0);
    });

    it('uses a dedicated drag handle and wires canvas context-menu callbacks', async () => {
        const onDuplicateNode = vi.fn();
        const onDeleteNode = vi.fn();
        const onAutoLayout = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    onDuplicateNode,
                    onDeleteNode,
                    onAutoLayout,
                }),
            );
        });

        const startNode = reactFlowState.latestProps.nodes.find((node: { id: string }) => node.id === 'start');
        expect(startNode?.dragHandle).toBe('.graph-editor-drag-handle');
        expect(typeof reactFlowState.latestProps.onNodeContextMenu).toBe('function');
        expect(typeof reactFlowState.latestProps.onPaneContextMenu).toBe('function');

        await act(async () => {
            reactFlowState.latestProps.onNodeContextMenu(
                { preventDefault: vi.fn(), clientX: 10, clientY: 20 },
                { id: 'start' },
            );
        });
        expect(getAllByAttributes(renderer!.container, { role: 'menu' }).length).toBeGreaterThan(0);

        await act(async () => {
            reactFlowState.latestProps.onPaneContextMenu({
                preventDefault: vi.fn(),
                clientX: 40,
                clientY: 50,
            });
        });
        expect(getAllByAttributes(renderer!.container, { role: 'menu' }).length).toBeGreaterThan(0);
    });

    it('persists node resize dimensions through onChange', async () => {
        const onChange = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                    selected: { kind: 'node', id: 'start' },
                }),
            );
        });

        const resizer = getAllByAttributes(renderer!.container, { 'data-testid': 'node-resizer' });
        expect(resizer.length).toBeGreaterThan(0);

        onChange.mockClear();
        await act(async () => {
            fireEvent.click(resizer[0]);
        });

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0][0].nodes.start.render_hints?.editor?.width).toBe(320);
        expect(onChange.mock.calls[0][0].nodes.start.render_hints?.editor?.height).toBe(160);
    });

    it('spawns a node when a connection is dropped on the pane', async () => {
        const onChange = vi.fn();
        const onSelect = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                    onSelect,
                }),
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onConnectStart({}, { nodeId: 'start', handleId: 'choice:c1', handleType: 'source' });
        });

        onChange.mockClear();
        class FakePaneElement {
            classList = {
                contains: (value: string) => value === 'react-flow__pane',
            };
        }
        await act(async () => {
            reactFlowState.latestProps.onConnectEnd({
                clientX: 400,
                clientY: 300,
                target: new FakePaneElement(),
            });
        });

        expect(reactFlowState.screenToFlowPosition).toHaveBeenCalledWith({ x: 400, y: 300 });
        expect(onChange).toHaveBeenCalledTimes(1);
        const nextTree = onChange.mock.calls[0][0];
        expect(Object.keys(nextTree.nodes).length).toBeGreaterThan(2);
        expect(onSelect).toHaveBeenCalled();
    });

    it('falls back to onSelect when onChoiceSelect is not provided', async () => {
        const onSelect = vi.fn();
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                    onSelect,
                }),
            );
        });

        const choiceRow = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'button' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-choice-row-selectable'),
        );
        expect(choiceRow.length).toBeGreaterThan(0);

        await act(async () => {
            fireEvent.click(choiceRow[0], { stopPropagation: vi.fn() });
        });
        expect(onSelect).toHaveBeenCalledWith({ kind: GRAPH_SELECTION_KIND.NODE, id: 'start' });
    });

    it('invokes context menu actions for duplicate and auto layout', async () => {
        const onDuplicateNode = vi.fn();
        const onAutoLayout = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    onDuplicateNode,
                    onDeleteNode: vi.fn(),
                    onAutoLayout,
                }),
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onNodeContextMenu(
                { preventDefault: vi.fn(), clientX: 12, clientY: 24 },
                { id: 'start' },
            );
        });

        const duplicateItem = filterElements(renderer!.container,
            (node) => node.tagName.toLowerCase() === 'button' && node.textContent === 'Duplicate node',
        );
        expect(duplicateItem).toHaveLength(1);
        await act(async () => {
            fireEvent.click(duplicateItem[0]);
        });
        expect(onDuplicateNode).toHaveBeenCalledWith('start');

        await act(async () => {
            reactFlowState.latestProps.onPaneContextMenu({
                preventDefault: vi.fn(),
                clientX: 40,
                clientY: 50,
            });
        });
        const layoutItem = filterElements(renderer!.container,
            (node) => node.tagName.toLowerCase() === 'button' && node.textContent === 'Auto layout',
        );
        await act(async () => {
            fireEvent.click(layoutItem[0]);
        });
        expect(onAutoLayout).toHaveBeenCalled();
    });

    it('navigates available node actions and restores focus on Escape, Tab and deletion', () => {
        const onDeleteNode = vi.fn();
        const props = { tree: createTree(), onChange: vi.fn(), onDuplicateNode: vi.fn(), onDeleteNode };
        renderer = render(React.createElement(TreeSpecGraphEditor, props));
        const node = renderer.getByTestId('node-start');
        const canvas = renderer.getByRole('application', { name: 'Tree editor canvas' });
        node.focus();
        fireEvent.keyDown(node, { key: 'F10', shiftKey: true });
        const [duplicate, remove] = renderer.getAllByRole('menuitem');
        expect(document.activeElement).toBe(duplicate);
        const menu = renderer.getByRole('menu', { name: 'Node actions' });
        expect(fireEvent.keyDown(menu, { key: 'End' })).toBe(true);
        expect(document.activeElement).toBe(duplicate);
        for (const [key, current, expected] of [
            ['ArrowUp', duplicate, remove], ['ArrowDown', remove, duplicate],
            ['End', duplicate, remove], ['Home', remove, duplicate],
        ] as const) {
            fireEvent.keyDown(current, { key });
            expect(document.activeElement).toBe(expected);
        }
        remove.setAttribute('disabled', '');
        fireEvent.keyDown(duplicate, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(duplicate);
        fireEvent.keyDown(duplicate, { key: 'Escape' });
        expect(document.activeElement).toBe(node);
        expect(renderer.queryByRole('menu')).toBeNull();

        fireEvent.contextMenu(node);
        fireEvent.keyDown(renderer.getByRole('menuitem', { name: 'Duplicate node' }), { key: 'Tab' });
        expect(renderer.queryByRole('menu')).toBeNull();
        fireEvent.keyDown(node, { key: 'ContextMenu' });
        fireEvent.click(renderer.getByRole('menuitem', { name: 'Delete node' }));
        expect(onDeleteNode).toHaveBeenCalledWith('start');
        expect(document.activeElement).toBe(canvas);
    });

    it('closes stale menus and leaves unrelated keyboard targets and read-only nodes alone', () => {
        const props = { tree: createTree(), onChange: vi.fn(), onDeleteNode: vi.fn(), onAutoLayout: vi.fn() };
        renderer = render(React.createElement(TreeSpecGraphEditor, props));
        const canvas = renderer.getByRole('application', { name: 'Tree editor canvas' });
        const node = renderer.getByTestId('node-review');
        const edge = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        canvas.append(edge);
        expect(fireEvent.keyDown(edge, { key: 'ContextMenu' })).toBe(true);
        edge.remove();
        fireEvent.keyDown(renderer.getByTestId('pane'), { key: 'ContextMenu' });
        expect(renderer.queryByRole('menu')).toBeNull();
        fireEvent.keyDown(canvas, { key: 'ContextMenu' });
        const layout = renderer.getByRole('menuitem', { name: 'Auto layout' });
        expect(document.activeElement).toBe(layout);
        fireEvent.keyDown(layout, { key: 'Escape' });
        expect(document.activeElement).toBe(canvas);
        fireEvent.contextMenu(node);
        expect(document.activeElement).toBe(renderer.getByRole('menuitem', { name: 'Delete node' }));
        renderer.rerender(React.createElement(TreeSpecGraphEditor, { ...props, readOnly: true }));
        expect(renderer.queryByRole('menu')).toBeNull();
        fireEvent.keyDown(node, { key: 'ContextMenu' });
        renderer.rerender(React.createElement(TreeSpecGraphEditor, props));
        expect(renderer.queryByRole('menu')).toBeNull();
        fireEvent.contextMenu(node);
        const tree = { ...props.tree, nodes: { start: props.tree.nodes.start }, transitions: [] };
        renderer.rerender(React.createElement(TreeSpecGraphEditor, { ...props, tree }));
        expect(renderer.queryByRole('menu')).toBeNull();
        expect(document.activeElement).toBe(canvas);
    });

    it('closes the context menu on Escape and outside pointer down', async () => {
        try {
            await act(async () => {
                renderer = render(
                    React.createElement(TreeSpecGraphEditor, {
                        tree: createTree(),
                        onChange: vi.fn(),
                        onDuplicateNode: vi.fn(),
                        onDeleteNode: vi.fn(),
                    }),
                );
            });

            await act(async () => {
                reactFlowState.latestProps.onNodeContextMenu(
                    { preventDefault: vi.fn(), clientX: 12, clientY: 24 },
                    { id: 'start' },
                );
            });

            let menuItems = filterElements(renderer!.container,
                (node) => node.tagName.toLowerCase() === 'button' && node.textContent === 'Duplicate node',
            );
            expect(menuItems).toHaveLength(1);

            await act(async () => {
                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            });

            menuItems = filterElements(renderer!.container,
                (node) => node.tagName.toLowerCase() === 'button' && node.textContent === 'Duplicate node',
            );
            expect(menuItems).toHaveLength(0);

            await act(async () => {
                reactFlowState.latestProps.onNodeContextMenu(
                    { preventDefault: vi.fn(), clientX: 20, clientY: 30 },
                    { id: 'start' },
                );
            });
            menuItems = filterElements(renderer!.container,
                (node) => node.tagName.toLowerCase() === 'button' && node.textContent === 'Duplicate node',
            );
            expect(menuItems).toHaveLength(1);

            await act(async () => {
                document.dispatchEvent(new Event('pointerdown'));
            });
            menuItems = filterElements(renderer!.container,
                (node) => node.tagName.toLowerCase() === 'button' && node.textContent === 'Duplicate node',
            );
            expect(menuItems).toHaveLength(0);
        } finally {
            renderer?.unmount();
        }
    });

    it('ignores onConnectEnd when the drop target is not the pane', async () => {
        const onChange = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                }),
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onConnectStart({}, { nodeId: 'start', handleId: 'choice:c1', handleType: 'source' });
        });

        onChange.mockClear();
        class FakeNonPaneElement {
            classList = {
                contains: () => false,
            };
        }
        await act(async () => {
            reactFlowState.latestProps.onConnectEnd({
                clientX: 400,
                clientY: 300,
                target: new FakeNonPaneElement(),
            });
        });

        expect(onChange).not.toHaveBeenCalled();
    });

    it('clears pending connect when connect start lacks node or handle', async () => {
        const onChange = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                }),
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onConnectStart({}, { nodeId: null, handleId: 'choice:c1', handleType: 'source' });
        });

        class FakePaneElement {
            classList = {
                contains: (value: string) => value === 'react-flow__pane',
            };
        }
        await act(async () => {
            reactFlowState.latestProps.onConnectEnd({
                clientX: 400,
                clientY: 300,
                target: new FakePaneElement(),
            });
        });

        expect(onChange).not.toHaveBeenCalled();
    });

    it('skips pane drop when the editor is read-only', async () => {
        const onChange = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                    readOnly: true,
                }),
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onConnectStart({}, { nodeId: 'start', handleId: 'choice:c1', handleType: 'source' });
        });

        class FakePaneElement {
            classList = {
                contains: (value: string) => value === 'react-flow__pane',
            };
        }
        await act(async () => {
            reactFlowState.latestProps.onConnectEnd({
                clientX: 400,
                clientY: 300,
                target: new FakePaneElement(),
            });
        });

        expect(onChange).not.toHaveBeenCalled();
    });

    it('supports choice drag-and-drop reorder handlers', async () => {
        const onRepositionChoice = vi.fn();
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                    onRepositionChoice,
                }),
            );
        });

        const dragHandle = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'button' &&
                node.getAttribute('aria-label') === 'Drag choice' &&
                node.draggable,
        );
        expect(dragHandle.length).toBeGreaterThan(0);

        const dataTransfer = {
            effectAllowed: 'move',
            dropEffect: 'move',
            setData: vi.fn(),
        };
        await act(async () => {
            fireEvent.dragStart(dragHandle[0], {
                stopPropagation: vi.fn(),
                dataTransfer,
            });
        });
        expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', 'start::c1');

        const choiceRows = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'li',
        );
        expect(choiceRows.length).toBeGreaterThan(1);

        await act(async () => {
            fireEvent.dragOver(choiceRows[1], {
                preventDefault: vi.fn(),
                stopPropagation: vi.fn(),
                dataTransfer,
            });
            fireEvent.drop(choiceRows[1], {
                preventDefault: vi.fn(),
                stopPropagation: vi.fn(),
            });
        });
        expect(onRepositionChoice).toHaveBeenCalled();
    });

    it('persists viewport changes through onMoveEnd', async () => {
        vi.useFakeTimers();
        const onChange = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                }),
            );
        });

        await act(async () => {
            vi.advanceTimersByTime(0);
        });

        onChange.mockClear();
        await act(async () => {
            reactFlowState.latestProps.onMoveEnd(null, { x: 12, y: 34, zoom: 0.8 });
        });

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0][0]._meta?.graph_editor?.viewport).toEqual({
            x: 12,
            y: 34,
            zoom: 0.8,
        });
        vi.useRealTimers();
    });

    it('supports TouchEvent coordinates when dropping a connection on the pane', async () => {
        const onChange = vi.fn();
        const onSelect = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                    onSelect,
                }),
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onConnectStart({}, { nodeId: 'start', handleId: 'choice:c1', handleType: 'source' });
        });

        onChange.mockClear();
        class FakePaneElement {
            classList = {
                contains: (value: string) => value === 'react-flow__pane',
            };
        }
        await act(async () => {
            reactFlowState.latestProps.onConnectEnd({
                changedTouches: [{ clientX: 500, clientY: 400 }],
                target: new FakePaneElement(),
            });
        });

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalled();
    });

    it('selects a choice with the keyboard without bubbling to the node card', async () => {
        const onChoiceSelect = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                    onChoiceSelect,
                }),
            );
        });

        const choiceButton = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'button' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-choice-row-selectable'),
        );
        expect(choiceButton.length).toBeGreaterThan(0);

        await act(async () => {
            fireEvent.keyDown(choiceButton[0], {
                key: 'Enter',
                preventDefault: vi.fn(),
                stopPropagation: vi.fn(),
            });
        });
        expect(onChoiceSelect).toHaveBeenCalledWith('start', 'c1');
    });

    it('does not select a choice when the drag handle is clicked', async () => {
        const onChoiceSelect = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    onChoiceSelect,
                }),
            );
        });

        const dragHandle = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'button' &&
                typeof node.className === 'string' &&
                node.className.includes(CHOICE_DRAG_HANDLE_CLASS),
        );
        expect(dragHandle.length).toBeGreaterThan(0);

        const choiceButton = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'button' &&
                typeof node.className === 'string' &&
                node.className.includes('graph-editor-choice-row-selectable'),
        );

        await act(async () => {
            fireEvent.click(dragHandle[0]);
        });
        expect(onChoiceSelect).not.toHaveBeenCalled();
    });

    it('highlights the END node when it is selected', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: END_NODE_ID },
                }),
            );
        });

        const endBtn = getByAttributes(renderer!.container, { 'data-testid': `node-${END_NODE_ID}` });
        const highlighted = filterElements(endBtn,
            (node) =>
                node.tagName.toLowerCase() === 'div' &&
                typeof node.className === 'string' &&
                node.className.includes(CANVAS_NODE_SELECTED_CLASS),
        );
        expect(highlighted.length).toBeGreaterThan(0);
    });

    it('returns no context menu items for the END node', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    onDuplicateNode: vi.fn(),
                    onDeleteNode: vi.fn(),
                }),
            );
        });

        await act(async () => {
            reactFlowState.latestProps.onNodeContextMenu(
                { preventDefault: vi.fn(), clientX: 10, clientY: 20 },
                { id: END_NODE_ID },
            );
        });

        expect(getAllByAttributes(renderer!.container, { role: 'menu' })).toHaveLength(0);
    });

    it('does not render a resizer for locked nodes', async () => {
        const onChange = vi.fn();
        const base = createTree();
        const tree: EditorTree = {
            ...base,
            nodes: {
                ...base.nodes,
                start: {
                    ...base.nodes.start!,
                    render_hints: { editor: { locked: true } },
                },
            },
        };

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree,
                    onChange,
                    selected: { kind: 'node', id: 'start' },
                }),
            );
        });

        expect(getAllByAttributes(renderer!.container, { 'data-testid': 'node-resizer' })).toHaveLength(0);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('swallows setCenter failures while focusing a node', async () => {
        vi.useFakeTimers();
        reactFlowState.getNode.mockReturnValueOnce({ position: { x: 10, y: 20 } });
        reactFlowState.setCenter.mockImplementationOnce(() => {
            throw new Error('setCenter failed');
        });

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    focusNodeId: 'start',
                }),
            );
        });

        expect(reactFlowState.setCenter).toHaveBeenCalled();
        vi.useRealTimers();
    });

    it('swallows contextual fitView failures for selected nodes', async () => {
        vi.useFakeTimers();
        reactFlowState.fitView.mockImplementationOnce(() => {
            throw new Error('contextual fit failed');
        });

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'review' },
                }),
            );
        });

        await act(async () => {
            vi.advanceTimersByTime(300);
        });
        expect(reactFlowState.fitView).toHaveBeenCalled();
        vi.useRealTimers();
    });

    it('highlights the append drop zone when dragging over the end of the list', async () => {
        const onRepositionChoice = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                    onRepositionChoice,
                }),
            );
        });

        const dragHandle = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'button' &&
                node.getAttribute('aria-label') === 'Drag choice' &&
                node.draggable,
        );
        const dataTransfer = {
            effectAllowed: 'move',
            dropEffect: 'move',
            setData: vi.fn(),
        };

        await act(async () => {
            fireEvent.dragStart(dragHandle[0], {
                stopPropagation: vi.fn(),
                dataTransfer,
            });
        });

        const startNodeBtn = getByAttributes(renderer!.container, { 'data-testid': 'node-start' });
        const choiceList = filterElements(startNodeBtn,
            (node) => node.tagName.toLowerCase() === 'ul' && node.getAttribute('aria-label') === 'Node choices',
        );
        expect(choiceList).toHaveLength(1);

        await act(async () => {
            fireEvent.dragOver(choiceList[0], {
                preventDefault: vi.fn(),
                stopPropagation: vi.fn(),
                dataTransfer,
            });
        });

        const appendZone = filterElements(renderer!.container,
            (node) =>
                node.tagName.toLowerCase() === 'li' &&
                typeof node.className === 'string' &&
                node.className.includes(CHOICE_DROP_APPEND_CLASS) &&
                node.className.includes(CHOICE_DROP_TARGET_CLASS),
        );
        expect(appendZone).toHaveLength(1);

        await act(async () => {
            fireEvent.drop(choiceList[0], {
                preventDefault: vi.fn(),
                stopPropagation: vi.fn(),
            });
        });

        expect(onRepositionChoice).toHaveBeenCalledWith('start', 'c1', 'start', 2);
    });

    it('ignores failed reconnects and empty edge deletions', async () => {
        const onChange = vi.fn();

        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    onChange,
                }),
            );
        });

        onChange.mockClear();
        await act(async () => {
            reactFlowState.latestProps.onReconnect(
                { id: 't1', source: 'start', sourceHandle: 'choice:c1', target: 'review' },
                { source: 'review', target: END_NODE_ID, targetHandle: 'in' },
            );
        });
        expect(onChange).not.toHaveBeenCalled();

        onChange.mockClear();
        await act(async () => {
            reactFlowState.latestProps.onEdgesDelete([]);
        });
        expect(onChange).not.toHaveBeenCalled();
    });

    it('does not emit Bootstrap CSS class tokens in rendered canvas markup', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    issues: createIssues(),
                    onChange: vi.fn(),
                    selected: { kind: 'node', id: 'start' },
                    focusChoiceId: 'c2',
                }),
            );
        });

        expect(collectBootstrapViolations(renderer!.container)).toEqual([]);
    });

    it('uses graph-editor badge and list hooks on canvas nodes', async () => {
        await act(async () => {
            renderer = render(
                React.createElement(TreeSpecGraphEditor, {
                    tree: createTree(),
                    issues: createIssues(),
                    onChange: vi.fn(),
                }),
            );
        });

        const root = renderer!.container;
        expect(
            filterElements(root,
                (node) =>
                    typeof node.className === 'string' &&
                    node.className.includes('graph-editor-badge--danger'),
            ).length,
        ).toBeGreaterThan(0);
        expect(
            filterElements(root,
                (node) =>
                    typeof node.className === 'string' &&
                    node.className.includes('graph-editor-list'),
            ).length,
        ).toBeGreaterThan(0);
    });
});

it('forwards canvas toolbar capabilities and safely omits host callbacks', async () => {
    const onDuplicateNode = vi.fn();
    const onDeleteNode = vi.fn();
    await act(async () => {
        renderer = render(
            React.createElement(TreeSpecGraphEditor, {
                tree: createTree(),
                onChange: vi.fn(),
                selected: { kind: 'node', id: 'start' },
                onDuplicateNode,
                onDeleteNode,
            }),
        );
    });
    fireEvent.click(getByAttributes(renderer!.container, { 'aria-label': 'Duplicate node' }));
    fireEvent.click(getByAttributes(renderer!.container, { 'aria-label': 'Delete node' }));
    expect(onDuplicateNode).toHaveBeenCalledExactlyOnceWith('start');
    expect(onDeleteNode).toHaveBeenCalledExactlyOnceWith('start');
    await act(async () =>
        renderer!.rerender(
            React.createElement(TreeSpecGraphEditor, {
                tree: createTree(),
                onChange: vi.fn(),
                selected: { kind: 'node', id: 'start' },
            }),
        ),
    );
    expect(() => {
        fireEvent.click(getByAttributes(renderer!.container, { 'aria-label': 'Duplicate node' }));
        fireEvent.click(getByAttributes(renderer!.container, { 'aria-label': 'Delete node' }));
    }).not.toThrow();
});

it('keeps resize-local geometry while incoming graph state is deferred and ignores suppressed viewport writes', async () => {
    const onChange = vi.fn();
    const tree = createTree();
    await act(async () => {
        renderer = render(
            React.createElement(TreeSpecGraphEditor, {
                tree,
                onChange,
                selected: { kind: 'node', id: 'start' },
            }),
        );
    });
    onChange.mockClear();
    await act(async () =>
        fireEvent.pointerDown(getAllByAttributes(renderer!.container, { 'data-testid': 'node-resizer' })[0]!),
    );
    const changed = {
        ...tree,
        nodes: { ...tree.nodes, start: { ...tree.nodes.start, prompt: 'Incoming revision' } },
    };
    await act(async () =>
        renderer!.rerender(
            React.createElement(TreeSpecGraphEditor, {
                tree: changed,
                onChange,
                selected: { kind: 'node', id: 'start' },
            }),
        ),
    );
    expect(
        reactFlowState.latestProps.nodes.find((node: { id: string }) => node.id === 'start').data
            .node.prompt,
    ).toBe(tree.nodes.start.prompt);
    expect(onChange).not.toHaveBeenCalled();
});

it('rejects touch drops without coordinates and without a valid source choice', async () => {
    const onChange = vi.fn();
    await act(async () => {
        renderer = render(
            React.createElement(TreeSpecGraphEditor, { tree: createTree(), onChange }),
        );
    });
    const target = { classList: { contains: (name: string) => name === 'react-flow__pane' } };
    reactFlowState.latestProps.onConnectStart({}, { nodeId: 'start', handleId: 'choice:c1' });
    reactFlowState.latestProps.onConnectEnd({ changedTouches: [], target });
    reactFlowState.latestProps.onConnectStart({}, { nodeId: 'start', handleId: 'choice:missing' });
    reactFlowState.latestProps.onConnectEnd({
        changedTouches: [{ clientX: 10, clientY: 20 }],
        target,
    });
    expect(onChange).not.toHaveBeenCalled();
});

it('retains locked node positions and existing metadata if the END canvas node is removed', async () => {
    const graph = createTree();
    graph.nodes.start.render_hints = { editor: { locked: true, height: 180 } };
    const onChange = vi.fn();
    await act(async () => {
        renderer = render(
            React.createElement(TreeSpecGraphEditor, { tree: graph, onChange }),
        );
    });
    expect(
        reactFlowState.latestProps.nodes.find((node: { id: string }) => node.id === 'start').style
            .height,
    ).toBe(180);
    await act(async () => {
        reactFlowState.latestProps.onNodesChange(new NodeChangeset([
            { id: END_NODE_ID, type: 'remove' },
            { id: 'start', type: 'position', position: { x: 999, y: 999 } },
        ]));
    });
    await flushMicrotasks();
    expect(onChange.mock.calls.at(-1)![0].nodes.start.position).toEqual(graph.nodes.start.position);
    expect(onChange.mock.calls.at(-1)![0]._meta).toBe(graph._meta);
});

it('suppresses viewport persistence until initial canvas geometry settles', async () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    await act(async () => {
        renderer = render(
            React.createElement(TreeSpecGraphEditor, { tree: createTree(), onChange }),
        );
    });
    act(() => reactFlowState.latestProps.onMoveEnd({}, { x: 99, y: 99, zoom: 0.5 }));
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
    });
    act(() => reactFlowState.latestProps.onMoveEnd({}, { x: 99, y: 99, zoom: 0.5 }));
    expect(onChange).toHaveBeenCalledTimes(1);
});

it('supports host-rendered Markdown display and a choice-free automatic source handle', async()=>{
 const tree=createTree();tree.nodes.review.type='node';tree.nodes.review.next='start';
 await act(async()=>{renderer=render(React.createElement(TreeSpecGraphEditor,{tree,onChange:vi.fn(),renderNodeDisplay:node=>React.createElement('strong',{'data-display':node.id},node.prompt)}));});
 expect(getAllByAttributes(renderer!.container, {'data-display':'start'})).toHaveLength(1);
 expect(getAllByAttributes(renderer!.container, {'data-testid':'handle-source-automatic'}).length).toBeGreaterThan(0);
});

it('selects a linked choice from an edge and falls back for unlinked edges', async () => {
    const onChoiceSelect = vi.fn(), onSelect = vi.fn();
    await act(async () => { renderer = render(React.createElement(TreeSpecGraphEditor, {tree:createTree(),onChange:vi.fn(),onSelect,onChoiceSelect,focusNodeId:'start',focusChoiceId:'c1',selected:{kind:'node',id:'start'}})); });
    await act(async () => reactFlowState.latestProps.onEdgeClick({}, {id:'t1',source:'start',sourceHandle:'choice:c1'}));
    expect(onChoiceSelect).toHaveBeenCalledWith('start','c1');
    expect(onSelect).not.toHaveBeenCalled();
    expect(reactFlowState.latestProps.edges.find((edge: {id:string})=>edge.id==='t1').selected).toBe(true);
    await act(async () => {
        reactFlowState.latestProps.onEdgeClick({}, {id:'unknown-choice',source:'start',sourceHandle:'choice:absent'});
        reactFlowState.latestProps.onEdgeClick({}, {id:'unknown-node',source:'absent',sourceHandle:'choice:c1'});
    });
    expect(onSelect).toHaveBeenCalledWith({kind:'edge',id:'unknown-choice'});
    expect(onSelect).toHaveBeenCalledWith({kind:'edge',id:'unknown-node'});
});

it.each([true,false])('forwards destination selection through the canvas context (host callback %s)',async(hasCallback)=>{
    const onSelect=vi.fn();
    let selectNode: ((id:string)=>void) | undefined;
    function Probe(){selectNode=useGraphEditorCanvas().onSelectNode;return null;}
    await act(async()=>{renderer=render(React.createElement(TreeSpecGraphEditor,{tree:createTree(),onChange:vi.fn(),renderNodeDisplay:()=>React.createElement(Probe),...(hasCallback?{onSelect}:{})}));});
    expect(selectNode).toBeTypeOf('function');
    await act(async()=>selectNode?.('END'));
    expect(onSelect).toHaveBeenCalledTimes(hasCallback?1:0);
    if(hasCallback)expect(onSelect).toHaveBeenCalledWith({kind:'node',id:'END'});
});

it('uses host node navigation for destination links when supplied',async()=>{
    const onSelect=vi.fn(),onNodeNavigate=vi.fn();
    let navigate: ((id:string)=>void) | undefined;
    function Probe(){navigate=useGraphEditorCanvas().onSelectNode;return null;}
    await act(async()=>{renderer=render(React.createElement(TreeSpecGraphEditor,{tree:createTree(),onChange:vi.fn(),onSelect,onNodeNavigate,renderNodeDisplay:()=>React.createElement(Probe)}));});
    await act(async()=>navigate?.('END'));
    expect(onNodeNavigate).toHaveBeenCalledWith('END');
    expect(onSelect).not.toHaveBeenCalled();
});
it('colors node choice badges from host-authored classifications',async()=>{
    await act(async()=>{renderer=render(React.createElement(TreeSpecGraphEditor,{tree:createTree(),onChange:vi.fn(),getChoiceOutcome:()=> 'safe'}));});
    expect(reactFlowState.latestProps.nodes.find((node:{id:string})=>node.id==='start').data.outcomesByChoice.c1).toBe('safe');
});


it.each([
    { renameKind: 'node', operation: 'focus', strict: false, cancel: 'retain' },
    { renameKind: 'choice', operation: 'focus', strict: false, cancel: 'retain' },
    { renameKind: 'node', operation: 'fit', strict: false, cancel: 'retain' },
    { renameKind: 'choice', operation: 'fit', strict: false, cancel: 'retain' },
    { renameKind: 'node', operation: 'contextual', strict: false, cancel: 'retain' },
    { renameKind: 'choice', operation: 'contextual', strict: false, cancel: 'retain' },
    { renameKind: 'node', operation: 'focus', strict: true, cancel: 'retain' },
    { renameKind: 'node', operation: 'focus', strict: false, cancel: 'none' },
    { renameKind: 'choice', operation: 'focus', strict: false, cancel: 'none' },
    { renameKind: 'node', operation: 'contextual', strict: false, cancel: 'edge' },
    { renameKind: 'choice', operation: 'contextual', strict: false, cancel: 'none' },
    { renameKind: 'choice', operation: 'fit', strict: false, cancel: 'none' },
] as const)('keeps $renameKind-key Undo authoritative during metadata/$operation overlap (strict $strict, cancel $cancel)', async ({ renameKind, operation, strict, cancel }) => {
    vi.useFakeTimers();
    const pending = Promise.withResolvers<boolean>();
    reactFlowState.getNode.mockReturnValue({ position: { x: 10, y: 20 } });
    reactFlowState.setCenter.mockReturnValue(pending.promise);
    reactFlowState.fitView.mockReturnValue(pending.promise);
    let latest: ReturnType<typeof useEditorHistory> | undefined;
    let cancelNavigation: (() => void) | undefined;
    function HistoryCanvas() {
        const history = useEditorHistory(false);
        const [navigationEnabled, setNavigationEnabled] = React.useState(true);
        cancelNavigation = () => setNavigationEnabled(false);
        latest = history;
        React.useEffect(() => { history.replaceTreeWithoutHistory(createTree()); }, [history.replaceTreeWithoutHistory]);
        if (!history.tree) return null;
        return React.createElement(TreeSpecGraphEditor, {
            tree: history.tree,
            onChange: history.commitTree,
            focusNodeId: operation === 'focus' && navigationEnabled ? (history.tree.nodes.renamed ? 'renamed' : 'start') : undefined,
            fitViewNonce: operation === 'fit' && navigationEnabled ? 1 : undefined,
            selected: operation === 'contextual' ? (navigationEnabled ? { kind: 'node', id: history.tree.nodes.renamed ? 'renamed' : 'start' } : cancel === 'edge' ? { kind: 'edge', id: 't1' } : undefined) : undefined,
            contextualZoom: operation === 'contextual',
        });
    }
    await act(async () => { renderer = render(strict ? React.createElement(React.StrictMode, null, React.createElement(HistoryCanvas)) : React.createElement(HistoryCanvas)); });
    const original = latest!.tree!;
    const renamed: EditorTree = renameKind === 'node' ? {
        ...original,
        start_node: 'renamed',
        nodes: Object.fromEntries(Object.entries(original.nodes).map(([id, node]) => id === 'start' ? ['renamed', { ...node, id: 'renamed' }] : [id, node])),
        transitions: original.transitions.map(edge => ({ ...edge, fromNodeId: edge.fromNodeId === 'start' ? 'renamed' : edge.fromNodeId, toNodeId: edge.toNodeId === 'start' ? 'renamed' : edge.toNodeId })),
        _meta: { ...original._meta },
    } : {
        ...original,
        nodes: { ...original.nodes, start: { ...original.nodes.start, choices: original.nodes.start.choices!.map(choice => choice.id === 'c1' ? { ...choice, id: 'confirm' } : choice) } },
        transitions: original.transitions.map(edge => edge.fromNodeId === 'start' && edge.fromChoiceId === 'c1' ? { ...edge, fromChoiceId: 'confirm' } : edge),
        _meta: { ...original._meta },
    };
    await act(async () => { latest!.commitTree(renamed); });
    await act(async () => { await vi.advanceTimersByTimeAsync(operation === 'fit' ? 101 : 1); });
    if (cancel !== 'retain') {
        expect(cancelNavigation).toBeTypeOf('function');
        await act(async () => { cancelNavigation?.(); });
    }
    // Programmatic animation events can be null; metadata hydration must not release their lease.
    await act(async () => { reactFlowState.latestProps.onMoveEnd(null, { x: 40, y: 80, zoom: 1 }); });
    await act(async () => { expect(latest!.undo()).toBe(true); });
    expect(latest!.tree!.start_node).toBe(original.start_node);
    expect(latest!.tree!.nodes.start?.choices?.map(choice => choice.id)).toEqual(original.nodes.start.choices!.map(choice => choice.id));
    await act(async () => { pending.resolve(true); await vi.advanceTimersByTimeAsync(500); });
    expect(latest!.tree!.start_node).toBe(original.start_node);
    // Actual user controls can also emit null events after navigation settles.
    await act(async () => { reactFlowState.latestProps.onMoveEnd(null, { x: 5, y: 7, zoom: 1.4 }); });
    expect(latest!.tree!._meta?.graph_editor?.viewport).toEqual({ x: 5, y: 7, zoom: 1.4 });
});


it('keeps history unchanged when a stale viewport event arrives after the canvas unmounts', async () => {
    vi.useFakeTimers();
    const pending = Promise.withResolvers<boolean>();
    reactFlowState.getNode.mockReturnValue({ position: { x: 10, y: 20 } });
    reactFlowState.setCenter.mockReturnValue(pending.promise);
    let latest: ReturnType<typeof useEditorHistory> | undefined;
    let hideCanvas: (() => void) | undefined;
    function HistoryOwner() {
        const history = useEditorHistory(false);
        const [visible, setVisible] = React.useState(true);
        latest = history;
        hideCanvas = () => setVisible(false);
        React.useEffect(() => { history.replaceTreeWithoutHistory(createTree()); }, [history.replaceTreeWithoutHistory]);
        return visible && history.tree ? React.createElement(TreeSpecGraphEditor, {
            tree: history.tree, onChange: history.commitTree, focusNodeId: 'start', contextualZoom: false,
        }) : null;
    }
    await act(async () => { renderer = render(React.createElement(HistoryOwner)); });
    const original = latest!.tree!;
    await act(async () => { latest!.commitTree({ ...original, nodes: { ...original.nodes, start: { ...original.nodes.start, prompt: 'Edited prompt' } }, _meta: { ...original._meta } }); });
    const lateMoveEnd = reactFlowState.latestProps.onMoveEnd;
    await act(async () => { hideCanvas?.(); });
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => { lateMoveEnd(null, { x: 40, y: 80, zoom: 1 }); });
    await act(async () => { expect(latest!.undo()).toBe(true); });
    expect(latest!.tree!.nodes.start.prompt).toBe(original.nodes.start.prompt);
    await act(async () => { pending.reject(new Error('unmounted transition')); await vi.advanceTimersByTimeAsync(1000); });
    expect(latest!.tree!.nodes.start.prompt).toBe(original.nodes.start.prompt);
    expect(vi.getTimerCount()).toBe(0);
});
