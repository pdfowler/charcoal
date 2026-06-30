# Feature Specification: Git Hive Work Graph

**Feature Branch**: `001-git-hive-reimagined-stacks`

**Created**: 2026-06-08

**Status**: Draft

**Input**: User description: "Take this Charcoal fork in a new direction from Charcoal and the original gt fork toward an organic approach to stacking PRs. PRs are not always associated in a neat stack, but nonetheless have associations and merge-order dependencies, especially as agentic workflows increase work volume. Working title: git-hive. Associations include pure dependencies from editing the same files or chunks, ordering dependencies on specific functionality, and broader cluster associations. Dependencies can be explicitly defined and intelligently discovered. Stack state should be maintained ambiently through .git without relying on pull requests or separate cloud state. Critical follow-up: git-hive must be worktree native and handle restacking operations when different worktrees exist on the same machine; the current Charcoal fork fails when another worktree has a branch checked out that needs to be stacked or switched to."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the dependency graph of active work (Priority: P1)

As a developer managing many local branches, I want to see how active branches relate to one another as a hive of dependencies and associations so that I can decide what to review, update, merge, or split next without forcing every branch into a single linear stack.

**Why this priority**: The core value is replacing a strict stack mental model with a local work graph that reflects real branch relationships.

**Independent Test**: Can be tested by preparing several local branches with known dependency and association relationships, asking the tool to show the hive, and confirming the output distinguishes dependency edges from loose associations.

**Acceptance Scenarios**:

1. **Given** local branches with an explicitly declared dependency, **When** the developer views the hive, **Then** the dependent branch is shown as blocked by or ordered after the branch it depends on.
2. **Given** local branches that are associated with the same work cluster but have no dependency, **When** the developer views the hive, **Then** the branches are grouped or linked without being presented as merge-order blockers.
3. **Given** a branch that has no known relationship to other active work, **When** the developer views the hive, **Then** the branch is shown as independent rather than hidden.

---

### User Story 2 - Restack across local worktrees (Priority: P2)

As a developer using multiple local worktrees for parallel feature or agent work, I want hive restacking operations to account for branches checked out in other worktrees so that the hive can stay aligned without failing simply because related branches are active elsewhere on the same machine.

**Why this priority**: Worktree-native restacking is critical to the hive model because agentic workflows commonly spread related work across multiple worktrees, and the tool must not require a single active checkout to keep dependency order correct.

**Independent Test**: Can be tested by creating linked worktrees for the same repository, checking out hive-related branches in separate worktrees, running a restack from one worktree, and confirming the tool either updates eligible branches safely or reports precise worktree-specific blockers without corrupting branch state.

**Acceptance Scenarios**:

1. **Given** a hive contains branches checked out in different local worktrees, **When** the developer restacks the hive, **Then** the tool identifies which branches are currently owned by which worktree before attempting branch movement.
2. **Given** a branch that needs restacking is checked out in another clean worktree, **When** the developer restacks from the current worktree, **Then** the tool handles the branch without relying on an invalid same-branch checkout in the current worktree.
3. **Given** a branch that needs restacking is checked out in another worktree with uncommitted changes, **When** the developer restacks from the current worktree, **Then** the tool reports that branch as blocked by that worktree and leaves it unchanged unless the user explicitly chooses a safe recovery path.
4. **Given** restacking cannot proceed because of a worktree ownership or cleanliness constraint, **When** the command exits, **Then** the user sees the worktree path, branch, and next action needed to continue.
5. **Given** a Git operation encounters a transient `index.lock` held by another process, **When** the lock clears within the bounded retry window, **Then** the operation completes without requiring manual intervention.
6. **Given** an `index.lock` remains present beyond the bounded retry window, **When** the operation exhausts its retries, **Then** the tool reports the original Git failure and does not delete or modify the lock file.
7. **Given** a parent branch in the local stack has already been merged while one or more descendants remain open or only merged into that parent, **When** sync or cleanup runs, **Then** the tool classifies those lifecycle states before rewriting history and preserves or reparents descendants before pruning the merged parent.
8. **Given** local stack metadata, PR base metadata, and local ancestry disagree about a branch's parent after out-of-order merges, **When** sync or cleanup runs, **Then** the tool chooses the action that preserves descendant reachability and reports the disagreement rather than assuming every branch should be compared directly to `main`.

