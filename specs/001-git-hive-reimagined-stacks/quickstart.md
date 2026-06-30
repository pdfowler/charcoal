# Quickstart: Git Hive Work Graph

## Objective

Validate the first git-hive implementation slice: worktree-native restacking for local branches distributed across linked worktrees.

## Focused Validation

```bash
yarn workspace @danerwilliams/charcoal run test-grep "worktree|stack restack"
yarn workspace @danerwilliams/charcoal run check
yarn workspace @danerwilliams/charcoal run lint
```

## Manual Scenario: Clean Linked Worktree

1. Create a temporary repository with a tracked stack `main -> a -> b`.
2. Create a linked worktree for branch `b`.
3. Advance `main` so `b` needs restacking.
4. From the original worktree, run the stack restack command.
5. Confirm the command does not fail because `b` is checked out elsewhere.
6. Confirm `b` is rebased on the updated parent and the invoking worktree returns to its original branch.

## Manual Scenario: Dirty Linked Worktree

1. Use the same stack and linked worktree setup.
2. Add an uncommitted change in the linked worktree for branch `b`.
3. From the original worktree, run the stack restack command.
4. Confirm the command reports branch `b`, the linked worktree path, and the dirty-worktree blocker.
5. Confirm branch `b` and the dirty worktree contents are unchanged.

## Manual Scenario: Existing Single-Worktree Behavior

1. Create a tracked stack in a repository with no linked worktrees.
2. Advance the trunk branch.
3. Run the existing stack restack command.
4. Confirm current restack behavior and conflict continuation behavior remain compatible.

## Manual Scenario: Merged Parent With Open Child

1. Create a tracked stack where `root -> child -> grandchild`.
2. Mark `grandchild` as merged into `child`, then mark `root` as merged into `main`, while `child` remains open.
3. Run the sync or cleanup command from `root`.
4. Confirm the planner classifies `grandchild` as merged-into-parent rather than merged-into-trunk.
5. Confirm `child` is reparented or preserved before `root` is pruned.
6. Confirm the command does not squash `root` first and trigger descendant conflicts from already-consumed changes.

## Manual Scenario: Conflicting Parent Signals

1. Create a branch whose local Charcoal parent is `root` but whose PR base or fallback metadata now points to `main`.
2. Run the sync or cleanup command.
3. Confirm the command detects the disagreement and chooses the action that preserves the open branch rather than trusting one signal blindly.
4. Confirm the output makes the disagreement inspectable for the user.

## Manual Scenario: Transient Index Lock

1. Use a test seam or controlled Git wrapper that makes an index-writing command fail once with Git's canonical `index.lock` contention error.
2. Run branch switching or stack restack through the CLI.
3. Confirm the command retries and succeeds after the simulated lock clears.
4. Confirm no lock file is deleted by the CLI.

## Manual Scenario: Persistent Index Lock

1. Make the controlled Git command return the same `index.lock` contention failure for every attempt.
2. Run branch switching or stack restack through the CLI.
3. Confirm the command stops after the initial attempt plus three retries.
4. Confirm the final error preserves the original command, exit status, stdout, and stderr.
5. Confirm unrelated Git failures are returned immediately without retry.

## Expected Result

Restack and sync operations become aware of linked worktrees, classify merged and open branch neighborhoods before rewriting history, route safe mutations through the owning worktree, block unsafe dirty or conflicted worktrees, and preserve existing single-worktree stack behavior.
