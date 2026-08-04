# Feature Specification: Scoped Stack Sync Pull and Restack

**Feature Branch**: `001-gt-sync-pull-restack`

**Created**: 2026-07-07

**Status**: Draft

**Input**: User description: "Add a scoped gt stack sync command that pulls the latest trunk state and restacks only the current tracked stack, while keeping repo sync as the broader repo-wide maintenance command."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Update Only My Current Stack (Priority: P1)

As a developer working on one tracked stack, I want to sync that stack to the latest trunk without scanning or mutating unrelated stacks so that I can safely refresh my local work without triggering repo-wide cleanup behavior.

**Why this priority**: This is the primary user need and the clearest replacement for the current ad hoc "stack sync" expectation. It reduces surprise, makes the command safe to use in day-to-day stacked work, and provides a direct path for the common "just pull trunk and restack my stack" case.

**Independent Test**: Can be fully tested by creating multiple tracked stacks, running the scoped sync from a branch in one stack, and confirming only the current stack is updated while unrelated stacks remain unchanged.

**Acceptance Scenarios**:

1. **Given** a tracked branch in a stack and a newer trunk revision, **When** the developer runs the scoped stack sync command from that branch, **Then** the command updates local trunk and restacks only the current stack onto the updated trunk.
2. **Given** multiple unrelated tracked stacks in the same repository, **When** the developer runs the scoped stack sync command from one stack, **Then** the command does not restack, delete, or otherwise mutate branches outside the current stack.
3. **Given** the current branch is already aligned with the latest trunk, **When** the developer runs the scoped stack sync command, **Then** the command reports that no restack work was needed and leaves branch state unchanged.
4. **Given** the current stack contains branches already merged into trunk or into another branch in the same stack, **When** the developer runs the scoped stack sync command, **Then** those merged branches are cleaned up by default before the remaining stack is restacked.

---

### User Story 2 - Preserve Repo-Wide Sync as a Separate Operation (Priority: P2)

As a developer who uses both local stack maintenance and repo-wide branch cleanup, I want the scoped stack sync behavior to remain distinct from repo sync so that command intent stays predictable.

**Why this priority**: The existing `repo sync` command already implies broader repo maintenance. Keeping the scopes distinct prevents accidental cleanup of unrelated stacks and makes the CLI easier to reason about.

**Independent Test**: Can be tested by comparing the outcomes of scoped stack sync versus repo sync in a repository that contains unrelated tracked stacks and merged branches.

**Acceptance Scenarios**:

1. **Given** a repository with unrelated tracked stacks and merged branches, **When** the developer runs the scoped stack sync command, **Then** the command does not perform repo-wide merged-branch cleanup outside the current stack.
2. **Given** the same repository, **When** the developer runs repo sync, **Then** the command continues to represent the broader maintenance workflow rather than becoming an alias for stack-scoped behavior.
3. **Given** a branch in the current stack is closed without being merged, **When** the developer runs the scoped stack sync command, **Then** the command offers scoped branch disposition choices for that branch without expanding to unrelated stacks.
4. **Given** a branch in the current stack is checked out in another worktree and needs mutation, **When** the developer runs the scoped stack sync command, **Then** the command stops and prompts for the next step by default, with behavior limited to the current stack.

---

### User Story 3 - Handle Normal Restack Interruptions Predictably (Priority: P3)

As a developer syncing a stack that cannot be restacked cleanly, I want the command to stop at the conflicting branch and preserve a clear continuation path so that I can resolve the issue without losing track of the operation.

**Why this priority**: Conflicts are expected in real stacked work. A scoped sync command is only trustworthy if its interruption behavior is understandable and recoverable.

**Independent Test**: Can be tested by creating a tracked stack with a known rebase conflict after trunk update, running the scoped sync command, and verifying the command stops on the conflicting branch with a usable continuation path.

**Acceptance Scenarios**:

1. **Given** a current stack that conflicts when restacked onto updated trunk, **When** the developer runs the scoped stack sync command, **Then** the command stops at the first conflicting branch, leaves unrelated stacks untouched, and preserves the normal continuation flow.
2. **Given** a conflict interruption from scoped stack sync, **When** the developer resolves the conflict and continues, **Then** the remaining branches in the same stack continue processing in order without expanding scope to unrelated stacks.

### Edge Cases

