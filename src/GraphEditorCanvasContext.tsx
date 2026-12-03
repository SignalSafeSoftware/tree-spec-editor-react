import type { OutcomeAppearanceTable } from './outcomeAppearance.js';
import { createContext, useContext, type ReactNode } from 'react';
import type { EditorNode } from '@signalsafe/tree-spec-editor-core';

export type ChoiceDropTarget = {
    nodeId: string;
    index: number;
};

export type ChoiceDragState = {
    sourceNodeId: string;
    choiceId: string;
};

export type GraphEditorCanvasContextValue = {
    outcomeAppearance?: OutcomeAppearanceTable | undefined;
    readOnly: boolean;
    renderNodeDisplay?: ((node: EditorNode) => ReactNode) | undefined;
    onDuplicateNode: (nodeId: string) => void;
    onDeleteNode: (nodeId: string) => void;
    onResizeNode: (nodeId: string, width: number, height: number) => void;
    /** Lock the node box height when a resize drag begins (prevents wrap reflow jumps). */
    onResizeNodeStart: (nodeId: string, width: number, height: number) => void;
    onSelectNode?: (nodeId: string) => void;
    onSelectChoice: (nodeId: string, choiceId: string) => void;
    choiceDrag: ChoiceDragState | null;
    choiceDropTarget: ChoiceDropTarget | null;
    onChoiceDragStart: (nodeId: string, choiceId: string) => void;
    onChoiceDragEnd: () => void;
    onChoiceDragOver: (nodeId: string, index: number) => void;
    onChoiceDrop: (nodeId: string, index: number) => void;
};

const noop = () => undefined;

const defaultValue: GraphEditorCanvasContextValue = {
    readOnly: true,
    onDuplicateNode: noop,
    onDeleteNode: noop,
    onResizeNode: noop,
    onResizeNodeStart: noop,
    onSelectChoice: noop,
    choiceDrag: null,
    choiceDropTarget: null,
    onChoiceDragStart: noop,
    onChoiceDragEnd: noop,
    onChoiceDragOver: noop,
    onChoiceDrop: noop,
};

export const GraphEditorCanvasContext = createContext(defaultValue);

export function useGraphEditorCanvas(): GraphEditorCanvasContextValue {
    return useContext(GraphEditorCanvasContext);
}
