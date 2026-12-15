import { useGraphEditorCanvas } from '../GraphEditorCanvasContext.js';
import { BaseEdge, EdgeLabelRenderer, getStraightPath, type EdgeProps, type Edge } from '@xyflow/react';
import { labelLanePath } from './labelLanePath.js';
import { DEFAULT_EDGE_LABEL_WIDTH } from '@signalsafe/tree-spec-editor-core';

export type WrappedEdgeData = {
    choiceId?: string;
    choiceLabel?: string;
    destinationId?: string;
    routeType?: 'straight' | 'step' | 'smoothstep';
    labelWidth?: number;
    labelOffsetY?: number;
}

/** Shared routing with a bounded HTML label, outside SVG's single-line text renderer. */
export function WrappedEdge(props: EdgeProps<Edge<WrappedEdgeData>>) {
    const { id, label, data, style, markerEnd, sourceX, sourceY, targetX, targetY, selected } = props;
    const { onSelectChoice, onSelectNode } = useGraphEditorCanvas();
    const choiceId = data?.choiceId;

    const straight = data?.routeType === 'straight';
    const y = straight || data?.labelOffsetY === undefined ? (sourceY + targetY) / 2 : targetY + data.labelOffsetY;
    const x = (sourceX + targetX) / 2;
    const radius = data?.routeType === 'step' ? 0 : 5;
    const path = straight ? getStraightPath(props)[0] : labelLanePath(
        { x: sourceX, y: sourceY }, { x: targetX, y: targetY }, y, radius,
    );
    return <>
        <BaseEdge id={id} path={path} style={style} markerEnd={markerEnd} interactionWidth={props.interactionWidth} />
        {label ? <EdgeLabelRenderer>
            <div className="graph-editor-edge-label nodrag nopan" data-edge-id={id}
                aria-current={selected ? 'true' : undefined}
                style={{ width: data?.labelWidth ?? DEFAULT_EDGE_LABEL_WIDTH, transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}>
                {choiceId ? <a href={`#choice-${encodeURIComponent(props.source)}-${encodeURIComponent(choiceId)}`} className="graph-editor-edge-label-choice"
                    onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        onSelectChoice(props.source, choiceId);
                    }}>{data?.choiceLabel ?? label}</a> : data?.choiceLabel ?? label}
                {data?.destinationId ? <> → <a className="graph-editor-edge-label-target"
                    href={`#node-${encodeURIComponent(data.destinationId)}`}
                    onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        onSelectNode?.(props.target);
                    }}>{data.destinationId}</a></> : null}
            </div>
        </EdgeLabelRenderer> : null}
    </>;
}

export const wrappedEdgeTypes = { straight: WrappedEdge, step: WrappedEdge, smoothstep: WrappedEdge };
