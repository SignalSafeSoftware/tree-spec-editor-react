# Release candidate: @signalsafe/tree-spec-editor-react 0.4.0

This unpublished source candidate replaces the React Flow 11 peer with `@xyflow/react` ^13.1.0 (development pin 13.1.0). React 18 and React 19 remain supported. The package retains its public editor prop names, domain tree model, read-only guards, selection, history, autosave and viewport behavior. Its owning canvas callbacks and node/edge types now use the maintained React Flow APIs.

Hosts must replace the `reactflow` peer and its CSS import. Import the complete default `@xyflow/react/style.css` from the host entrypoint; `@xyflow/react/xy-theme.css` is an alternative complete theme. Built package JavaScript continues to import no CSS. Existing unlayered theme rules override React Flow's `xyflow` layer. See the [README migration instructions](../README.md#react-flow-css-host-owned).

Source compilation and actual packed consumers use `skipLibCheck: false`. Packed-consumer checks include every shipped declaration, including declarations not reached through the root export, so React namespace errors cannot hide behind the public entrypoint. Node 22 and 24 CI retain both the owner React 19 suite and the isolated React 18 cohort, all native coverage thresholds, dependency auditing, exact-revision Sonar and OIDC publication guards.

No registry release, tag or publication is implied by this candidate. Caller integrations use explicitly qualified immutable archives until a separately authorized registry release. Historical approved archive/version records remain unchanged. See [RELEASING.md](../RELEASING.md) for publication requirements.

Viewport transitions await React Flow 13 promises and retain the existing minimum settling windows. Rejections preserve best-effort navigation behavior while releasing the request after the window; cleanup removes only its own lease and ignores late completion so overlapping requests retain suppression. Missing-node focus no longer leaves suppression stuck. These lifecycle cases have deferred success, rejection, unmount and overlap regressions.

## Historical 0.3.6 candidate

The qualified React 18/19 hooks preserve synchronous history authority, batched undo/redo order and autosave identity boundaries. The coordinated dependency minimums match the reviewed learning-package integration.

Normal published registry dependencies and genuine frozen locks are required before this candidate is tagged. Hosted CI, Sonar, packed-consumer checks and the exact archive gate remain enforced. The existing OIDC publisher is preserved; this release does not deploy a website or gallery.

See [RELEASING.md](../RELEASING.md) for publisher and protected-branch requirements. Registry availability is established only by successful publication and downloaded-archive verification.

## Historical release and state record


The previous snapshot below is retained for context; its version and publication
status statements apply to that earlier snapshot.

### Release candidate: @signalsafe/tree-spec-editor-react 0.3.4

The published baseline is 0.3.3. Reconcile reviewed Vite and Playwright updates, regenerate the exact graph example SVG, and adopt verified current TreeSpec/editor-core maintenance dependencies. Existing public exports and runtime behavior remain compatible. The source was reconciled with current remote refactors and additional regression tests while preserving original uncommitted work separately.

The coordinated normal-registry dependency sequence is TreeSpec 0.4.5, editor-core 0.2.4, editor-react 0.3.4, then the deliberately breaking editor-shell 0.5.0 export rename. Theme 0.3.8 is CSS-only and compatible. This package does not add an application domain, storage or provider boundary; hosts retain authorization, persistence and custom field controls.

Run strict types, full package tests with their existing enforced coverage thresholds and actual packed-consumer checks. React graph documentation images must be regenerated and pass their source fingerprint gate after dependency or metadata changes. Existing hosted checks, Sonar and exact archive/version tags remain release requirements. Candidate metadata alone is not publication or host-adoption evidence.
