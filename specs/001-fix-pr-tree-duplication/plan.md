# Implementation Plan: Fix PR Tree Duplication

**Branch**: `001-fix-pr-tree-duplication` | **Date**: 2026-05-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-fix-pr-tree-duplication/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Update Charcoal's generated PR dependency tree handling so repeated submit operations replace the existing generated tree instead of appending duplicates. The technical approach is to add stable hidden boundary comments around generated tree content, replace bounded content when markers exist, treat older unmarked trees as ordinary body text, compare the fully updated body against the current body before deciding whether to call GitHub, and hide the full single-PR tree behind a managed HTML comment block by default for single-PR stacks behind a user-configurable switch.

## Technical Context

**Language/Version**: TypeScript 4.7.3 targeting Node 18 packaged CLI binaries

**Primary Dependencies**: Existing CLI stack (`yargs`, `chalk`, Node `child_process`); no new runtime dependencies planned

**Storage**: Pull request description body text only; no new persisted local storage

**Testing**: Mocha/Chai tests compiled with TypeScript via `yarn workspace @danerwilliams/charcoal run test-grep`

**Target Platform**: Node-based CLI running on macOS and Linux

**Project Type**: CLI

**Performance Goals**: Body update should run in linear time relative to PR description length and avoid additional GitHub calls beyond the existing PR edit path

**Constraints**: Preserve user-authored markdown outside generated sections; keep visible tree format recognizable; do not attempt legacy unmarked tree migration; avoid adding dependencies for markdown parsing; use the existing user config mechanism for the single-PR rendering toggle

**Scale/Scope**: One generated dependency tree section per PR description update; designed for normal GitHub PR body sizes and repeated stack submit operations

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

This plan has been rechecked against the Charcoal Personal Fork Constitution v1.0.0.

Pre-design gate: PASS.

- **Single-Maintainer Stewardship**: PASS. The plan limits implementation to existing submit/footer files and one existing test suite.
- **Evergreen Compatibility**: PASS. The plan introduces no new runtime dependency and stays within the current TypeScript/Node CLI stack.
- **User-Visible Reliability**: PASS. The feature explicitly preserves user-authored PR body content and prevents duplicate generated sections.
- **Testable CLI Behavior**: PASS. The plan names focused helper tests plus lint and typecheck validation.
- **Minimal, Reversible Change**: PASS. Hidden markers are additive, the body update logic remains local to generated PR body text, and the single-PR rendering toggle uses existing user config plumbing.

Post-design gate: PASS. The design remains scoped to existing CLI files and tests, introduces no new dependency or storage surface, and keeps behavior covered by focused tests.

## Project Structure

### Documentation (this feature)

```text
specs/001-fix-pr-tree-duplication/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── pr-description-update.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/cli/src/actions/
├── create_pr_body_footer.ts
└── submit/
    └── submit_action.ts

apps/cli/test/actions/
└── submit_action.test.ts
```

**Structure Decision**: Keep the feature inside the existing CLI submit flow. `create_pr_body_footer.ts` owns generated tree content and marker constants. `submit_action.ts` owns PR body update decisions and should compare the transformed body against the current body. `submit_action.test.ts` already contains the relevant helper test suite and should be expanded rather than creating a new test area.

## Complexity Tracking

No constitution violations or complexity exceptions are required.