---

### User Story 3 - Record explicit relationships locally (Priority: P3)

As a developer or agentic workflow, I want to record branch relationships directly in the local repository so that dependency knowledge survives command runs, rebases, terminal sessions, and unavailable pull request metadata.

**Why this priority**: Explicit relationships are the durable source of truth when discovery is incomplete or when a dependency is functional rather than file-overlap based.

**Independent Test**: Can be tested by declaring a dependency and an association between local branches, closing and reopening the workflow, and confirming the relationships are still visible without querying a remote PR provider.

**Acceptance Scenarios**:

1. **Given** two local branches, **When** the developer records that one depends on the other, **Then** future hive views show that ordering dependency.
2. **Given** two or more related branches, **When** the developer places them in the same work cluster, **Then** future hive views show the cluster relationship without treating every member as a blocker for every other member.
3. **Given** a repository with no network access, **When** the developer records and views hive relationships, **Then** the relationship state remains usable from local repository data alone.

---

### User Story 4 - Discover likely relationships from branch content (Priority: P4)

As a developer working with agent-produced branches, I want the tool to identify likely dependency or conflict relationships from branch content so that hidden coordination costs are surfaced before review or merge time.

**Why this priority**: Agentic workflows increase branch volume, making manual relationship tracking insufficient for keeping merge order and collision risk understandable.

**Independent Test**: Can be tested by creating branches that edit overlapping files or chunks and branches that do not overlap, running relationship discovery, and confirming the tool proposes relevant pure dependencies or collision warnings while avoiding unrelated links.

**Acceptance Scenarios**:

1. **Given** two branches edit the same file regions, **When** discovery runs, **Then** the tool identifies a likely pure dependency or collision relationship that requires developer attention.
2. **Given** two branches edit separate files and have no declared relationship, **When** discovery runs, **Then** the tool does not invent a dependency between them.
3. **Given** discovery proposes a relationship, **When** the developer accepts, rejects, or changes it, **Then** the hive reflects the developer's decision on later runs.

---

### User Story 5 - Plan merge order without a single stack (Priority: P5)

As a developer preparing to submit or merge a set of related branches, I want a recommended merge order that respects hard dependencies while preserving independent work so that I can ship the hive in sensible pieces.

**Why this priority**: The work graph becomes operationally useful when it guides ordering decisions, not just visualization.

**Independent Test**: Can be tested by building a hive with multiple dependency chains and associations, asking for a merge plan, and confirming that dependencies are ordered before dependents while unrelated branches are not forced into a false sequence.

**Acceptance Scenarios**:

1. **Given** a hive with hard dependency edges, **When** the developer asks for a merge plan, **Then** every dependency appears before the work that depends on it.
2. **Given** a hive with associated but independent branches, **When** the developer asks for a merge plan, **Then** the branches may be grouped together without requiring a strict merge order.
3. **Given** the hive contains a circular hard dependency, **When** the developer asks for a merge plan, **Then** the tool reports the cycle and identifies the branches that must be revised.

### Edge Cases

