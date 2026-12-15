// @vitest-environment jsdom
import { getByAttributes, getByTag, getAllByTag } from '../domQueries';
import { OUTCOME_APPEARANCE } from '../../src/outcomeAppearance';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { END_NODE_ID } from '@signalsafe/tree-spec-editor-core';
import { act, render, fireEvent, createEvent, type RenderResult } from '@testing-library/react';
import { GraphEditorCanvasContext, useGraphEditorCanvas } from '../../src/GraphEditorCanvasContext';
import { GraphCanvasContextMenu } from '../../src/contextMenu/GraphCanvasContextMenu';
import { PromptNodeToolbar } from '../../src/nodes/PromptNodeToolbar';
import { ChoiceCanvasRow } from '../../src/nodes/ChoiceCanvasRow';
import { PromptNodeChoicesList } from '../../src/nodes/PromptNodeChoicesList';

vi.mock('@xyflow/react', () => ({
    NodeToolbar: ({ children }: { children: React.ReactNode }) =>
        React.createElement('div', null, children),
    Handle: () => null,
    Position: { Bottom: 'bottom', Right: 'right' },
    MarkerType: { ArrowClosed: 'arrowclosed' },
}));
let renderer: RenderResult | undefined;
afterEach(() => {
    act(() => renderer?.unmount());
});

it('safe canvas defaults are callable outside a provider', () => {
    function Probe() {
        const value = useGraphEditorCanvas();
        expect(value.readOnly).toBe(true);
        expect(value.choiceDrag).toBeNull();
        expect(value.choiceDropTarget).toBeNull();
        value.onDuplicateNode('n');
        value.onDeleteNode('n');
        value.onResizeNode('n', 1, 2);
        value.onResizeNodeStart('n', 1, 2);
        value.onSelectChoice('n', 'c');
        value.onChoiceDragStart('n', 'c');
        value.onChoiceDragEnd();
        value.onChoiceDragOver('n', 1);
        value.onChoiceDrop('n', 1);
        return null;
    }
    act(() => {
        renderer = render(React.createElement(Probe));
    });
});

it('toolbar forwards node identities exactly once for each action', () => {
    const onDuplicateNode = vi.fn();
    const onDeleteNode = vi.fn();
    act(() => {
        renderer = render(
            React.createElement(PromptNodeToolbar, { nodeId: 'n1', onDuplicateNode, onDeleteNode }),
        );
    });
    const buttons = getAllByTag(renderer!.container, 'button');
    act(() => fireEvent.click(buttons[0]!));
    act(() => fireEvent.click(buttons[1]!));
    expect(onDuplicateNode).toHaveBeenCalledExactlyOnceWith('n1');
    expect(onDeleteNode).toHaveBeenCalledExactlyOnceWith('n1');
});

it('context menu isolates pointer events and offers only supplied capabilities', () => {
    const onClose = vi.fn();
    const onDeleteNode = vi.fn();
    const menu = { kind: 'node' as const, nodeId: 'n1', x: 12, y: 34 };
    act(() => {
        renderer = render(
            React.createElement(GraphCanvasContextMenu, {
                menu,
                readOnly: false,
                onClose,
                onDeleteNode,
            }),
        );
    });
    const menuElement = getByAttributes(renderer!.container, { role: 'menu' });
    const context = createEvent.contextMenu(menuElement);
    const pointer = createEvent.pointerDown(menuElement);
    const preventDefault = vi.spyOn(context, 'preventDefault');
    const stopPropagation = vi.spyOn(pointer, 'stopPropagation');
    fireEvent(menuElement, context);
    fireEvent(menuElement, pointer);
    act(() => fireEvent.click(getByAttributes(renderer!.container, { role: 'menuitem' })));
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(stopPropagation).toHaveBeenCalledOnce();
    expect(onDeleteNode).toHaveBeenCalledExactlyOnceWith('n1');
    expect(onClose).toHaveBeenCalledOnce();
    act(() =>
        renderer!.rerender(
            React.createElement(GraphCanvasContextMenu, {
                menu: { ...menu, nodeId: END_NODE_ID },
                readOnly: false,
                onClose,
                onDeleteNode,
            }),
        ),
    );
    expect(renderer!.container.firstChild).toBeNull();
    act(() =>
        renderer!.rerender(
            React.createElement(GraphCanvasContextMenu, { menu, readOnly: false, onClose }),
        ),
    );
    expect(renderer!.container.firstChild).toBeNull();
});

