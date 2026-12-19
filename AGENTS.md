# Development rules

## Scope

`@signalsafe/tree-spec-editor-react` is the React Flow canvas and editor hooks built on `@signalsafe/tree-spec-editor-core`. It owns canvas nodes, edges, selection, history and autosave hooks. Inspector panels, modals and toolbars belong to `tree-spec-editor`; stylesheets belong to `tree-spec-editor-theme-bootstrap`.

- UI-kit agnostic: emit semantic `graph-editor-*` class names and slots; never import react-bootstrap or ship CSS here.
- Host needs go through optional props, render slots or class hooks, not host-specific branches. Follow `.codex/skills/editor-extension-points/SKILL.md` and `.codex/skills/react-solid-principles/SKILL.md`.
- Keep `@signalsafe/tree-spec` and `@signalsafe/tree-spec-editor-core` on the current minor ranges so consumers resolve one copy of each.

## Quality gates

Run `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:coverage`, `npm run docs:check` and `npm run smoke:package` on Node 22 and 24. Coverage includes runtime, authored smoke/release tools, the documentation preview and native executable configuration. The shared Python verifier has its own isolated 100% branch-coverage report; required CI reconciles every eligible tracked source with its native report and exact-revision Sonar evidence. Update the pinned version assertion in `tests/package-metadata.test.ts` when bumping.

## Releases

Follow `.codex/skills/ecosystem-release/SKILL.md`. Never tag, publish or push without explicit user approval.

<!-- shared-sonar-policy:start -->

## Required Sonar and dependency verification

Before completing package code, configuration or dependency changes, read and
follow the
[shared Sonar code and dependency audit](.codex/skills/sonar-code-audit/SKILL.md).
This is a required completion and merge check, even when CI and the quality
gate pass.

Use fresh evidence for the final revision and inspect code issues, security
hotspots and the separate dependency-risk inventory, including new advisories
against unchanged dependencies. Cover owned languages/manifests and
direct/transitive production/development dependencies. Reconcile repository and
provider inventories. Require zero unresolved actionable findings/risks and 100%
overall/new coverage for eligible owned authored executable code, including
scripts/examples and nested languages. Enforce raw uncovered counts and complete
inventories in CI; a runtime-only report or rounded badge is insufficient. Fix
all in-scope findings or record an evidence-backed, properly reviewed false-positive
or safe disposition; Accepted genuine risk remains incomplete. Explicitly report remaining
risks and unavailable verification. Preserve stronger existing gates and run the
owning package's required checks. A skill instruction or passing gate does not
establish that the actual findings were reviewed.

Enforce the shared OIDC publication policy in required CI and every eligible
publication path. Reject token fallbacks and unexpected/wildcard/obsolete trusted
publishers. Publishing requires a complete reviewed registry inventory no older
than seven days; recorded evidence is not a live registry query. Keep archived
and RuleAtlas repositories excluded and preserve stronger package requirements.
<!-- shared-sonar-policy:end -->

## Generated code

When preparing a commit, reviewing generated files or changing generation or artifact tracking, follow [Generated code hygiene](.codex/skills/generated-code-hygiene/SKILL.md).
