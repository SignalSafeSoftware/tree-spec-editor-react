import { useCallback, useEffect, useRef, useState, type KeyboardEventHandler, type MouseEvent } from 'react';
import type { Node, ReactFlowProps } from '@xyflow/react';
import type { EditorTree } from '@signalsafe/tree-spec-editor-core';

import type { CanvasContextMenuState } from '../contextMenu/types.js';

export type UseCanvasContextMenuOptions = {
    readOnly: boolean;
    onAutoLayout?: () => void;
    nodes?: EditorTree['nodes'];
};

export function useCanvasContextMenu({ readOnly, onAutoLayout, nodes }: UseCanvasContextMenuOptions) {
    const [contextMenu, setContextMenu] = useState<CanvasContextMenuState | null>(null);
    const canvasRef = useRef<HTMLDivElement>(null);
    const invoker = useRef<Element | null>(null);

    const closeContextMenu = useCallback((deleted = false) => {
        setContextMenu(null);
        const target = !deleted && invoker.current instanceof HTMLElement && invoker.current.isConnected
            ? invoker.current : canvasRef.current;
        target?.focus();
    }, []);

    useEffect(() => {
        if (!contextMenu) return;
        if (typeof document === 'undefined') return;
        if (readOnly || (contextMenu.kind === 'node' ? !nodes?.[contextMenu.nodeId] : !onAutoLayout)) {
            closeContextMenu(!readOnly);
            return;
        }
        const onPointerDown = () => setContextMenu(null);
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' || event.key === 'Tab') closeContextMenu();
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [contextMenu, closeContextMenu, nodes, onAutoLayout, readOnly]);

    const onNodeContextMenu = useCallback(
        (event: MouseEvent, node: Node) => {
            if (readOnly || !nodes?.[node.id]) return;
            event.preventDefault();
            invoker.current = event.currentTarget;
            setContextMenu({ kind: 'node', nodeId: node.id, x: event.clientX, y: event.clientY });
        },
        [readOnly, nodes],
    );

    const onPaneContextMenu = useCallback<NonNullable<ReactFlowProps['onPaneContextMenu']>>(
        (event) => {
            if (readOnly || !onAutoLayout) return;
            event.preventDefault();
            invoker.current = canvasRef.current;
            setContextMenu({ kind: 'pane', x: event.clientX, y: event.clientY });
        },
        [readOnly, onAutoLayout],
    );

    const onCanvasKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
        if (readOnly || !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) return;
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const { left: x, top: y } = target.getBoundingClientRect();
        const nodeId = target.dataset.id;
        if (nodeId && nodes?.[nodeId] && target.classList.contains('react-flow__node')) {
            setContextMenu({ kind: 'node', nodeId, x, y });
        } else if (target === event.currentTarget && onAutoLayout) {
            setContextMenu({ kind: 'pane', x, y });
        } else return;
        invoker.current = target;
        event.preventDefault();
    };

    return { canvasRef, contextMenu, closeContextMenu, onCanvasKeyDown, onNodeContextMenu, onPaneContextMenu };
}
