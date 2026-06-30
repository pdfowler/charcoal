# Tasks: Git Hive Work Graph

**Input**: Design documents from `/specs/001-git-hive-reimagined-stacks/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required for this behavior change by the Charcoal Personal Fork Constitution and the implementation plan.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4, US5)
- Include exact file paths in descriptions

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm current stack/restack behavior, git worktree behavior, and test harness constraints before adding hive primitives.

- [ ] T001 Review existing restack orchestration in `apps/cli/src/actions/restack.ts`
- [ ] T002 Review branch checkout and switch behavior in `apps/cli/src/lib/engine/engine.ts`
- [ ] T003 Review git branch switching and rebase helpers in `apps/cli/src/lib/git/branch_ops.ts` and `apps/cli/src/lib/git/rebase.ts`
- [ ] T004 Review existing stack restack tests in `apps/cli/test/commands/stack/restack.test.ts`
- [ ] T005 Review test repository helpers for linked worktree support in `apps/cli/src/lib/utils/git_repo.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Add shared worktree discovery and safety primitives needed by restack and later hive graph behavior.

**CRITICAL**: No user story implementation should begin until worktree discovery and safety classification are available.

- [ ] T006 [P] Add pure parser tests for `git worktree list --porcelain` output in `apps/cli/test/lib/git/worktree.test.ts`
- [ ] T007 Add `apps/cli/src/lib/git/worktree.ts` with porcelain parsing for worktree path, branch, HEAD, detached, bare, prunable, and missing states
- [ ] T008 Add worktree cleanliness detection tests for clean, dirty, and rebase-conflicted worktrees in `apps/cli/test/lib/git/worktree.test.ts`
- [ ] T009 Add worktree cleanliness helpers in `apps/cli/src/lib/git/worktree.ts`
- [ ] T010 Add linked worktree creation helpers for tests in `apps/cli/src/lib/utils/git_repo.ts`
- [ ] T011 Run foundational validation with `yarn workspace @danerwilliams/charcoal run test-grep "worktree"` against `apps/cli/test/lib/git/worktree.test.ts`

**Checkpoint**: Worktree inventory and safety classification are available without changing restack behavior.

---

## Phase 3: User Story 1 - See the dependency graph of active work (Priority: P1) MVP

**Goal**: Show active branches as a local work graph that distinguishes dependencies from non-blocking associations and independent branches.

**Independent Test**: Prepare local branches with explicit dependency and association relationships, show the hive, and verify dependency edges, association edges, and independent branches are distinguishable.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T012 [US1] Add failing hive graph metadata tests for dependency, association, and independent branch nodes in `apps/cli/test/lib/engine/hive_graph.test.ts`
- [ ] T013 [US1] Add failing CLI output tests for a basic hive view in `apps/cli/test/commands/hive/view.test.ts`

### Implementation for User Story 1

- [ ] T014 [US1] Add branch relationship data types and validation helpers in `apps/cli/src/lib/engine/hive_graph.ts`
- [ ] T015 [US1] Add repository-local hive metadata read/write helpers in `apps/cli/src/lib/engine/hive_metadata.ts`
- [ ] T016 [US1] Add an initial `gt hive view` command in `apps/cli/src/commands/hive-commands/view.ts`
- [ ] T017 [US1] Register the `hive` command group in `apps/cli/src/commands/hive.ts`
- [ ] T018 [US1] Run targeted validation for User Story 1 with `yarn workspace @danerwilliams/charcoal run test-grep "hive graph|hive view"`

**Checkpoint**: Users can inspect local branch relationships without requiring pull requests or network access.

---

## Phase 4: User Story 2 - Restack across local worktrees (Priority: P2)

**Goal**: Restack branches safely when target branches are checked out in linked local worktrees.

**Independent Test**: Create linked worktrees for a tracked stack, check out a target branch in another worktree, restack from the original worktree, and verify clean worktrees are handled while dirty or conflicted worktrees block with precise guidance.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T019 [US2] Add failing clean linked-worktree restack integration test in `apps/cli/test/commands/stack/restack_worktree.test.ts`
- [ ] T020 [US2] Add failing dirty linked-worktree blocker test in `apps/cli/test/commands/stack/restack_worktree.test.ts`
- [ ] T021 [US2] Add failing conflicted linked-worktree blocker test in `apps/cli/test/commands/stack/restack_worktree.test.ts`
- [ ] T022 [US2] Add failing stale or missing worktree path test in `apps/cli/test/commands/stack/restack_worktree.test.ts`

### Implementation for User Story 2

