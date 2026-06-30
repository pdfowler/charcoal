# Contract: Worktree-Native Restack

## Scope

This contract defines expected CLI behavior for restacking hive or stack branches when linked git worktrees exist on the same machine, including sync or cleanup flows that may need to reparent descendants before mutating merged ancestors.

## Preconditions

- The repository may have one or more linked worktrees.
- A branch that needs restacking may be checked out in the invoking worktree, another linked worktree, or no worktree.
- Core behavior must not require pull requests, network access, or hosted state.

## Required Behaviors

1. Before checkout-sensitive restack mutation, the tool discovers linked worktrees for the repository.
2. For each target branch, the tool determines whether the branch is checked out in a linked worktree.
3. If a target branch is not checked out elsewhere, existing single-worktree restack behavior remains valid.
4. If a target branch is checked out in another clean linked worktree, restack mutation runs through that owning worktree rather than trying to check out the same branch in the invoking worktree.
5. If a target branch is checked out in another dirty or conflicted linked worktree, the branch is not mutated implicitly.
6. Blocked worktree output includes the affected branch, worktree path, blocker reason, and next action.
7. The invoking worktree's current branch is preserved after successful restack, blocked restack, or unchanged restack.
8. Existing restack conflict continuation remains available and identifies the worktree where continuation must occur.
9. A Git operation that fails with the canonical `index.lock` contention error is retried at most three times after the initial attempt with short increasing delays.
10. Git failures that do not match `index.lock` contention are not retried by this policy.
11. The tool never deletes or changes an `index.lock` file.
12. If lock contention persists after all retries, the command fails with its original command, exit status, stdout, and stderr intact.
13. If sync or restack encounters a merged ancestor with open descendants, descendant reparenting or preservation is planned before the ancestor is pruned or rewritten.

## Examples

### Clean linked worktree

Given branch `b` is checked out in `/repo.worktrees/b` and has no uncommitted changes, when the user runs `gt stack restack` from `/repo`, then `b` can be restacked through `/repo.worktrees/b` without a failed same-branch checkout in `/repo`.

### Dirty linked worktree

Given branch `b` is checked out in `/repo.worktrees/b` and has uncommitted changes, when the user runs `gt stack restack` from `/repo`, then the command reports `b`, `/repo.worktrees/b`, and the dirty-worktree blocker, and leaves `b` unchanged.

### Missing worktree

Given git reports a linked worktree path that no longer exists, when restack needs a branch owned by that worktree, then the command reports the stale worktree entry and does not attempt mutation through that path.

### Transient index lock

Given another Git process temporarily owns the target worktree's `index.lock`, when a switch or restack encounters the canonical lock contention error and the lock clears within the bounded retry window, then the operation succeeds without manual intervention.

### Persistent index lock

Given the target worktree's `index.lock` remains unavailable through all retries, when the retry window is exhausted, then the tool reports the original Git failure without deleting the lock.

### Merged ancestor with open child

Given branch `root` is merged while child branch `docs` is still open in a linked worktree, when sync or cleanup runs, then `docs` is preserved or reparented before `root` is pruned so the command does not replay `docs` onto rewritten merged history.

## Non-Goals For Initial Slice

- Automatically stashing, committing, or discarding changes in linked worktrees.
- Creating or removing worktrees automatically.
- Replacing all stack commands with hive commands.
- Persisting worktree path ownership in hive metadata.
