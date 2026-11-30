import React from 'react';
import { expect, it, vi } from 'vitest';
import { TestRenderer, act } from '../reactTestRenderer';
import { compileTreeSpec, decompileTreeSpec } from '@signalsafe/tree-spec';
import { AUTOSAVE_STATUS } from '@signalsafe/tree-spec-editor-core';
import { useEditorAutosave } from '../../src/hooks/useEditorAutosave';

it.each([AUTOSAVE_STATUS.DIRTY,AUTOSAVE_STATUS.SAVED])('retains the clean baseline indicator from %s without saving again', async (currentStatus) => {
    const tree=decompileTreeSpec({wire_version:1,start_node:'one',nodes:{one:{type:'prompt',prompt:'Draft',choices:[]}},transitions:[]});
    const status=vi.fn(),save=vi.fn(async()=>{});
    function Boundary(){useEditorAutosave({enableAutosave:true,autosaveDebounceMs:10,entityId:'version',tree,isPublished:false,saving:false,publishing:false,autosaveStatus:currentStatus,setAutosaveStatus:status,lastSavedKeyRef:{current:JSON.stringify(compileTreeSpec(tree))},saveDraftRef:{current:save}});return null;}
    let view: ReturnType<typeof TestRenderer.create> | undefined;
    await act(async()=>{view=TestRenderer.create(React.createElement(Boundary));});
    if(currentStatus===AUTOSAVE_STATUS.SAVED)expect(status).not.toHaveBeenCalled();else expect(status).toHaveBeenCalledExactlyOnceWith(AUTOSAVE_STATUS.IDLE);expect(save).not.toHaveBeenCalled();
    await act(async()=>view?.unmount());
});

it.each(['saving','publishing'] as const)('does not schedule autosave while %s already owns the command', async (pending) => {
    const tree=decompileTreeSpec({wire_version:1,start_node:'one',nodes:{one:{type:'prompt',prompt:'Draft',choices:[]}},transitions:[]});
    const status=vi.fn(),save=vi.fn(async()=>{});
    function Boundary(){useEditorAutosave({enableAutosave:true,autosaveDebounceMs:10,entityId:'version',tree,isPublished:false,saving:pending==='saving',publishing:pending==='publishing',autosaveStatus:AUTOSAVE_STATUS.DIRTY,setAutosaveStatus:status,lastSavedKeyRef:{current:''},saveDraftRef:{current:save}});return null;}
    let view: ReturnType<typeof TestRenderer.create> | undefined;
    await act(async()=>{view=TestRenderer.create(React.createElement(Boundary));});
    expect(status).not.toHaveBeenCalled();expect(save).not.toHaveBeenCalled();
    await act(async()=>view?.unmount());
});
