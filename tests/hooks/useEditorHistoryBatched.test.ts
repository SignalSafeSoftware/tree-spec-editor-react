// @vitest-environment jsdom
import React from 'react';
import { expect, it } from 'vitest';
import { act, render, type RenderResult } from '@testing-library/react';
import { decompileTreeSpec } from '@signalsafe/tree-spec';
import { useEditorHistory, type UseEditorHistoryResult } from '../../src/hooks/useEditorHistory';

it('keeps synchronous commit/undo/redo and consecutive batched undo operations in stack order', async () => {
    const initial=decompileTreeSpec({wire_version:1,start_node:'one',nodes:{one:{type:'prompt',prompt:'Initial',choices:[]}},transitions:[]});
    const initialNode=initial.nodes.one;if(!initialNode)throw new Error('Missing initial node');
    const first={...initial,nodes:{...initial.nodes,one:{...initialNode,prompt:'First'}}};
    const second={...first,nodes:{...first.nodes,one:{...first.nodes.one,prompt:'Second'}}};
    let latest: UseEditorHistoryResult | undefined,view:RenderResult|undefined;
    function Boundary(){latest=useEditorHistory(false);return null;}
    await act(async()=>{view=render(React.createElement(Boundary));});
    await act(async()=>latest?.replaceTreeWithoutHistory(initial));
    await act(async()=>{latest?.commitTree(first);expect(latest?.undo()).toBe(true);expect(latest?.redo()).toBe(true);});
    expect(latest?.tree?.nodes.one?.prompt).toBe('First');
    await act(async()=>latest?.commitTree(second));
    await act(async()=>{expect(latest?.undo()).toBe(true);expect(latest?.undo()).toBe(true);});
    expect(latest?.tree?.nodes.one?.prompt).toBe('Initial');
    await act(async()=>{expect(latest?.redo()).toBe(true);expect(latest?.redo()).toBe(true);});
    expect(latest?.tree?.nodes.one?.prompt).toBe('Second');
    await act(async()=>view?.unmount());
});