- The command is invoked from trunk instead of from a tracked branch in a stack.
- The current branch is untracked and therefore has no stack scope to operate on.
- The repository contains multiple tracked stacks and one or more merged branches outside the current stack.
- The current stack contains a branch that was closed or deleted remotely without being merged.
- Trunk cannot be fast-forwarded cleanly to the remote source of truth.
- The current stack contains a branch checked out in another worktree and that branch must be restacked.
- The current stack contains a branch checked out in another worktree with uncommitted changes when stack sync reaches it.
- A restack conflict occurs after trunk is updated but before all branches in the current stack are processed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a stack-scoped sync command under the stack command family for developers who want to update only the current tracked stack against the latest trunk state.
- **FR-002**: The stack-scoped sync command MUST update local trunk from the configured remote before attempting to restack the current stack, unless the user explicitly opts out of the trunk update step.
- **FR-003**: When run from a tracked branch, the stack-scoped sync command MUST limit branch mutation scope to the current stack and MUST NOT restack unrelated tracked stacks.
- **FR-004**: The stack-scoped sync command MUST clean up merged branches in the current stack by default, including branches merged into trunk and branches merged into another branch within the same stack.
- **FR-005**: The system MUST preserve `repo sync` as the broader repo-wide maintenance command rather than redefining it as a stack-scoped alias.
- **FR-006**: If the scoped sync command is invoked from trunk, the system MUST refuse the operation, explain that `stack sync` requires a tracked branch context, and direct the developer to `repo sync` for repo-wide maintenance; it MUST NOT silently expand into a repo-wide sync.
- **FR-007**: If the scoped sync command is invoked from an untracked branch, the system MUST refuse the operation and explain that the branch must belong to a tracked stack before stack-scoped sync can proceed.
- **FR-008**: If the trunk update step cannot complete cleanly, the system MUST stop before starting stack restack work and preserve the developer's ability to recover safely.
- **FR-009**: If restacking the current stack encounters a conflict, the system MUST stop at the conflicting branch, preserve the normal continuation path, and leave unrelated stacks untouched.
- **FR-010**: The scoped sync command MUST communicate in help text and user-facing messaging that its scope is the current stack, not the full repository.
- **FR-011**: The system MUST continue to support repo-wide sync behavior for users who intentionally want merged-branch cleanup or broader branch maintenance.
- **FR-012**: If the current stack contains a branch that is closed or deleted remotely without having been merged, the system MUST prompt for one of three actions for that branch: delete, untrack, or preserve.
- **FR-013**: For closed or deleted remote branches without merge, the default prompted action MUST be delete.
- **FR-014**: The system MUST provide a command-line option that allows non-interactive selection of the closed-branch disposition for the current stack, with supported values for delete, untrack, and preserve.
- **FR-015**: If the current stack contains a branch checked out in another worktree and that branch must be mutated during stack sync, the default behavior MUST be to stop at that branch and prompt the developer for next steps.
- **FR-016**: The system MUST provide configuration that overrides the default worktree-blocked behavior for stack sync.
- **FR-017**: The supported worktree-blocked behaviors MUST include a wait mode that stops, waits for a configurable interval, verifies the owning worktree is clean, and then continues only if it is safe to proceed.
- **FR-018**: The supported worktree-blocked behaviors MUST include a stash mode that stops, waits for a configurable interval, stashes changes in the owning worktree if needed, continues the stack sync, and restores the stash after stack sync completes.
- **FR-019**: The supported worktree-blocked behaviors MUST include a force mode that does not wait and proceeds immediately, stashing the owning worktree first if needed.
- **FR-020**: The system MUST allow the wait interval used by worktree-blocked handling to be configured, including an option that removes the wait entirely.
- **FR-021**: Before stashing or continuing worktree-owned mutation, the system MUST check for worktree cleanliness and only proceed according to the selected handling mode.
- **FR-022**: When the selected worktree-blocked handling mode cannot complete safely, the system MUST stop and report the owning worktree path, selected mode, and remaining manual action needed.

### Key Entities *(include if feature involves data)*

- **Sync Scope**: The set of branches a sync operation is allowed to inspect or mutate, such as current stack or full repository.
- **Current Stack**: The tracked branch currently checked out together with its tracked ancestors and descendants.
- **Repo-Wide Sync Operation**: A broader maintenance action that may update trunk, inspect tracked branches across the repository, and clean up merged or closed branches.
- **Continuation State**: The preserved operation context that allows a developer to resume stack processing after resolving a conflict.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a repository with at least two unrelated tracked stacks, running the scoped stack sync command from one stack mutates only branches in that stack in 100% of tested scenarios.
- **SC-002**: In the common "pull trunk and restack my current stack" workflow, a developer can complete the command without triggering merged-branch cleanup outside the current stack in 100% of tested scenarios.
- **SC-002a**: In test scenarios where branches in the current stack were already merged into trunk or into another branch in the same stack, the scoped stack sync command removes those merged branches by default in 100% of tested scenarios.
- **SC-003**: In conflict-free test scenarios, the scoped stack sync command updates trunk and restacks the current stack without requiring any manual branch selection.
- **SC-004**: In conflict scenarios, the command stops at the first conflicting branch and preserves a usable continuation path in 100% of tested scenarios.
- **SC-005**: Help text and command naming are clear enough that reviewers can distinguish stack-scoped sync from repo-wide sync without consulting implementation details.
- **SC-006**: In scenarios with a closed or deleted remote branch that was not merged, developers can consistently choose delete, untrack, or preserve, and the command honors the chosen disposition in 100% of tested scenarios.
- **SC-007**: In test scenarios where a branch in the current stack is owned by another worktree, the default stack sync behavior stops and prompts for next steps in 100% of tested scenarios.
- **SC-008**: In test scenarios using configured worktree-blocked handling modes, the command honors the selected wait, stash, or force policy and either completes safely or stops with explicit guidance in 100% of tested scenarios.

## Clarifications

### Session 2026-07-07

- Q: When a developer runs `gt stack sync` while checked out on trunk, what should the command do? → A: Refuse the command on trunk and point the user to `repo sync` as the repo-wide alternative.
- Q: By default, should `gt stack sync` clean up merged or closed branches in the current stack, or should it be strictly pull trunk plus restack? → A: Clean up merged branches in the current stack by default, including branches merged into trunk or elsewhere in the stack; for closed or deleted remote branches without merge, prompt for delete, untrack, or preserve, with delete as the default and a CLI override for non-interactive use.
- Q: If a branch in the current stack is checked out in another worktree and needs to be mutated during sync, what should happen by default? → A: Stop and prompt for next steps by default; support configuration-driven override modes for wait, stash, and force, including configurable removal of the wait interval.

## Assumptions

- Developers using this command are already on a tracked branch when they intend to sync only the current stack.
- Repo-wide merged-branch cleanup remains valuable, but it is a separate workflow from the common "refresh my stack to trunk" use case.
- Existing restack and continuation behavior remains the baseline conflict-recovery model for this feature.
- The configured trunk branch and remote source of truth are already defined in repo configuration.
- Worktree-aware override modes apply only when the affected branch is within the current stack scope of the command.
