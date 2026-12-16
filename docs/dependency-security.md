# React Flow 13 source candidate — December 14, 2026

Candidate 0.4.0 replaces the legacy React Flow 11 peer with maintained `@xyflow/react` ^13.1.0 (development pin 13.1.0). Both React 18 and 19 remain supported. Source and packed-consumer library checking is enabled, and the packed check includes all shipped declarations, including those not exported from the root. A regression fixture compiles a deliberately broken unexported declaration with the real TypeScript compiler to prove the gate rejects unresolved JSX namespaces. Hosted exact-revision Sonar and full dependency/coverage inventory remain required before merge; local success does not substitute for provider evidence. No registry publication or historical archive replacement is implied.

## Historical dependency review

# Dependency and analysis review — December 13, 2026

The required `Checks (Node 22)` and `Checks (Node 24)` contexts now require the
existing build, test, documentation, package smoke and eligible Sonar jobs. The
build checks run `npm audit --package-lock-only --include=dev --include=optional
--include=peer --audit-level=info`; audit failures fail those required contexts.
The existing fork secret boundary, quality-gate wait and tag-only publication
condition remain. A missing eligible Sonar result is a failure, not a clean scan.

## Dependency inventory

This repository owns one npm manifest and lockfile. It contains no nested
package manifests, other language dependency manifests or vendored JavaScript.
The full-lock audit includes development, peer and platform-specific optional
records. Its current zero npm findings do not supersede advisories absent from
the npm service or establish a clean private Sonar dependency inventory.
Neither jsdom nor Undici is present in this graph. The dependency-review job
retains its existing high-severity PR comparison and disabled license check.
No prohibited-license policy or dedicated malicious-package scanner was found;
license metadata and a successful install are not legal or malicious-package
clearance. Final provider inventory remains a separate check.

## Picomatch 4.0.7 context

The active [CVE-2026-138148 advisory](https://github.com/advisories/GHSA-xf29-59h2-f9gj)
describes excluded names evading globstar deny patterns. No published fixed
version is identified. The separately
[withdrawn CVE-2026-112366](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
does not dispose of this active advisory.

Installed Vite 8.4.4 uses Picomatch in `fsDenyGlob` and then in its file-loading
access check. This is a security-relevant use even though Vite is development
tooling. The actual documentation renderer starts Vite with `configFile: false`,
a fixed repository `docs/demo` root, loopback `127.0.0.1` and an ephemeral port.
The page is a read-only authored tree. Source drag/drop only rearranges existing
choice IDs; it accepts no native files. There is no upload, archive extraction,
user-selected filesystem root, or browser data-to-filesystem write. The generator
writes only the fixed documentation SVG path. Distribution and stylesheet inputs
are trusted repository/build/installed package files. No attacker-controlled
filesystem-name or archive-entry path into this serving boundary was identified.
This supports narrow applicability review for this repository's actual flow;
it is not a claim that arbitrary Vite consumers are safe or that Picomatch is
patched. Re-review if imports, archive extraction or untrusted served filenames
are introduced. No provider risk status has been changed.

## Source, tests and coverage

Sonar includes owned `src`, documentation demo code/styles/HTML, workflows and
root package/TypeScript configuration. `tests`, Vitest configuration and the
`scripts/smoke-package*` installed-consumer test harness are classified as tests.
Generated distribution, coverage and dependency directories retain their existing
exclusions. The existing per-file four-way 100% library and image-dependency
coverage requirements remain unchanged. Actual Chromium documentation verification
covers the demo; it is not presented as fabricated unit LCOV. Fresh Sonar analysis
must inspect coverage of newly included owned tools and configuration.

The normal archive is rebuilt and recorded independently. Historical
`release-artifact.json` and host pins remain unchanged; a changed documentation
input does not authorize silently replacing a historical release seal.

## Coordinated release review — 2026-12-16

The refreshed Vite `8.4.4` dependency retains the same `fsDenyGlob` check, fixed documentation root and loopback-only authored renderer described above. The exact-revision PR inventory reports zero actionable code issues, zero hotspots and zero overall/new dependency issues. Its two Picomatch records remain the separately withdrawn advisory and the existing repository-scoped Safe applicability decision; neither record is omitted from the unfiltered evidence. No risk status, severity threshold or analysis exclusion was changed for this release. The complete native eligible-file inventory reports zero uncovered lines and conditions.
