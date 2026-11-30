import { useCallback, useRef, useState } from 'react';

import {
    canRedoEditorHistory,
    canUndoEditorHistory,
    clearEditorHistory,
    createEditorHistoryStack,
    duplicateNode,
    editorTreesEqual,
    END_NODE_ID,
    GRAPH_SELECTION_KIND,
    popEditorRedo,
    popEditorUndo,
    pushEditorHistory,
    type EditorHistoryStack,
    type EditorTree,
    type GraphSelection,
} from '@signalsafe/tree-spec-editor-core';

export type UseEditorHistoryResult = {
    tree: EditorTree | null;
    canUndo: boolean;
    canRedo: boolean;
    hasCopiedNode: boolean;
    commitTree: (next: EditorTree | null) => void;
    replaceTreeWithoutHistory: (next: EditorTree | null) => void;
    undo: () => boolean;
    redo: () => boolean;
    copySelectedNode: (selection: GraphSelection) => boolean;
        pasteCopiedNode: (
        setSelection: (next: GraphSelection) => void,
        setFocusNodeId: (id: string | null) => void,
    ) => boolean;
    duplicateNodeById: (
        nodeId: string,
        setSelection: (next: GraphSelection) => void,
        setFocusNodeId: (id: string | null) => void,
    ) => string | undefined;
};

export function useEditorHistory(isPublished: boolean, readOnly = false): UseEditorHistoryResult {
    const [tree, setTree] = useState<EditorTree | null>(null);
    const treeRef = useRef<EditorTree | null>(null);
    const historyRef = useRef<EditorHistoryStack>(createEditorHistoryStack());
    const copiedNodeIdRef = useRef<string | null>(null);
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    const [hasCopiedNode, setHasCopiedNode] = useState(false);

    const syncHistoryMeta = useCallback(() => {
        const stack = historyRef.current;
        setCanUndo(canUndoEditorHistory(stack));
        setCanRedo(canRedoEditorHistory(stack));
    }, []);

    const resetEditorHistory = useCallback(() => {
        clearEditorHistory(historyRef.current);
        copiedNodeIdRef.current = null;
        setHasCopiedNode(false);
        syncHistoryMeta();
    }, [syncHistoryMeta]);

    const commitTree = useCallback(
        (next: EditorTree | null) => {
            if (readOnly) return;
            const previous = treeRef.current;
            if (previous && next && !editorTreesEqual(previous, next)) {
                pushEditorHistory(historyRef.current, previous);
            }
            treeRef.current = next;
            setTree(next);
            syncHistoryMeta();
        },
        [syncHistoryMeta, readOnly],
    );

    const replaceTreeWithoutHistory = useCallback(
        (next: EditorTree | null) => {
            resetEditorHistory();
            treeRef.current = next;
            setTree(next);
        },
        [resetEditorHistory],
    );

    const undo = useCallback(() => {
        const current = treeRef.current;
        if (!current || isPublished || readOnly) return false;
        const result = popEditorUndo(historyRef.current, current);
        if (!result) return false;
        historyRef.current.future.unshift(result.currentSnapshot);
        treeRef.current = result.nextTree;
        setTree(result.nextTree);
        syncHistoryMeta();
        return true;
    }, [isPublished, readOnly, syncHistoryMeta]);

    const redo = useCallback(() => {
        const current = treeRef.current;
        if (!current || isPublished || readOnly) return false;
        const result = popEditorRedo(historyRef.current, current);
        if (!result) return false;
        historyRef.current.past.push(result.currentSnapshot);
        treeRef.current = result.nextTree;
        setTree(result.nextTree);
        syncHistoryMeta();
        return true;
    }, [isPublished, readOnly, syncHistoryMeta]);

    const copySelectedNode = useCallback((selection: GraphSelection) => {
        if (selection.kind !== GRAPH_SELECTION_KIND.NODE || !selection.id) return false;
        if (selection.id === END_NODE_ID) return false;
        copiedNodeIdRef.current = selection.id;
        setHasCopiedNode(true);
        return true;
    }, []);

    const pasteCopiedNode = useCallback(
        (
            setSelection: (next: GraphSelection) => void,
            setFocusNodeId: (id: string | null) => void,
        ) => {
            if (!tree || isPublished || readOnly) return false;
            const sourceId = copiedNodeIdRef.current;
            if (!sourceId) return false;
            const duplicated = duplicateNode(tree, sourceId);
            if (!duplicated) return false;
            commitTree(duplicated.nextTree);
            setSelection({ kind: GRAPH_SELECTION_KIND.NODE, id: duplicated.nextNodeId });
            setFocusNodeId(duplicated.nextNodeId);
            return true;
        },
        [tree, isPublished, readOnly, commitTree],
    );

    const duplicateNodeById = useCallback(
        (
            nodeId: string,
            setSelection: (next: GraphSelection) => void,
            setFocusNodeId: (id: string | null) => void,
        ) => {
            if (!tree || isPublished || readOnly) return undefined;
            const duplicated = duplicateNode(tree, nodeId);
            if (!duplicated) return undefined;
            commitTree(duplicated.nextTree);
            setSelection({ kind: GRAPH_SELECTION_KIND.NODE, id: duplicated.nextNodeId });
            setFocusNodeId(duplicated.nextNodeId);
            return duplicated.nextNodeId;
        },
        [tree, isPublished, readOnly, commitTree],
    );

    return {
        tree,
        canUndo,
        canRedo,
        hasCopiedNode,
        commitTree,
        replaceTreeWithoutHistory,
        undo,
        redo,
        copySelectedNode,
        pasteCopiedNode,
        duplicateNodeById,
    };
}
