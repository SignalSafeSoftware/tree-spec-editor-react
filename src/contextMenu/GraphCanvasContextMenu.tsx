import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { END_NODE_ID } from '@signalsafe/tree-spec-editor-core';

import { CONTEXT_MENU_CLASS } from '../canvas/constants.js';
import { editorDropdownItemClass } from '../ui/editorClasses.js';
import type { CanvasContextMenuState } from './types.js';

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (!(event.target instanceof HTMLButtonElement)) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'));
    const index = items.indexOf(event.target);
    let next: number;
    switch (event.key) {
        case 'Home': next = 0; break;
        case 'End': next = items.length - 1; break;
        case 'ArrowDown': next = (index + 1) % items.length; break;
        case 'ArrowUp': next = (index + items.length - 1) % items.length; break;
        default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    items[next]?.focus();
}

export function GraphCanvasContextMenu({
    menu,
    readOnly,
    onClose,
    onDuplicateNode,
    onDeleteNode,
    onAutoLayout,
}: Readonly<{
    menu: CanvasContextMenuState | null;
    readOnly: boolean;
    onClose: (deleted?: boolean) => void;
    onDuplicateNode?: (nodeId: string) => void;
    onDeleteNode?: (nodeId: string) => void;
    onAutoLayout?: () => void;
}>) {
    const menuRef = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const popup = menuRef.current;
        if (!popup || !menu) return;
        const { width, height } = popup.getBoundingClientRect();
        popup.style.left = Math.max(0, Math.min(menu.x, window.innerWidth - width)) + 'px';
        popup.style.top = Math.max(0, Math.min(menu.y, window.innerHeight - height)) + 'px';
        popup.querySelector<HTMLButtonElement>('button:enabled')?.focus();
    }, [menu, readOnly, Boolean(onDuplicateNode), Boolean(onDeleteNode)]);
    if (!menu || readOnly) return null;

    const items: Array<{ key: string; label: string; danger?: boolean; onClick: () => void }> = [];

    if (menu.kind === 'node' && menu.nodeId !== END_NODE_ID) {
        if (onDuplicateNode) {
            items.push({
                key: 'duplicate',
                label: 'Duplicate node',
                onClick: () => onDuplicateNode(menu.nodeId),
            });
        }
        if (onDeleteNode) {
            items.push({
                key: 'delete',
                label: 'Delete node',
                danger: true,
                onClick: () => onDeleteNode(menu.nodeId),
            });
        }
    } else if (menu.kind === 'pane' && onAutoLayout) {
        items.push({
            key: 'auto-layout',
            label: 'Auto layout',
            onClick: () => onAutoLayout(),
        });
    }

    if (items.length === 0) return null;

    return (
        <div
            className={CONTEXT_MENU_CLASS}
            style={{ left: menu.x, top: menu.y, zIndex: 1050 }}
            role="menu"
            aria-label={menu.kind === 'node' ? 'Node actions' : 'Canvas actions'}
            ref={menuRef}
            onKeyDown={moveFocus}
            tabIndex={-1}
            onContextMenu={(event) => event.preventDefault()}
            onPointerDown={(event) => event.stopPropagation()}
        >
            {items.map((item) => (
                <button
                    key={item.key}
                    type="button"
                    className={editorDropdownItemClass(item.danger)}
                    role="menuitem"
                    tabIndex={-1}
                    onClick={() => {
                        onClose(item.key === 'delete');
                        item.onClick();
                    }}
                >
                    {item.label}
                </button>
            ))}
        </div>
    );
}
