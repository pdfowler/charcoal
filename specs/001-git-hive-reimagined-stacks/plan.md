# Implementation Plan: Git Hive Work Graph

**Branch**: `001-git-hive-reimagined-stacks` | **Date**: 2026-06-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-git-hive-reimagined-stacks/spec.md`

## Summary

Evolve Charcoal toward a local git-hive model where active work is represented as a graph of branch dependencies, ordering constraints, associations, lifecycle state, and worktree ownership. The first technical slice should make current stack restacking and stack-sync cleanup worktree-native and branch-state-aware: discover linked worktrees, identify the worktree that owns each checked-out branch, classify whether a branch or matching PR is open, merged into trunk, merged into a parent branch, or merely closed, block unsafe dirty or conflicted worktrees, route rebase and restack operations through the owning worktree when safe, and tolerate short-lived `index.lock` contention through bounded retries in the central Git runner.

## Technical Context

**Language/Version**: TypeScript 4.7.3 targeting Node 18 packaged CLI binaries

**Primary Dependencies**: Existing CLI stack (`yargs`, `chalk`, Node `child_process`, existing git runner, existing GitHub/PR metadata helpers); no new runtime dependencies planned

**Storage**: Existing git refs and cache metadata for stack state; new hive metadata remains in repository-local git state. Worktree discovery reads live git worktree state rather than persisting duplicate worktree paths. Sync classification may enrich local state from live PR status and base metadata when available, but must degrade safely when that metadata is absent.

**Testing**: Mocha/Chai tests compiled with TypeScript via `yarn workspace @danerwilliams/charcoal run test-grep`

**Target Platform**: Node-based CLI running on macOS and Linux with git worktree support

**Project Type**: CLI

**Performance Goals**: Worktree discovery should be linear in the number of linked worktrees and branches involved in a command. Restack and sync cleanup should avoid scanning unrelated repository history, and any PR-state lookup should stay scoped to the active stack or hive neighborhood. Transient lock handling is capped at three retries after the initial attempt and remains under one second of total delay.

**Constraints**: Preserve user working trees, branch tips, restack continuation behavior, and existing linear stack commands. Never mutate a dirty or conflicted linked worktree implicitly. Retry only canonical `index.lock` contention failures. Never remove lock files. Preserve the original Git error after retries. Treat local Charcoal parent metadata, Git upstream tracking, and PR base as distinct signals. Keep core hive state usable without PRs, network access, or hosted services.

**Scale/Scope**: Initial implementation scope covers local branch graph metadata, worktree-native restacking, and state-aware sync cleanup for typical developer machines with multiple linked worktrees. Full automatic dependency discovery and rich hive visualization can be phased after the worktree-safe mutation path exists.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

This plan has been checked against the Charcoal Personal Fork Constitution v1.0.0.

Pre-design gate: PASS.

- **Single-Maintainer Stewardship**: PASS. The plan starts with a narrow safety and repair layer around existing restack and sync commands before adding broader hive graph behavior.
- **Evergreen Compatibility**: PASS. The plan uses git's existing worktree commands, the current TypeScript and Node CLI stack, and existing PR metadata plumbing without adding runtime dependencies.
- **User-Visible Reliability**: PASS. The central requirements are preventing invalid checkouts, misclassified merged branches, and unsafe mutation of branches checked out in other worktrees.
- **Testable CLI Behavior**: PASS. Focused tests can cover worktree parsing, branch lifecycle classification, PR-state-aware sync decisions, transient and persistent lock behavior, clean linked-worktree restack, dirty linked-worktree blocking, and existing single-worktree regressions.
- **Minimal, Reversible Change**: PASS. Worktree discovery and sync classification can be introduced as internal git utilities and planning layers without changing persisted hive metadata immediately.

Post-design gate: PASS. The design preserves existing stack metadata, introduces no new dependency, keeps mutation safety explicit, and defines focused validation before larger hive graph features.

## Project Structure

### Documentation (this feature)

```text
specs/001-git-hive-reimagined-stacks/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── stack-sync-lifecycle-repair.md
│   └── worktree-native-restack.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/cli/src/lib/git/
├── branch_ops.ts
├── pr_state.ts
├── rebase.ts
├── runner.ts
└── worktree.ts