- A branch has both a discovered file-overlap relationship and an explicit ordering dependency.
- A branch participating in the hive is checked out in another linked worktree.
- A branch participating in restack is checked out in another worktree with uncommitted changes.
- A worktree path recorded by git no longer exists or has become inaccessible.
- A Git process briefly holds a worktree-specific `index.lock` while the hive attempts to switch or restack a branch.
- An `index.lock` persists because another Git process is still active or a prior process exited abnormally.
- A merged parent branch still has open or stale descendants in the local stack.
- A child PR was merged into its parent branch before that parent branch merged into trunk.
- Local stack parent metadata and PR base metadata disagree after a merged-branch cleanup.
- A branch is renamed, rebased, force-updated, or deleted after hive relationships are recorded.
- Two branches overlap in the same file but in non-conflicting regions.
- Two branches do not overlap in files but one relies on behavior introduced by the other.
- A cluster contains many branches with mixed dependencies, associations, and independent branches.
- Discovery produces a false positive or stale relationship after branch contents change.
- The local repository has no pull requests, no network access, or no configured remote provider.
- Existing Charcoal or gt stack metadata is present in the repository.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The tool MUST model active work as a graph of local branches that can represent hard dependencies, ordering dependencies, and non-blocking associations.
- **FR-002**: The tool MUST distinguish pure dependency relationships caused by overlapping files or chunks from ordering dependencies based on required functionality.
- **FR-003**: The tool MUST distinguish non-blocking associations from dependency relationships so related branches are not automatically treated as merge-order blockers.
- **FR-004**: Users MUST be able to explicitly record, inspect, update, and remove relationships between branches.
- **FR-005**: Users MUST be able to group related branches into named or identifiable work clusters without requiring every branch in the cluster to depend on every other branch.
- **FR-006**: The tool MUST persist hive relationship state in local repository state that remains available without pull request metadata or separate cloud state.
- **FR-007**: The tool MUST preserve repository usability if hive state is missing, incomplete, stale, or created by an older version of the tool.
- **FR-008**: The tool MUST discover local worktrees for the repository and identify which branches are checked out in each worktree before operations that switch, rebase, restack, or otherwise move branch tips.
- **FR-009**: The tool MUST support restacking branches that are checked out in linked worktrees without attempting an invalid same-branch checkout in the current worktree.
- **FR-010**: The tool MUST refuse to mutate a branch through another worktree when that worktree has uncommitted changes or unresolved conflict state unless the user explicitly selects a documented recovery path.
- **FR-011**: The tool MUST report worktree-related restack blockers with the affected branch name, worktree path, reason, and next action needed.
- **FR-012**: The tool MUST retry a Git command only when its failure matches Git's canonical `index.lock` contention error.
- **FR-013**: The tool MUST limit `index.lock` retries to three retries after the initial attempt, using short increasing delays and a total retry window under one second.
- **FR-014**: The tool MUST NOT delete, rename, or otherwise modify an `index.lock` file while retrying or after retries are exhausted.
- **FR-015**: After exhausting `index.lock` retries, the tool MUST preserve the original command, exit status, stdout, and stderr in the reported failure.
- **FR-016**: The tool MUST discover likely pure dependencies or collision risks from branch content and present them as proposals unless the relationship is already explicitly confirmed.
- **FR-017**: The tool MUST allow users or agentic workflows to accept, reject, or override discovered relationship proposals.
- **FR-018**: The tool MUST produce a human-readable hive view that communicates which relationships are hard blockers, which are ordering dependencies, which are loose associations, and which branches are currently checked out in linked worktrees.
- **FR-019**: The tool MUST produce a merge-order recommendation that respects hard and ordering dependencies while leaving unrelated or merely associated work unordered where possible.
- **FR-020**: The tool MUST detect circular hard dependencies and report the affected branches before recommending a merge order.
- **FR-021**: The tool MUST continue to support existing linear stack workflows during the transition so users can adopt hive concepts incrementally.
- **FR-022**: The tool MUST avoid requiring network access, pull request creation, or a hosted service for core hive state creation, inspection, and planning.
- **FR-023**: The tool MUST expose relationship and worktree information in a form that both humans and automated agents can read reliably.
- **FR-024**: When PR metadata is available, the tool MUST classify each relevant branch in sync or cleanup as open, merged into trunk, merged into a parent branch, closed without merge, or ambiguous before rewriting history.
- **FR-025**: The tool MUST treat local stack parent metadata, PR base metadata, and local ancestry as separate signals and MUST NOT assume that any one of them alone defines the correct sync action in a drifted stack.
- **FR-026**: If a merged ancestor still has open descendants, the tool MUST preserve or reparent those descendants before pruning or rewriting the merged ancestor.
- **FR-027**: The tool MUST NOT treat a child branch as trunk-merged solely because its parent branch later merged to trunk; the tool MUST distinguish merged-into-parent from merged-into-trunk when deciding sync actions.
- **FR-028**: When PR metadata is unavailable or contradictory, the tool MUST fall back to local metadata and ancestry, and MUST report any ambiguous lifecycle classification before destructive cleanup begins.