- [ ] T023 [US2] Add restack execution planning for per-branch worktree ownership in `apps/cli/src/lib/engine/engine.ts`
- [ ] T024 [US2] Update restack branch mutation to run in the owning clean worktree when needed in `apps/cli/src/lib/git/rebase.ts`
- [ ] T025 [US2] Add dirty, conflicted, and missing-worktree blocker errors in `apps/cli/src/lib/errors.ts`
- [ ] T026 [US2] Update `restackBranches` to report branch, worktree path, blocker reason, and next action in `apps/cli/src/actions/restack.ts`
- [ ] T027 [US2] Preserve invoking-worktree current branch after successful, blocked, and unchanged restacks in `apps/cli/src/lib/engine/engine.ts`
- [ ] T028 [US2] Run targeted validation for User Story 2 with `yarn workspace @danerwilliams/charcoal run test-grep "worktree|stack restack"`

**Checkpoint**: Existing stack restack is worktree-native for clean linked worktrees and conservative for unsafe linked worktrees.

---

## Phase 5: User Story 3 - Record explicit relationships locally (Priority: P3)

**Goal**: Users and agents can record, inspect, update, and remove branch relationships in local repository state.

**Independent Test**: Declare dependency and association relationships, reopen the workflow without network access, and verify the relationships remain visible.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T029 [US3] Add failing relationship metadata persistence tests in `apps/cli/test/lib/engine/hive_metadata.test.ts`
- [ ] T030 [US3] Add failing CLI tests for adding, listing, updating, and removing hive relationships in `apps/cli/test/commands/hive/relationship.test.ts`

### Implementation for User Story 3

- [ ] T031 [US3] Implement relationship persistence operations in `apps/cli/src/lib/engine/hive_metadata.ts`
- [ ] T032 [US3] Add `gt hive relate` command for explicit dependency, ordering dependency, and association edges in `apps/cli/src/commands/hive-commands/relate.ts`
- [ ] T033 [US3] Add `gt hive unrelate` command for removing explicit relationships in `apps/cli/src/commands/hive-commands/unrelate.ts`
- [ ] T034 [US3] Update `gt hive view` to include persisted explicit relationships in `apps/cli/src/commands/hive-commands/view.ts`
- [ ] T035 [US3] Run targeted validation for User Story 3 with `yarn workspace @danerwilliams/charcoal run test-grep "hive relationship|hive metadata"`

**Checkpoint**: Explicit hive relationships persist locally and remain inspectable offline.

---

## Phase 6: User Story 4 - Discover likely relationships from branch content (Priority: P4)

**Goal**: The tool proposes likely pure dependencies or collision risks from branch content without silently enforcing them.

**Independent Test**: Create branches with overlapping file or chunk edits and unrelated branches, run discovery, and verify only relevant proposals appear until accepted, rejected, or changed.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T036 [US4] Add failing discovery tests for same-file and same-chunk branch edits in `apps/cli/test/lib/engine/hive_discovery.test.ts`
- [ ] T037 [US4] Add failing discovery tests for unrelated branches and false-positive rejection in `apps/cli/test/lib/engine/hive_discovery.test.ts`
- [ ] T038 [US4] Add failing CLI tests for accepting, rejecting, and changing discovery proposals in `apps/cli/test/commands/hive/discover.test.ts`

### Implementation for User Story 4

- [ ] T039 [US4] Add branch diff evidence collection in `apps/cli/src/lib/engine/hive_discovery.ts`
- [ ] T040 [US4] Add discovery proposal generation for overlapping file and chunk edits in `apps/cli/src/lib/engine/hive_discovery.ts`
- [ ] T041 [US4] Persist accepted, rejected, and changed discovery proposal state in `apps/cli/src/lib/engine/hive_metadata.ts`
- [ ] T042 [US4] Add `gt hive discover` command in `apps/cli/src/commands/hive-commands/discover.ts`
- [ ] T043 [US4] Run targeted validation for User Story 4 with `yarn workspace @danerwilliams/charcoal run test-grep "hive discover|hive discovery"`

**Checkpoint**: Discovery suggests relationships with evidence while leaving final authority with the user or agent.

---

## Phase 7: User Story 5 - Plan merge order without a single stack (Priority: P5)

**Goal**: Produce a merge-order recommendation that respects hard dependencies without forcing merely associated work into a false sequence.

**Independent Test**: Build a hive with dependency chains, associations, independent branches, and a cycle; verify dependency ordering, unordered associations, and cycle reporting.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T044 [US5] Add failing merge-order tests for dependency chains and independent associations in `apps/cli/test/lib/engine/hive_merge_plan.test.ts`
- [ ] T045 [US5] Add failing cycle-detection tests in `apps/cli/test/lib/engine/hive_merge_plan.test.ts`
- [ ] T046 [US5] Add failing CLI output tests for merge plan recommendations in `apps/cli/test/commands/hive/plan.test.ts`

### Implementation for User Story 5