it('choice drag and keyboard controls preserve read-only and active-drag boundaries', () => {
    const onSelectChoice = vi.fn();
    const onChoiceDragStart = vi.fn();
    const onChoiceDragEnd = vi.fn();
    const onChoiceDragOver = vi.fn();
    const onChoiceDrop = vi.fn();
    const base = {
        readOnly: false,
        onDuplicateNode: vi.fn(),
        onDeleteNode: vi.fn(),
        onResizeNode: vi.fn(),
        onResizeNodeStart: vi.fn(),
        onSelectChoice,
        choiceDrag: null,
        choiceDropTarget: null,
        onChoiceDragStart,
        onChoiceDragEnd,
        onChoiceDragOver,
        onChoiceDrop,
    };
    const row = (readOnly: boolean) =>
        React.createElement(ChoiceCanvasRow, {
            nodeId: 'n1',
            choice: { id: 'c1', label: 'First' },
            choiceIndex: 0,
            focusChoiceId: null,
            choiceTextClass: '',
            readOnly,
        });
    act(() => {
        renderer = render(
            React.createElement(GraphEditorCanvasContext.Provider, { value: base }, row(false)),
        );
    });
    const event = {
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
        dataTransfer: { dropEffect: '', effectAllowed: '', setData: vi.fn() },
    };
    const inactiveDrag = createEvent.dragOver(getByTag(renderer!.container, 'li'), event);
    const inactivePrevention = vi.spyOn(inactiveDrag, 'preventDefault');
    fireEvent(getByTag(renderer!.container, 'li'), inactiveDrag);
    fireEvent.drop(getByTag(renderer!.container, 'li'), event);
    expect(inactivePrevention).not.toHaveBeenCalled();
    const drag = getByAttributes(renderer!.container, { 'aria-label': 'Drag choice' });
    fireEvent.dragStart(drag, event);
    fireEvent.click(drag, event);
    fireEvent.dragEnd(drag);
    expect(event.dataTransfer.effectAllowed).toBe('move');
    expect(event.dataTransfer.setData).toHaveBeenCalledExactlyOnceWith('text/plain', 'n1::c1');
    expect(onChoiceDragStart).toHaveBeenCalledExactlyOnceWith('n1', 'c1');
    expect(onChoiceDragEnd).toHaveBeenCalledOnce();
    act(() =>
        renderer!.rerender(
            React.createElement(
                GraphEditorCanvasContext.Provider,
                {
                    value: {
                        ...base,
                        choiceDrag: { sourceNodeId: 'n1', choiceId: 'c1' },
                        choiceDropTarget: { nodeId: 'n1', index: 0 },
                    },
                },
                row(false),
            ),
        ),
    );
    expect(getByTag(renderer!.container, 'li').className).toContain('choice-drop-target');
    const select = getAllByTag(renderer!.container, 'button')[1]!;
    const nestedDragTarget = document.createElement('span');
    nestedDragTarget.className = 'graph-editor-choice-drag-handle';
    select.append(nestedDragTarget);
    fireEvent.click(nestedDragTarget);
    fireEvent.keyDown(select, { ...event, key: 'Escape' });
    expect(onSelectChoice).not.toHaveBeenCalled();
    fireEvent.keyDown(select, { ...event, key: ' ' });
    expect(onSelectChoice).toHaveBeenCalledExactlyOnceWith('n1', 'c1');
    act(() =>
        renderer!.rerender(
            React.createElement(
                GraphEditorCanvasContext.Provider,
                { value: { ...base, choiceDrag: { sourceNodeId: 'n1', choiceId: 'c1' } } },
                row(true),
            ),
        ),
    );
    fireEvent.dragOver(getByTag(renderer!.container, 'li'), event);
    fireEvent.drop(getByTag(renderer!.container, 'li'), event);
    const disabled = getByTag(renderer!.container, 'button');
    expect(disabled).toBeInstanceOf(HTMLButtonElement);
    if (!(disabled instanceof HTMLButtonElement)) throw new Error('Expected a button');
    expect(disabled.disabled).toBe(true);
    fireEvent.click(disabled, event);
    disabled.click();
    fireEvent.keyDown(disabled, { ...event, key: 'Enter' });
    expect(onSelectChoice).toHaveBeenCalledTimes(1);
    expect(onChoiceDragOver).not.toHaveBeenCalled();
    expect(onChoiceDrop).not.toHaveBeenCalled();
});

