# Tasks: Fix PR Tree Duplication

**Input**: Design documents from `/specs/001-fix-pr-tree-duplication/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Required for this behavior change by the Charcoal Personal Fork Constitution and the implementation plan.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Include exact file paths in descriptions

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm the feature scope and current implementation before editing shared submit behavior.

- [x] T001 Review the feature contract in `specs/001-fix-pr-tree-duplication/contracts/pr-description-update.md` before changing PR body behavior
- [x] T002 Review the current generated footer format in `apps/cli/src/actions/create_pr_body_footer.ts`
- [x] T003 Review the current update helper and submit change check in `apps/cli/src/actions/submit/submit_action.ts`
- [x] T004 Review the existing `updatePrBodyFooter` test suite in `apps/cli/test/actions/submit_action.test.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Create shared constants and fixtures needed by every user story without changing runtime behavior yet.

**CRITICAL**: No user story implementation should begin until these shared fixtures are ready.

- [x] T005 Add shared test fixture constants for current, changed, marked, and legacy dependency tree bodies in `apps/cli/test/actions/submit_action.test.ts`
- [x] T006 Add exported generated tree boundary marker constants in `apps/cli/src/actions/create_pr_body_footer.ts`
- [x] T007 Add shared helper assertions for counting generated tree markers in `apps/cli/test/actions/submit_action.test.ts`

**Checkpoint**: Tests and marker constants are ready for story-specific implementation.

---

## Phase 3: User Story 1 - Repeated submit updates one dependency tree (Priority: P1) MVP

**Goal**: Repeated PR body updates replace one generated dependency tree instead of appending duplicates.

**Independent Test**: Start with a PR body containing a marked generated tree, update with a changed generated tree, and verify the output contains one marked tree in the same location.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [x] T008 [US1] Add a failing replacement test for a valid marked dependency tree in `apps/cli/test/actions/submit_action.test.ts`
- [x] T009 [US1] Add a failing idempotency test for applying `updatePrBodyFooter` twice with the same footer in `apps/cli/test/actions/submit_action.test.ts`
- [x] T010 [US1] Add failing append-when-missing tests for `undefined`, empty, and no-tree bodies that expect one marked generated tree with the visible tree format preserved in `apps/cli/test/actions/submit_action.test.ts`

### Implementation for User Story 1

- [x] T011 [US1] Wrap `createPrBodyFooter` output with the boundary marker constants in `apps/cli/src/actions/create_pr_body_footer.ts`
- [x] T012 [US1] Update `updatePrBodyFooter` to replace one valid marked generated region in `apps/cli/src/actions/submit/submit_action.ts`
- [x] T013 [US1] Update `updatePrBodyFooter` to append one marked generated tree when no generated region exists in `apps/cli/src/actions/submit/submit_action.ts`
- [x] T014 [US1] Change `submitAction` to compute `updatedBody` first and compare it with `prInfo.body` before calling `gh pr edit` in `apps/cli/src/actions/submit/submit_action.ts`
- [x] T015 [US1] Run targeted validation for User Story 1 with `yarn workspace @danerwilliams/charcoal run test-grep "updatePrBodyFooter"` against `apps/cli/test/actions/submit_action.test.ts`

**Checkpoint**: User Story 1 should keep exactly one generated tree across repeated updates.

---

## Phase 4: User Story 2 - Single-PR stacks render a quieter default tree (Priority: P2)

**Goal**: A one-PR stack renders a commented placeholder line by default and can be toggled through user config.

**Independent Test**: Generate a tree for a one-PR stack and verify the lone PR line is commented out by default, then disable the config and verify the line is rendered normally.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [x] T016 [US2] Add a failing single-PR default placeholder render test in `apps/cli/test/actions/submit_action.test.ts`
- [x] T017 [US2] Add a failing single-PR visible render test when config is disabled in `apps/cli/test/actions/submit_action.test.ts`
- [x] T018 [US2] Add a failing CLI config command test for single-PR tree rendering in `apps/cli/test/commands/user_config/submit_tree.test.ts`

### Implementation for User Story 2

- [x] T019 [US2] Add a user config field for single-PR dependency tree rendering in `apps/cli/src/lib/spiffy/user_config_spf.ts`
- [x] T020 [US2] Add a `gt user submit-tree` command for toggling single-PR dependency tree rendering in `apps/cli/src/commands/user-commands/submit_tree.ts`
- [x] T021 [US2] Update `createPrBodyFooter` to comment out the lone PR line for one-PR stacks by default in `apps/cli/src/actions/create_pr_body_footer.ts`
- [x] T022 [US2] Run targeted validation for User Story 2 with `yarn workspace @danerwilliams/charcoal run test-grep "createPrBodyFooter|user submit-tree"` against the focused test files

**Checkpoint**: User Stories 1 and 2 should both work independently through helper-level tests and the config command tests.

---

## Phase 5: User Story 3 - User-authored content is preserved (Priority: P3)

**Goal**: The tool updates only generated dependency tree content and preserves manually authored PR description text.

