import React from 'react';
import Canvas, {
    useTreeSpecEditor, OUTCOME_APPEARANCE, getOutcomeAppearance,
    type TreeSpecGraphEditorProps, type AdapterValidationIssue, type GraphEditorVersionInfo,
    type TreeSpecEditorAdapter, type TreeSpecSaveConflict, type TreeSpecSaveResult,
    type UseTreeSpecEditorActions, type UseTreeSpecEditorOptions,
    type UseTreeSpecEditorResult, type UseTreeSpecEditorState,
} from '@signalsafe/tree-spec-editor-react';

const tree: TreeSpecGraphEditorProps['tree'] = {
    start_node: 'start',
    nodes: { start: { id: 'start', type: 'prompt', prompt: 'Start', choices: [] } },
    transitions: [],
};
const props: TreeSpecGraphEditorProps = {
    tree, onChange: () => {}, readOnly: true, colorMode: 'dark',
    renderNodeDisplay: node => <span>{node.id}</span>,
};
export const publicCanvas = <Canvas {...props} />;
export const outcome = getOutcomeAppearance('safe', OUTCOME_APPEARANCE);
export type PublicContracts = [AdapterValidationIssue, GraphEditorVersionInfo, TreeSpecEditorAdapter, TreeSpecSaveConflict, TreeSpecSaveResult];
export function usePublicEditor(options: UseTreeSpecEditorOptions): UseTreeSpecEditorResult {
    const result = useTreeSpecEditor(options);
    const state: UseTreeSpecEditorState = result;
    const actions: UseTreeSpecEditorActions = result.actions;
    actions.triggerResetView();
    return { ...state, actions };
}