it('empty and read-only choice lists never accept a drag without the editable capability', () => {
    const onChoiceDragOver = vi.fn();
    const onChoiceDrop = vi.fn();
    const props = {
        nodeId: 'n1',
        choices: [],
        focusChoiceId: null,
        choiceTextClass: '',
        readOnly: false,
        choiceDrag: null,
        choiceDropTarget: null,
        onChoiceDragOver,
        onChoiceDrop,
    };
    act(() => {
        renderer = render(React.createElement(PromptNodeChoicesList, props));
    });
    function expectDragEventsUnconsumed() {
        const list = getByTag(renderer!.container, 'ul');
        for (const create of [createEvent.dragOver, createEvent.drop]) {
            const event = create(list, {
                bubbles: true,
                cancelable: true,
                dataTransfer: { dropEffect: '' },
            });
            const preventDefault = vi.spyOn(event, 'preventDefault');
            const stopPropagation = vi.spyOn(event, 'stopPropagation');
            const receivedByParent = vi.fn();
            renderer!.container.addEventListener(event.type, receivedByParent, { once: true });
            fireEvent(list, event);
            expect(event.cancelable).toBe(true);
            expect(event.defaultPrevented).toBe(false);
            expect(preventDefault).not.toHaveBeenCalled();
            expect(stopPropagation).not.toHaveBeenCalled();
            expect(receivedByParent).toHaveBeenCalledOnce();
        }
    }
    expectDragEventsUnconsumed();
    act(() =>
        renderer!.rerender(
            React.createElement(PromptNodeChoicesList, {
                ...props,
                readOnly: true,
                choiceDrag: { sourceNodeId: 'n1', choiceId: 'c1' },
            }),
        ),
    );
    expectDragEventsUnconsumed();
    expect(onChoiceDragOver).not.toHaveBeenCalled();
    expect(onChoiceDrop).not.toHaveBeenCalled();
});

it.each(['safe', 'at_risk', 'compromised'] as const)('colors the %s choice badge from the shared table', (outcome) => {
    act(() => { renderer = render(React.createElement(ChoiceCanvasRow, {
        nodeId: 'n1', choice: { id: 'c1', label: 'First' }, choiceIndex: 0,
        focusChoiceId: null, choiceTextClass: '', readOnly: false, outcome,
    })); });
    const badge = getByAttributes(renderer!.container, { title: OUTCOME_APPEARANCE[outcome].label });
    const expected = document.createElement('span');
    expected.style.backgroundColor = OUTCOME_APPEARANCE[outcome].color;
    expected.style.color = OUTCOME_APPEARANCE[outcome].textColor;
    expect(badge.style.backgroundColor).toBe(expected.style.backgroundColor);
    expect(badge.style.color).toBe(expected.style.color);
});