- [ ] T047 [US5] Add topological merge planning for hard dependencies in `apps/cli/src/lib/engine/hive_merge_plan.ts`
- [ ] T048 [US5] Add non-blocking association grouping to merge plan output in `apps/cli/src/lib/engine/hive_merge_plan.ts`
- [ ] T049 [US5] Add circular dependency detection and reporting in `apps/cli/src/lib/engine/hive_merge_plan.ts`
- [ ] T050 [US5] Add `gt hive plan` command in `apps/cli/src/commands/hive-commands/plan.ts`
- [ ] T051 [US5] Run targeted validation for User Story 5 with `yarn workspace @danerwilliams/charcoal run test-grep "hive plan|hive merge"`

**Checkpoint**: The hive can produce a useful merge plan without collapsing all relationships into a linear stack.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Final cleanup and validation across the full git-hive feature slice.

- [ ] T052 Update README roadmap wording for worktree-native hive behavior in `README.md`
- [ ] T053 Update shell completion or command discovery wiring for new `hive` commands in `apps/cli/src/lib/gt.fish`
- [ ] T054 Run focused quickstart validation from `specs/001-git-hive-reimagined-stacks/quickstart.md`
- [ ] T055 Run lint validation with `yarn workspace @danerwilliams/charcoal run lint`
- [ ] T056 Run typecheck validation with `yarn workspace @danerwilliams/charcoal run check`
- [ ] T057 Run broader stack and hive regression tests with `yarn workspace @danerwilliams/charcoal run test-grep "hive|worktree|stack restack"`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies; can start immediately.
- **Foundational (Phase 2)**: Depends on Setup; blocks all user story work.
- **User Story 1 (Phase 3)**: Depends on Foundational; MVP for visible local graph behavior.
- **User Story 2 (Phase 4)**: Depends on Foundational and can proceed before full hive metadata if scoped to existing stack restack.
- **User Story 3 (Phase 5)**: Depends on US1 metadata shape.
- **User Story 4 (Phase 6)**: Depends on US3 proposal persistence.
- **User Story 5 (Phase 7)**: Depends on US1 and US3 relationship representation.
- **Polish (Phase 8)**: Depends on selected user stories being complete.

### User Story Dependencies

- **US1**: Establishes the visible branch graph and relationship vocabulary.
- **US2**: Establishes worktree-native mutation safety and should be prioritized early because it addresses the critical restack failure mode.
- **US3**: Adds durable explicit relationships for users and agents.
- **US4**: Adds proposal-based discovery on top of explicit relationship storage.
- **US5**: Uses relationship data to recommend merge order and detect cycles.

### Within Each User Story

- Write failing tests first.
- Implement the smallest behavior needed to pass those tests.
- Run targeted validation before moving to the next story.
- Avoid parallel edits to `apps/cli/src/lib/engine/engine.ts` and restack paths because worktree routing and existing stack behavior converge there.

### Parallel Opportunities

- T001 through T005 can be reviewed independently.
- T006 and T010 touch different test/helper files and can be drafted in parallel.
- US1 command output tests and metadata tests can be drafted in parallel before implementation.
- US3, US4, and US5 test drafting can proceed in parallel after the shared metadata shape is stable.
- T052 and T053 can run after command names are stable, before final validation.

---

## Parallel Example: User Story 2

```bash
Task: "T019 [US2] Add failing clean linked-worktree restack integration test in apps/cli/test/commands/stack/restack_worktree.test.ts"
Task: "T020 [US2] Add failing dirty linked-worktree blocker test in apps/cli/test/commands/stack/restack_worktree.test.ts"
Task: "T021 [US2] Add failing conflicted linked-worktree blocker test in apps/cli/test/commands/stack/restack_worktree.test.ts"
```

---

## Implementation Strategy

### MVP First

1. Complete Phase 1 and Phase 2.
2. Complete User Story 2 before broad hive UI work if restack reliability is the immediate blocker.
3. Complete User Story 1 to expose graph state once mutation safety exists.
4. Run `yarn workspace @danerwilliams/charcoal run test-grep "worktree|stack restack|hive view"`.

### Incremental Delivery

1. Deliver worktree discovery and safe restack routing.
2. Deliver a minimal hive graph view over explicit metadata.
3. Add explicit relationship commands.
4. Add proposal-based discovery.
5. Add merge-order planning and cycle reporting.

### Single-Maintainer Strategy

Keep each slice inside existing CLI boundaries and reuse current git runner, engine, and Mocha/Chai test patterns. Avoid new dependencies and avoid replacing existing stack commands until hive behavior proves stable beside them.

---

## Notes

- [P] tasks use different files or can be drafted without blocking another task.
- [US1] through [US5] labels map to the user stories in `specs/001-git-hive-reimagined-stacks/spec.md`.
- Every behavior task includes an exact file path.
- Tests are mandatory for this behavior change under the project constitution.
- Suggested first implementation slice is Phase 2 plus User Story 2 because worktree-native restacking is the critical current failure mode.