### Key Entities *(include if feature involves data)*

- **Hive**: The local graph of active branch work and the relationships among those branches.
- **Branch Node**: A local branch participating in the hive, including its current identity and relationship state.
- **Relationship Edge**: A connection between branches, classified as a pure dependency, ordering dependency, or association.
- **Pure Dependency**: A relationship inferred or declared because branches edit overlapping files, chunks, or otherwise create direct integration risk.
- **Ordering Dependency**: A hard relationship where one branch relies on behavior, schema, contracts, or other functionality introduced by another branch.
- **Association**: A non-blocking relationship showing that branches belong to the same cluster of work without implying merge order.
- **Work Cluster**: A named or identifiable set of related branches that may contain any mix of dependencies, ordering constraints, associations, and independent work.
- **Discovery Proposal**: A suggested relationship produced by inspecting branch content or existing metadata that has not yet been accepted as authoritative.
- **Worktree**: A local checkout linked to the same repository object database, including its path, current branch, cleanliness state, and whether it can safely participate in hive operations.
- **Restack Operation**: A branch realignment action that updates dependent branch bases while preserving relationship metadata and respecting worktree ownership.
- **Git Lock Retry**: A bounded retry sequence for a Git command that failed specifically because a worktree index lock was already present.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer can represent at least three branch relationship types in one local repository: pure dependency, ordering dependency, and association.
- **SC-002**: A developer can view hive relationships for a repository with no pull requests and no network access.
- **SC-003**: In a test hive with known hard dependencies, merge-order recommendations place dependencies before dependents in 100% of cases.
- **SC-004**: In a test hive with only association relationships, merge-order recommendations do not falsely report associated branches as blockers.
- **SC-005**: Discovery identifies overlapping branch edits as relationship proposals in representative same-file and same-chunk scenarios.
- **SC-006**: Accepted, rejected, and manually edited relationships remain stable across repeated command runs and branch checkouts.
- **SC-007**: Users can continue using existing linear stack commands for branches that have not adopted hive relationships.
- **SC-008**: In a multi-worktree test repository, restacking does not fail solely because a target branch is checked out in another clean linked worktree.
- **SC-009**: In a multi-worktree test repository with dirty or conflicted linked worktrees, restacking reports precise blockers and leaves affected branches unchanged in 100% of tested cases.
- **SC-010**: A simulated transient `index.lock` failure that clears within three retries succeeds without user intervention in 100% of tested cases.
- **SC-011**: Persistent locks and non-lock Git failures are never retried indefinitely and retain their original failure details in 100% of tested cases.
- **SC-012**: In a representative merged-parent stack scenario, sync never rewrites a merged ancestor before preserving or reparenting open descendants.
- **SC-013**: In a representative child-merged-into-parent scenario, sync distinguishes merged-into-parent from merged-into-trunk in 100% of tested cases.

## Assumptions

- `git-hive` is the working product name for the spec; final branding can be revisited without changing the core feature.
- Local repository state is the source of truth for core hive relationships; pull request data may enrich the view later but is not required for the initial feature.
- Discovery proposes relationships rather than silently enforcing them because false positives are expected in real repositories.
- The initial feature focuses on branch-level relationships; commit-level and PR-level enrichments can be layered on later.
- Existing Charcoal and gt stack concepts remain available during migration rather than being removed in the first hive-oriented release.
- Agentic workflows are a first-class user of the relationship model, but humans must be able to inspect and correct any state those workflows create.
- Worktree-native behavior is a core requirement for the initial hive direction, not a later polish item, because hive alignment must survive branches being distributed across local worktrees.
- Lock retries address short-lived contention only; persistent locks require the user to resolve the active or stale Git process, and the tool never removes lock files automatically.
