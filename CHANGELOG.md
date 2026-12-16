## 0.4.1 — 2026-12-16

- Seal the final coordinated graph canvas archive after dependency and documentation updates. The `v0.4.0` publish gate correctly rejected its stale archive hash before upload; that immutable tag remains unchanged and no 0.4.0 registry publication is claimed.
- Preserve the React Flow13 migration, strict public declarations, complete native coverage and trusted-publisher requirements.

## 0.4.0 — 2026-12-16

- Replace the `reactflow` 11 peer with maintained `@xyflow/react` ^13.1.0. Hosts must migrate their peer and stylesheet imports; React 18 and 19 remain supported.
- Use typed node/edge changesets, complete node/edge generic types, explicit color-mode forwarding and nullable programmatic viewport events without changing the public editor prop names or domain behavior.
- Give initial/metadata hydration and all viewport transitions one suppression lease authority. Preserve node/choice Undo during concurrent navigation, ignore stale cleanup, and retain contextual leases when equivalent selection objects are recreated.
- Await asynchronous viewport transitions and retain save suppression until both completion and the existing settling window. Clean up request leases on effect replacement/unmount, handle rejected navigation promises, and avoid releasing another live request.
- Package the complete compiler-resolved public declaration graph without changing public symbols, props or runtime JavaScript. Enforce exact optional types in every shipped declaration and actual public consumers on TypeScript 5.9/7 and React 18.0/19; retain negative checks for invalid unexported shipped declarations.
- Enable full library checking in source and actual packed React 18/19 consumers, covering every shipped declaration. Preserve strict coverage, dependency, Sonar and OIDC checks.

## 0.3.9 — 2026-12-03

Simplify canvas edge rendering without changing selection or arrow geometry. Enforce unexpected-console failures, locked npm tooling, CI timeouts, and current verified documentation.

## 0.3.8 — 2026-12-03

Add wrapped transparent edge labels, destination navigation, configurable outcome appearance and stable edge selection geometry.

# tree-spec-editor-react 0.3.7 — 2026-12-02

Render automatic Next links and host-supplied Markdown displays while retaining graph selection and history behavior.

# Changelog

## 0.3.6 — unpublished candidate (2026-11-29)

Qualify React 18.3.1 and 19.3.1. Commit canvas snapshots after React commits their nodes/edges, mutate history outside state updater callbacks, and retain the compiled loaded tree as the saved baseline. Renderer teardown in tests uses act; all behavioral assertions remain.


All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.4] - 2026-11-15

### Changed

- Reconcile reviewed Vite and Playwright updates, regenerate the exact graph example SVG, and adopt verified current TreeSpec/editor-core maintenance dependencies.
- Preserve current public types, read-only protections, save-failure behavior and stronger upstream quality gates; refresh current compatibility and release documentation.

## [0.3.3] - 2026-10-21

### Changed

- Add optional read-only editing gates and observable save failures while retaining unsaved changes and avoiding automatic retries of the same failed payload. Preserve the audited hook/type boundaries and require TreeSpec `^0.4.4` and editor-core `^0.2.3`.
- Refresh current README, release preparation and package compatibility documentation.

## [0.3.3-r42.1] - 2026-10-18

### Added

- Explicit hook `readOnly` capability and effective `state.readOnly`, independent of actual publication metadata. Blocks graph edits, history mutations, persistence actions and autosave; selection, preview and validation remain available.
- Optional `onSaveError(error: unknown)` observer and nullable `state.saveError`. Failed saves resolve safely for void toolbar/shortcut callers, preserve unsaved graph and saved baseline, and report existing dirty status. Observer failures are contained.

### Fixed

- Keep the failed payload unsaved without silently retrying it on an autosave state rerender. Explicit Save can retry; a new edit may schedule a new autosave.

This is an isolated local candidate; no registry release or host adoption is implied.

## [0.3.2] - 2026-10-09

### Changed

- Depend on `@signalsafe/tree-spec` `^0.4.1` and `@signalsafe/tree-spec-editor-core` `^0.2.2` so consumers resolve a single copy of each.

## [0.3.1] - 2026-09-08

### Changed

- Adopt `@signalsafe/tree-spec-editor-core` **^0.2.1** so consumers receive the
  corrected cycle-with-an-exit terminal-path behavior.

## [0.3.0] - 2026-09-08

### Added

- Optional revision-aware save results with typed conflict state while keeping
  transport, merging, and persistence in the host adapter.

## [0.2.5] - 2026-08-28

### Added

- A package-boundary test that verifies every external runtime import is declared and Bootstrap remains excluded.