**Independent Test**: Start with user-authored content before, after, and near generated sections; update the dependency tree; verify only generated content changes.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [x] T023 [US3] Add a failing test preserving user-authored content before and after a marked generated tree in `apps/cli/test/actions/submit_action.test.ts`
- [x] T024 [US3] Add a failing test preserving older unmarked generated-looking content in `apps/cli/test/actions/submit_action.test.ts`
- [x] T025 [US3] Add a failing test preserving a user-authored `PR Dependency Tree` heading without the generated footer in `apps/cli/test/actions/submit_action.test.ts`
- [x] T026 [US3] Add a failing malformed marker test for start-only, end-only, and inverted marker bodies in `apps/cli/test/actions/submit_action.test.ts`

### Implementation for User Story 3

- [x] T027 [US3] Update malformed marker handling to avoid unbounded duplicate appends in `apps/cli/src/actions/submit/submit_action.ts`
- [x] T028 [US3] Keep unmarked dependency-tree-like content untouched so user-authored or older content remains outside generated ownership in `apps/cli/src/actions/submit/submit_action.ts`
- [x] T029 [US3] Run targeted validation for User Story 3 with `yarn workspace @danerwilliams/charcoal run test-grep "updatePrBodyFooter"` against `apps/cli/test/actions/submit_action.test.ts`

**Checkpoint**: All user stories should be independently testable through PR body transformation cases.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final cleanup and validation across the full feature.

- [x] T030 Refactor duplicate string/regex escaping logic for clarity in `apps/cli/src/actions/submit/submit_action.ts`
- [x] T031 Update inline comments for generated marker and legacy cleanup behavior in `apps/cli/src/actions/create_pr_body_footer.ts`
- [x] T032 Run lint validation with `yarn workspace @danerwilliams/charcoal run lint` for `apps/cli/src/actions/create_pr_body_footer.ts` and `apps/cli/src/actions/submit/submit_action.ts`
- [x] T033 Run typecheck validation with `yarn workspace @danerwilliams/charcoal run check` using `apps/cli/package.json`
- [x] T034 Run quickstart validation steps from `specs/001-fix-pr-tree-duplication/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies; can start immediately.
- **Foundational (Phase 2)**: Depends on Setup; blocks all user story work.
- **User Story 1 (Phase 3)**: Depends on Foundational; MVP scope.
- **User Story 2 (Phase 4)**: Depends on User Story 1 marker replacement behavior.
- **User Story 3 (Phase 5)**: Depends on User Story 1 and touches the same update helper after User Story 2 adds the one-PR rendering path.
- **Polish (Phase 6)**: Depends on selected user stories being complete.

### User Story Dependencies

- **US1**: Independent MVP for marked replacement and idempotent repeated updates.
- **US2**: Builds on US1's marked output and adds single-PR rendering preferences.
- **US3**: Builds on US1 and US2 to prove content preservation and malformed marker safety.

### Within Each User Story

- Write failing tests first.
- Implement the smallest behavior needed to pass those tests.
- Run targeted validation before moving to the next story.
- Avoid parallel edits to `apps/cli/src/actions/submit/submit_action.ts` because most behavior converges there.

### Parallel Opportunities

- T001, T002, T003, and T004 can be reviewed independently.
- T005 and T006 touch different files and can be prepared in parallel.
- Test-writing tasks within each story can be drafted together, but implementation tasks should be sequential because they share `submit_action.ts`.
- T031 and validation tasks T032 through T034 can run after behavior is complete.

---

## Parallel Example: User Story 1

```bash
Task: "T008 [US1] Add a failing replacement test for a valid marked dependency tree in apps/cli/test/actions/submit_action.test.ts"
Task: "T009 [US1] Add a failing idempotency test for applying updatePrBodyFooter twice in apps/cli/test/actions/submit_action.test.ts"
Task: "T010 [US1] Add a failing append-when-missing test that expects a marked generated tree in apps/cli/test/actions/submit_action.test.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 and Phase 2.
2. Complete User Story 1 tests and implementation.
3. Run `yarn workspace @danerwilliams/charcoal run test-grep "updatePrBodyFooter"`.
4. Stop and verify repeated updates produce one generated tree.

### Incremental Delivery

1. Deliver US1 to stop new duplicate marked tree behavior.
2. Deliver US2 to add the single-PR placeholder rendering and config toggle.
3. Deliver US3 to harden preservation and malformed marker behavior.
4. Run lint and typecheck before finalizing implementation.

### Single-Maintainer Strategy

Keep the implementation scoped to the existing footer generator, submit body updater, and helper test suite. Avoid new dependencies or broad submit-flow integration tests unless helper-level coverage cannot prove the contract.

---

## Notes

- [P] tasks use different files or can be drafted without blocking another task.
- [US1], [US2], and [US3] labels map to the user stories in `specs/001-fix-pr-tree-duplication/spec.md`.
- Every behavior task includes an exact file path.
- Tests are mandatory for this behavior change under the project constitution.
- Suggested MVP scope is User Story 1.