apps/cli/src/actions/
├── checkout_branch.ts
├── restack.ts
└── stack_sync.ts

apps/cli/src/lib/engine/
└── engine.ts

apps/cli/test/lib/git/
├── pr_state.test.ts
├── runner.test.ts
└── worktree.test.ts

apps/cli/test/commands/stack/
├── restack.test.ts
├── restack_worktree.test.ts
└── stack_sync.test.ts
```

**Structure Decision**: Keep worktree detection in a small `apps/cli/src/lib/git/worktree.ts` helper, add a small `apps/cli/src/lib/git/pr_state.ts` or equivalent classifier for merged, closed, and base-state decisions, implement exact `index.lock` classification and bounded retry in the central `apps/cli/src/lib/git/runner.ts`, keep restack and sync orchestration in the existing engine and action layers, and add multi-worktree tests beside current stack restack tests. This preserves existing CLI boundaries and avoids duplicating retry logic or branch lifecycle logic across switch, rebase, sync, and future hive commands.

## Testing Strategy

**Framework**: Mocha/Chai with TypeScript compilation through the existing `test-grep` script.

**Test Locations**:

- Unit and helper tests for worktree parsing and safety classification in `apps/cli/test/lib/git/worktree.test.ts`.
- Unit and helper tests for PR and base-state classification plus local fallback behavior in `apps/cli/test/lib/git/pr_state.test.ts`.
- Unit tests for lock-error classification, bounded retry count, backoff scheduling, persistent lock failure, and non-lock failure behavior in `apps/cli/test/lib/git/runner.test.ts`.
- CLI integration tests for restack behavior in `apps/cli/test/commands/stack/restack_worktree.test.ts`.
- CLI integration tests for merged-parent cleanup and child reparenting behavior in `apps/cli/test/commands/stack/stack_sync.test.ts`.
- Existing restack regression coverage remains in `apps/cli/test/commands/stack/restack.test.ts`.

**Coverage Areas**:

- Parse `git worktree list --porcelain` output into branch, HEAD, path, bare or detached, and prunable or missing states.
- Classify each branch in the active stack as open, merged-into-trunk, merged-into-parent, closed-unmerged, or ambiguous when PR metadata is available.
- Resolve disagreements among Charcoal parent metadata, PR base, and local ancestry without assuming they are equivalent.
- Detect clean, dirty, and rebase-conflicted linked worktrees before mutation.
- Retry the exact canonical `index.lock` contention failure three times after the initial attempt and succeed when a later attempt clears.
- Preserve the original failure after persistent lock contention and avoid retrying unrelated Git failures.
- Verify retry handling never deletes or mutates an `index.lock` file.
- Restack a branch checked out in another clean linked worktree without attempting `git switch` for that branch in the current worktree.
- Block restack when the owning linked worktree is dirty or conflicted, with branch name, path, reason, and next action in the command output.
- Reparent or prune descendants correctly when a parent branch is already merged or closed.
- Avoid squashing a merged parent branch when its child branch is still open or only merged into that parent.
- Preserve stack recovery when a merged parent branch already contains descendant changes from an earlier child PR merge.
- Preserve the current branch in the invoking worktree after successful and blocked restack or sync operations.
- Keep existing single-worktree restack tests passing.

**Validation Commands**:

```bash
yarn workspace @danerwilliams/charcoal run test-grep "stack sync|repo sync|worktree|stack restack"
yarn workspace @danerwilliams/charcoal run check
yarn workspace @danerwilliams/charcoal run lint
```

## Complexity Tracking

No constitution violations or complexity exceptions are required.