### Changed

- Require `@signalsafe/tree-spec` **^0.3.4** and `@signalsafe/tree-spec-editor-core` **^0.1.6**.
- Raise the minimum supported Node.js to **>=22.12.0** and run the CI matrix on Node **22** and **24** only; Node 20 is dropped because of GitHub Actions deprecation.

## [0.2.4] - 2026-08-28

### Fixed

- Verify generated documentation images with a stable fingerprint of the live demo, compiled editor modules, and stylesheet inputs while still rendering the real component tree in CI.

## [0.2.3] - 2026-08-28

### Fixed

- Generate the live-canvas documentation SVG from versioned CSS source files instead of browser-normalized CSS so the checked-in image is reproducible on macOS and Linux CI.

## [0.2.2] - 2026-08-28

### Added

- A live-canvas documentation demo and generated TreeSpec example-flow SVG.

### Changed

- Updated the TypeScript 7-compatible build configuration and current CI action dependencies.

## [0.2.1] - 2026-06-28

### Fixed

- Removed the React Flow CSS side-effect import from the built library entrypoint so native Node ESM package imports do not fail on `.css` files.

### Notes

- Host applications that want React Flow default styling should import `reactflow/dist/style.css` from their own app entrypoint.
- No React component API changes.
- No Bootstrap or UI framework dependencies were added.

## [0.2.0] - 2026-06-28

### Changed

- Removed Bootstrap-specific runtime styling assumptions from the React tree-spec editor components.
- Replaced Bootstrap class coupling with UI-kit-agnostic `graph-editor-*` class hooks.
- Updated internal SignalSafe dependency ranges for the current package release line:
  - `@signalsafe/tree-spec@^0.3.3`
  - `@signalsafe/tree-spec-editor-core@^0.1.4`
- Raised the supported Node.js baseline to Node 22.12+.

### Added

- Added tests to guard against reintroducing Bootstrap-specific class names or dependencies.
- Added package smoke checks for the built and packed artifact.

### Fixed

- Addressed SonarCloud maintainability findings by marking graph editor canvas component props as read-only across prompt/end node renderers, choice rows, the canvas context menu, and the main editor shell.
- Addressed SonarCloud consistency findings by using `export…from` for public barrel re-exports.

### Notes

- This release does not include `react-bootstrap` or `bootstrap`.
- Host applications are responsible for providing their own styling for the emitted `graph-editor-*` hooks.
- This package should be published before `@signalsafe/tree-spec-editor@0.3.0`.

## [0.1.3] - 2026-06-26

### Fixed

- Clear monorepo `paths` from standalone `tsconfig.build.json` so local `yarn build` works outside the monorepo.

### Changed

- Standardize development on Yarn 1.22.22 (`packageManager`, README dev commands).
- Bump `@signalsafe/tree-spec` to `^0.3.2` and `@signalsafe/tree-spec-editor-core` to `^0.1.3`.

## [0.1.2] - 2026-06-26

### Added

- `SECURITY.md`, Dependabot, `CHANGELOG.md`, updated [RELEASING.md](./RELEASING.md).
- Expanded React package test coverage.
- Package artifact smoke test (`yarn smoke:package`).

### Changed

- `sideEffects` for React Flow CSS; README/CSS docs (Batch 4).

### CI

- Checks and tests on every PR; Sonar **`scan`** is label-gated on PRs and runs on tag push and manual dispatch (Batch 1).
- Publish only from manual **`main`** dispatch or **`v*`** tags (not PR labels); publish requires **`checks`**, **`tests`**, and **`scan`**.

[Unreleased]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.3.2...HEAD
[0.3.1]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.2.5...v0.3.0
[0.2.5]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.2.4...v0.2.5
[0.2.4]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/compare/v0.1.3...v0.2.0
[0.1.3]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/releases/tag/v0.1.3
[0.1.2]: https://github.com/SignalSafeSoftware/tree-spec-editor-react/releases/tag/v0.1.2

Prompt nodes use the shared outlined question-bubble icon beside their key, with a Prompt tooltip and accessible label.

`renderNodeDisplay(node)` lets a host render sanitized Markdown using its existing content renderer. Choice-free `node` continuations use a separate non-editable Next edge, never a fabricated choice transition.

## Unreleased

- Share terminal-outcome colors between canvas choice badges and edges; preserve colors when selected.

- Local: wrap canvas edge labels using authored label width and reserve label space during automatic layout.

- Select linked choices from canvas edges and keyboard-accessible edge labels.

- Split edge labels into choice controls and destination links that select the target node.
