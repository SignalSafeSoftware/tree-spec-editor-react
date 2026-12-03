import { type OutcomeAppearanceTable, getOutcomeAppearance } from '../outcomeAppearance.js';
import { TERMINAL_OUTCOME } from '@signalsafe/tree-spec';
import {
    END_NODE_ID,
    getEdgeLabelSize,
    EDGE_LABEL_GAP,
    choiceIdFromHandle,
    resolveDefaultEdgeType,
    resolveEffectiveEdgeType,
    resolveEdgeStrokeColor,
    shouldShowEdgeLabel,
    type EditorTree,
    type EditorTransition,
} from '@signalsafe/tree-spec-editor-core';
import type { Edge } from 'reactflow';

import {
    CHOICE_HANDLE_PREFIX,
    TARGET_HANDLE_ID,
} from './constants.js';
import { buildEdgeMarker, buildEdgeStyle, resolveEdgePathStroke } from './edgeStyle.js';

export function edgeLabelForTransition(tree: EditorTree, t: EditorTransition): string {
    const node = tree.nodes[t.fromNodeId];
    const choice = node?.choices?.find((c) => c.id === t.fromChoiceId);
    const base = choice?.label || t.fromChoiceId;
    if (t.toNodeId === END_NODE_ID) {
        return `${base}  →  END`;
    }
    return base;
}

export function buildEdgesFromTransitions(tree: EditorTree, getChoiceOutcome?: (nodeId: string, choiceId: string) => string | undefined, outcomeAppearance?: OutcomeAppearanceTable): Edge[] {
    const edges: Edge[] = tree.transitions.map((t) => {
        const node = tree.nodes[t.fromNodeId];
        const choice = node?.choices?.find((c) => c.id === t.fromChoiceId);
        const showLabel = choice ? shouldShowEdgeLabel(choice) : true;
        const outcomeColor = getOutcomeAppearance(getChoiceOutcome?.(t.fromNodeId,t.fromChoiceId) ?? (t.toNodeId === END_NODE_ID ? t.outcome : undefined), outcomeAppearance)?.color;
        const strokeColor = outcomeColor ?? (choice ? resolveEdgeStrokeColor(choice) : undefined);
        const edgeType = choice
            ? resolveEffectiveEdgeType(choice, tree._meta)
            : resolveDefaultEdgeType(tree._meta);
        const text = edgeLabelForTransition(tree, t);
        const size = getEdgeLabelSize(choice, text);
        const siblings = tree.transitions.filter(item => item.toNodeId === t.toNodeId);
        const sizes = siblings.map(item => {
            const sibling = tree.nodes[item.fromNodeId]?.choices.find(candidate => candidate.id === item.fromChoiceId);
            return sibling && !shouldShowEdgeLabel(sibling) ? 0 : getEdgeLabelSize(sibling, edgeLabelForTransition(tree, item)).height + EDGE_LABEL_GAP;
        });
        const index = siblings.indexOf(t);
        const labelOffsetY = sizes.slice(0, index).reduce((sum, height) => sum + height, 0) + (size.height + EDGE_LABEL_GAP) / 2 - sizes.reduce((sum, height) => sum + height, 0) / 2;
        const style = buildEdgeStyle(strokeColor);
        const markerStroke = resolveEdgePathStroke(style);

        return {
            id: t.id,
            source: t.fromNodeId,
            target: t.toNodeId,
            sourceHandle: `${CHOICE_HANDLE_PREFIX}${t.fromChoiceId}`,
            targetHandle: TARGET_HANDLE_ID,
            reconnectable: 'target',
            type: edgeType,
            label: showLabel ? edgeLabelForTransition(tree, t) : undefined,
            labelShowBg: true,
            data: { labelWidth: size.width, labelOffsetY, routeType: edgeType, choiceId: choice?.id, choiceLabel: choice?.label || t.fromChoiceId, destinationId: t.toNodeId },
            markerEnd: buildEdgeMarker(markerStroke),
            style,
        };
    });
    for (const node of Object.values(tree.nodes)) {
        if (node.type !== 'node' || !node.next || !Object.prototype.hasOwnProperty.call(tree.nodes, node.next)) continue;
        const style = buildEdgeStyle(undefined);
        edges.push({id: `automatic:${node.id}`, source: node.id, target: node.next, sourceHandle: 'automatic', targetHandle: TARGET_HANDLE_ID, label: 'Next', data: { routeType: resolveDefaultEdgeType(tree._meta), destinationId: node.next }, focusable: false, deletable: false, reconnectable: false, type: resolveDefaultEdgeType(tree._meta), style: {...style, pointerEvents: 'none'}, markerEnd: buildEdgeMarker(resolveEdgePathStroke(style))});
    }
    return edges;
}

export function buildTransitionsFromEdges(edges: Edge[], existing: EditorTransition[]): EditorTransition[] {
    const existingById = new Map(existing.map((t) => [t.id, t] as const));
    return edges
        .filter((e) => e.source && e.target && e.source !== END_NODE_ID && e.sourceHandle !== 'automatic')
        .map((e) => {
            const fromChoiceId = choiceIdFromHandle(e.sourceHandle);
            const prior = existingById.get(String(e.id));
            return {
                id: String(e.id),
                fromNodeId: String(e.source),
                fromChoiceId: fromChoiceId,
                toNodeId: String(e.target),
                outcome: String(e.target) === END_NODE_ID ? (prior?.outcome ?? TERMINAL_OUTCOME.AT_RISK) : undefined,
            } satisfies EditorTransition;
        })
        .filter((t) => t.fromChoiceId.length > 0);
}
