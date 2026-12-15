# @signalsafe/tree-spec-editor-react

Unpublished 0.3.6 candidate: Qualify React 18.3.1 and 19.3.1. Commit canvas snapshots after React commits their nodes/edges, mutate history outside state updater callbacks, and retain the compiled loaded tree as the saved baseline. Renderer teardown in tests uses act; all behavioral assertions remain. No publication or host adoption is implied; local verification uses explicit sealed upstream archives until release-order lockfiles can be regenerated normally.

Current source and planned customer-subdomain impact: [current-state summary](docs/current-release-candidate.md).

Headless **React + React Flow** layer for the SignalSafe TreeSpec graph editor: canvas component, orchestration hook, and wiring to `@signalsafe/tree-spec-editor-core`.

| | |
|---|---|
| **npm** | `@signalsafe/tree-spec-editor-react` |
| **GitHub** | [SignalSafeSoftware/tree-spec-editor-react](https://github.com/SignalSafeSoftware/tree-spec-editor-react) |
| **Peer deps** | `react`, `react-dom`, `reactflow` (^18 / ^11) — **no UI library required** |

## UI-kit agnostic canvas

The React Flow canvas uses **semantic HTML** and **`graph-editor-*` class hooks** only. It does **not** require Bootstrap CSS, Bootstrap Icons, or any component library.

**Host applications own styling.** Map `graph-editor-*` in your theme, or pass `className` on `TreeSpecGraphEditor` for layout/sizing. See [docs/UI_KIT_AGNOSTIC_CANVAS.md](./docs/UI_KIT_AGNOSTIC_CANVAS.md).

## What this package does

- Renders **`TreeSpecGraphEditor`** (React Flow canvas, custom nodes/edges, selection).
- Exposes **`useTreeSpecEditor`** for load/validate/autosave/publish orchestration (host injects adapter callbacks).
- Re-exports core editor types used by the hook.

## What this package does not do

- Sidebar panels, modals, toolbars, or UI-kit chrome — use `@signalsafe/tree-spec-editor` or your own UI shell.
- Routing, HTTP, authentication, or persistence — host app provides adapter implementations.
- Wire compile/publish to a backend without your adapter code.

## Install

```bash
npm install @signalsafe/tree-spec-editor-react @signalsafe/tree-spec-editor-core @signalsafe/tree-spec react react-dom reactflow
```

### React Flow CSS (host-owned)

This package **does not** import `reactflow/dist/style.css` from built JavaScript. Native Node ESM imports of `@signalsafe/tree-spec-editor-react` therefore do not fail on `.css` file extensions.

Host applications that want React Flow default styling should import the stylesheet from their own app entrypoint:

```ts
import "reactflow/dist/style.css";
```

If you use `@signalsafe/tree-spec-editor` as the authoring shell, map `graph-editor-*` canvas hooks in host CSS — Bootstrap is optional and host-owned.

## Quick start

```tsx
import { useState } from "react";
import TreeSpecGraphEditor from "@signalsafe/tree-spec-editor-react";
import {
    END_NODE_ID,
    type EditorTree,
} from "@signalsafe/tree-spec-editor-core";

const initialTree: EditorTree = {
    start_node: "start",
    nodes: {
        start: {
            id: "start",
            type: "prompt",
            prompt: "Example prompt",
            choices: [{ id: "done", label: "Finish" }],
            position: { x: 40, y: 120 },
        },
    },
    transitions: [
        {
            id: "t1",
            fromNodeId: "start",
            fromChoiceId: "done",
            toNodeId: END_NODE_ID,
            outcome: "safe",
        },
    ],
};

export function ExampleCanvas() {
    const [tree, setTree] = useState(initialTree);
    return (
        <TreeSpecGraphEditor
            tree={tree}
            onChange={setTree}
            className="graph-editor-canvas-root my-canvas-host"
        />
    );
}
```

For full authoring flows (load/save/validate), compose **`useTreeSpecEditor`** with your adapter — see tests and `@signalsafe/tree-spec-editor` for a reference shell.

### Revision-aware saves

Adapters may implement optional `saveVersion` for optimistic-concurrency
handling. It receives the baseline and local compiled TreeSpec and returns
`{ status: "saved" }` or a typed `{ status: "conflict", remoteTreeSpec,
message? }`. The hook exposes a conflict through `saveConflict` without
overwriting local edits. Hosts own revision tokens, three-way merging,
transport, persistence, and conflict UI; adapters that omit `saveVersion`
continue to use the compatible `updateVersion` callback.

## Public exports

| Export | Purpose |
|---|---|
| `default` / `TreeSpecGraphEditor` | React Flow canvas |
| `TreeSpecGraphEditorProps` | Canvas props |
| `useTreeSpecEditor` | Stateful editor orchestration |
| `TreeSpecEditorAdapter`, `UseTreeSpecEditorResult`, … | Adapter and hook types |
| `TreeSpecSaveResult`, `TreeSpecSaveConflict` | Optional typed save/conflict result |

Import from `@signalsafe/tree-spec-editor-react` only (no subpath exports).

## Documentation preview

The graph image below is generated from the live example data with the built
`TreeSpecGraphEditor` component. The browser-backed generator captures the
same React Flow canvas that this package exports, including the editor's
virtual `END` node.

![TreeSpec editor example flow](./docs/tree-spec-example-flow.svg)

Run `yarn docs:images` to regenerate the image locally. CI runs
`yarn docs:check` with Chromium to keep the committed asset in sync.

## Package boundaries

| Layer | Package |
|---|---|
| Wire | `@signalsafe/tree-spec` |
| Editor model | `@signalsafe/tree-spec-editor-core` |
| **React canvas (this package)** | `@signalsafe/tree-spec-editor-react` |
| Authoring shell | `@signalsafe/tree-spec-editor` |

## Canvas selection behavior

| Selection | Inspector context | Contextual zoom (default on) |
|---|---|---|
| Node | selected node | fits node in viewport |
| Edge | source node + focused choice | viewport unchanged |
| Choice | `focusChoiceId` set | fits parent node when selected |

Pass `contextualZoom={false}` to disable automatic viewport fitting.

## Development

Published runtime code requires Node.js **>=22.12.0** (`engines.node`). The development DOM harness requires Node **22.22.2+** or **24.15.0+**; use a current patch of either CI line. CI runs checks, tests, and smoke on Node **22** and **24**; publish uses Node **24**.

Use the declared npm version and frozen lockfile. Builds and type checks resolve `@signalsafe/*` from installed packages so the standalone repository verifies the same declarations as consumers.

React component and hook tests use React Testing Library with a real jsdom DOM.
Interactions dispatch DOM events, rerenders retain component state, and cleanup
unmounts every root. Console warnings still fail tests. React and React DOM,
their types and the DOM test tools form one dependency update group; the package
continues to accept React 18 and 19 as host-owned peers.

```bash
npm ci --ignore-scripts --engine-strict
npm run build
npm run test:coverage
npm run typecheck
npm run docs:check
npm run smoke:package
```

Coverage requires 100% per file for runtime code, authored smoke/release tools and the documentation preview. The coverage command also measures the executable Vitest configuration with Node's native runner. Required CI adds the independently covered shared Python verifier and reconciles all eligible sources with native reports, exact-revision Sonar findings, raw coverage counters and dependency risks. Missing analysis or unknown evidence fails package completion.

## Security

See [SECURITY.md](./SECURITY.md). Host applications must authenticate users, authorize edits, and validate TreeSpec JSON server-side before publish.

## Changelog and releases

- [CHANGELOG.md](./CHANGELOG.md)
- [RELEASING.md](./RELEASING.md)

## Related packages

- [`@signalsafe/tree-spec-editor-core`](https://github.com/SignalSafeSoftware/tree-spec-editor-core) — framework-agnostic editor helpers.
- [`@signalsafe/tree-spec-editor`](https://github.com/SignalSafeSoftware/tree-spec-editor) — UI-kit agnostic authoring shell (panels, modals, toolbar).


### Explicit read-only and failed saves (local 0.3.3-r42.1 candidate)

`useTreeSpecEditor` accepts optional `readOnly?: boolean` and `onSaveError?: (error: unknown) => void`. Default editing behavior is unchanged. Pass explicit readOnly for retained definitions that cannot be edited even when `is_published` is false. Bind canvas/inspector editing controls to returned `readOnly`; display publication metadata from returned `isPublished`. Explicit readOnly blocks graph/history changes and save/publish/snapshot/restore/clone writes, including keyboard and autosave paths. Selection, preview, validation and read-only inspection remain available. Already dispatched network writes cannot be cancelled by changing this option.

Save failures retain the local graph and saved baseline, clear `saving`, set existing autosave status `dirty`, expose nullable `saveError`, and invoke the optional error observer with the original rejection. A null/undefined rejection becomes a generic Error in state. Save resolves after failure so void toolbar/keyboard callers do not produce an unhandled rejection; observer rejection is contained too. Retry explicitly with Save; success clears saveError and marks saved. The same failed payload is not silently autosaved again; a new edit may debounce normally. The host owns failure wording, command recovery and authorization.

## Release and compatibility

Release `0.3.4` is a compatible maintenance update over published `0.3.3`. It adopts verified current dependencies and reviewed tooling without changing the public authoring model or host responsibilities. React 18 / React Flow 11 support and current read-only/save-failure contracts remain. See [release preparation](./RELEASING.md) for exact quality, artifact and publication gates.

See the [current release documentation](docs/current-release-candidate.md) for release-specific compatibility and verification boundaries.

`renderNodeDisplay(node)` lets a host render sanitized Markdown using its existing content renderer. Choice-free `node` continuations use a separate non-editable Next edge, never a fabricated choice transition.

### Outcome appearance

`OUTCOME_APPEARANCE` defines the shared terminal-outcome labels and colors: at_risk orange, safe green, compromised red. Canvas choice badges, edge paths and arrowheads use this table. Outcome colors take priority over custom edge strokes for terminal transitions; choices without outcomes remain neutral. Selected edges retain their color and use a thicker stroke. This is presentation only and does not change TreeSpec documents.

Canvas edge labels support per-choice `render_hints.editor.labelWidth` (80–600px, default 200px). Automatic layout reserves horizontal room for wrapping labels and separates incoming labels into lanes; label positions follow their connected nodes. These hints do not affect learner text.

`onNodeNavigate(nodeId)` lets destination links use the host’s shared select-and-focus action. Without it, destination links retain the `onSelect` node-selection fallback.

`getChoiceOutcome(nodeId, choiceId)` optionally supplies host-authored choice classifications for edge and badge colors, including continuing routes; routing outcomes remain unchanged.

The canvas accepts an optional `outcomeAppearance` table, keyed by the values returned by `getChoiceOutcome`. Each definition supplies `label`, `color`, and `textColor`; edges and choice badges use the same definition. Hosts own catalog persistence and assessment policy. Omitting the table retains the default outcome appearance.
