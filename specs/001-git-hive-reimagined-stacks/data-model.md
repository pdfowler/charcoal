# Data Model: Git Hive Work Graph

## Hive

Represents the local graph of active branch work and relationships.

**Fields**:

- `branches`: set of branch nodes known to the hive.
- `relationships`: set of relationship edges among branch nodes.
- `clusters`: optional work clusters grouping related branches.

**Validation Rules**:

- Every relationship endpoint must reference an existing or recoverable branch node.
- Hard dependency cycles must be detected before merge-order recommendations.
- Hive data must remain usable without pull request metadata or network access.

## Branch Node

Represents a local branch participating in the hive.

**Fields**:

- `name`: branch name.
- `revision`: current branch tip known at read time.
- `parent`: optional existing Charcoal stack parent during transition.
- `parentSignals`: local parent candidates from Charcoal metadata, PR base metadata, and ancestry.
- `lifecycleState`: `open`, `merged-into-parent`, `merged-into-trunk`, `closed-unmerged`, or `ambiguous`.
- `worktreeStatus`: live operational status if checked out in a linked worktree.

**Validation Rules**:

- Branch identity must survive normal branch checkouts and restack operations.
- Conflicting parent signals must remain inspectable rather than being collapsed into one hidden parent.
- Deleted or renamed branches must be reported as stale rather than silently dropped from user-visible output.

## Parent Signal

Represents one source of truth about where a branch thinks it belongs.

**Fields**:

- `source`: `charcoal`, `pull-request`, or `ancestry`.
- `parentBranch`: candidate parent branch name.
- `confidence`: `authoritative`, `advisory`, or `stale`.
- `observedAt`: time or command context that produced the signal.

**Validation Rules**:

- Different sources may disagree and must not overwrite one another silently.
- A stale signal must remain visible to the sync planner until it is reconciled or discarded.

## Branch Lifecycle

Represents how sync should treat a branch during cleanup.

**Fields**:

- `branch`: branch being classified.
- `state`: `open`, `merged-into-parent`, `merged-into-trunk`, `closed-unmerged`, or `ambiguous`.
- `matchedPrNumber`: optional PR number when available.
- `baseBranch`: local or PR-derived base branch used for classification.
- `descendantStates`: lifecycle summaries for direct descendants that may block pruning.

**Validation Rules**:

- A branch cannot be treated as `merged-into-trunk` solely because it is closed.
- An open descendant must block deletion or destructive rewrite of its nearest merged ancestor until it is reparented or otherwise preserved.
- Classification may use PR metadata when available but must remain representable without it.

## Relationship Edge

Represents a connection between two branch nodes.

**Fields**:

- `source`: branch where the relationship starts.
- `target`: branch the source depends on or is associated with.
- `type`: `pure-dependency`, `ordering-dependency`, or `association`.
- `sourceKind`: `explicit`, `discovered`, or `accepted-discovery`.

**Validation Rules**:

- `pure-dependency` and `ordering-dependency` affect merge-order recommendations.
- `association` groups related work but does not imply blocking order.
- Discovered relationships remain proposals until accepted or rejected.

## Work Cluster

Represents related branches that share a product, bug, agent task, or review context.

**Fields**:

- `id`: stable cluster identifier.
- `name`: optional human-readable label.
- `branches`: branch nodes included in the cluster.

**Validation Rules**:

- Cluster membership does not create dependency edges by itself.
- A branch may belong to more than one cluster only if the UI and command output make that overlap clear.

## Worktree

Represents a linked local checkout for the same repository.

**Fields**:

- `path`: absolute filesystem path to the worktree.
- `branch`: checked-out branch if the worktree is on a branch.
- `head`: current HEAD revision.
- `state`: `clean`, `dirty`, `conflicted`, `detached`, `missing`, or `unknown`.
- `isCurrent`: whether this is the invoking worktree.

**Validation Rules**:

- A branch checked out in a linked worktree is owned by that worktree for checkout-sensitive mutations.
- Dirty or conflicted worktrees block implicit restack mutation.
- Missing or prunable worktree entries must be reported clearly and must not be used for mutation.

## Restack Operation

Represents a branch realignment action across one or more hive or stack branches.

**Fields**:

- `requestedBranches`: ordered list of branches to restack.
- `executionPlan`: per-branch worktree routing and blocker status.
- `lifecyclePlan`: per-branch lifecycle classification used to decide prune, preserve, or reparent actions.
- `result`: `complete`, `blocked`, `conflict`, or `unchanged`.
- `continuationState`: branch and worktree context needed to continue after conflict.

**Validation Rules**:

- Dependencies must be restacked before dependents.
- Merged ancestors cannot be pruned until open descendants have a safe parent.
- Branch mutation must run in the owning clean worktree when the branch is checked out elsewhere.
- On blocked or conflicted operations, unaffected branch state must remain recoverable and continuation guidance must identify the correct worktree.

## Discovery Proposal

Represents a suggested relationship found by inspecting branch content or metadata.

**Fields**:

- `branches`: affected branch pair or set.
- `suggestedType`: proposed relationship type.
- `evidence`: brief explanation such as overlapping file or chunk.
- `status`: `pending`, `accepted`, `rejected`, or `changed`.

**Validation Rules**:

- Pending proposals must not silently become hard dependencies.
- Rejected proposals must not keep reappearing unchanged without new evidence.

## Git Lock Retry

Represents bounded recovery from transient Git index lock contention.

**Fields**:

- `command`: Git command and arguments being retried.
- `attempt`: current attempt number, including the initial attempt.
- `maxAttempts`: fixed maximum of four total attempts.
- `delaysMs`: retry delays of 100, 250, and 500 milliseconds.
- `failure`: original exit status, stdout, and stderr retained for final reporting.

**Validation Rules**:

- Retry eligibility requires the canonical `index.lock` and `File exists` failure signature.
- Non-lock failures are returned immediately.
- The retry sequence never deletes or modifies the lock file.
- Exhaustion returns the original Git failure details after recording the number of attempts.

**State Transitions**:

```text
initial command failure
  -> non-lock failure -> failed
  -> index lock contention -> waiting

waiting
  -> retry succeeds -> complete
  -> retry sees lock contention and attempts remain -> waiting
  -> retry sees lock contention and attempts exhausted -> failed
  -> retry sees a different failure -> failed
```
