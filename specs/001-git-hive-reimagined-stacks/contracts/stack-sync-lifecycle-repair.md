# Contract: Stack Sync Lifecycle Repair

## Scope

This contract defines expected CLI behavior when sync or cleanup runs against a stack or hive neighborhood that contains merged or closed branches, descendant branches with different lifecycle states, or conflicting local and PR parent signals.

## Preconditions

- The current branch is tracked by Charcoal or the future hive metadata layer.
- The active stack or hive neighborhood may contain a mix of open, merged, and closed branches.
- PR metadata may be available for some or all branches, but the command must still produce a safe result when it is missing.
- A merged parent branch may still have open descendants, merged descendants, or stale local base metadata.

## Required Behaviors

1. Before rewriting any branch, sync classifies each relevant branch using separate signals for local parent metadata, local ancestry, PR state, and PR base when available.
2. Sync MUST NOT assume that a branch with a merged PR should be squashed or rebased immediately if it still has open or unresolved descendants.
3. If a branch PR is merged into its parent branch but that parent is not yet merged into trunk, sync treats the branch as merged-into-parent rather than merged-into-trunk.
4. If a parent branch PR is merged into trunk while one or more descendants remain open, sync reparents or preserves those descendants based on their real lifecycle state before deleting or pruning the parent branch.
5. If PR state and local parent metadata disagree, sync surfaces the conflict to its planner and chooses the action that preserves descendant branches and avoids replaying already merged changes.
6. A branch whose PR is closed without merge is never silently treated as trunk-merged; the command must either preserve it, detach descendants safely, or report the ambiguity.
7. When PR metadata is unavailable, sync falls back to local ancestry and stack metadata and reports when the resulting lifecycle classification is ambiguous.
8. Worktree ownership and cleanliness checks still apply before any branch rewrite or deletion.
9. If sync cannot classify or repair a branch neighborhood safely, it fails before destructive history edits begin.

## Examples

### Merged parent with open child

Given branch `root` is merged into `main` and child branch `docs` remains open, when sync runs from `root`, then `docs` is reparented or preserved based on its actual state and `root` is not blindly squashed in a way that strands `docs`.

### Child merged into parent before trunk merge

Given branch `identity` is merged into parent branch `shared-ui`, and `shared-ui` is later merged into `root`, when sync runs from `root`, then `identity` is treated as already consumed by `shared-ui` and is not replayed as though it were independently merged to trunk.

### Stale base metadata

Given a local branch still records PR base `root` but GitHub now shows base `main`, when sync evaluates the branch after `root` merged, then the planner detects the disagreement and prefers the action that keeps the open branch reachable without rewriting trunk-merged history.

## Non-Goals For Initial Slice

- Solving every possible remote-only stack reconstruction case without local metadata.
- Automatically reopening, retargeting, or editing remote PRs.
- Inferring semantic merge intent from branch names alone.
