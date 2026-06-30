# Research: Git Hive Work Graph

## Decision: Treat worktree-native restacking as the first implementation slice

**Rationale**: The hive model depends on related work being spread across local worktrees. Existing stack commands already fail around branch switching and restacking when a target branch is checked out elsewhere, so fixing safe worktree mutation is the necessary foundation before richer hive relationship discovery.

**Alternatives considered**:

- Build the full hive graph first: rejected because graph metadata is less useful if mutation commands still fail in multi-worktree setups.
- Only improve error messages for existing failures: rejected because the critical workflow requires safe restacking, not just clearer failure.

## Decision: Discover worktrees from live git state

**Rationale**: `git worktree list --porcelain` provides a local, repository-native source of worktree paths, current branches, and HEADs. Reading live git state avoids stale persisted worktree paths and fits the requirement that core hive behavior does not rely on PRs or cloud state.

**Alternatives considered**:

- Persist a separate worktree registry in hive metadata: rejected for the initial slice because worktree paths drift and git already owns this inventory.
- Shell out to ad hoc parsing of human-formatted `git worktree list`: rejected because porcelain output is more stable and testable.

## Decision: Route branch mutation through the branch's owning worktree when needed

**Rationale**: Git refuses to check out a branch in one worktree when it is already checked out in another. If a restack target branch is owned by a clean linked worktree, the safe path is to execute the rebase from that owning worktree rather than forcing an invalid checkout in the invoking worktree.

**Alternatives considered**:

- Force checkout or detach the branch in the invoking worktree: rejected because it risks surprising branch state changes and conflicts with git worktree protections.
- Require the user to manually move to each worktree before restacking: rejected because hive alignment should work across local worktrees.

## Decision: Block dirty or conflicted owning worktrees by default

**Rationale**: Restack mutates branch history. If the branch's owning worktree has uncommitted changes or an in-progress rebase/conflict, implicit mutation risks data loss or confusing continuation state. The command should report the branch, worktree path, blocker reason, and continuation guidance.

**Alternatives considered**:

- Auto-stash dirty worktrees: rejected for the first slice because it adds hidden mutable state and recovery complexity.
- Force rebase over dirty worktrees: rejected because it violates user-visible reliability.

## Decision: Keep hive metadata separate from worktree inventory

**Rationale**: Hive relationships need durable repository-local metadata, but worktree location and cleanliness are operational state. The first implementation should not duplicate worktree inventory in hive metadata; instead, it should enrich hive views and restack decisions with live worktree status.

**Alternatives considered**:

- Store worktree ownership on each branch node: rejected because it becomes stale when users create, remove, or move worktrees outside the CLI.

## Decision: Add focused multi-worktree integration tests

**Rationale**: The failure mode crosses git state, branch checkout ownership, and restack behavior. Pure unit tests are useful for parsing, but the key confidence comes from exercising real linked worktrees in temporary repositories.

**Alternatives considered**:

- Mock all git worktree behavior: rejected because it would miss the exact git checkout restrictions this feature must handle.

## Decision: Retry only canonical index lock contention in the central Git runner

**Rationale**: Git creates `index.lock` with exclusive creation to prevent concurrent index writers. Short-lived contention can be caused by another legitimate Git process, including background index refreshes. Since branch switching, rebasing, and future hive mutation commands share the central runner, retrying there provides consistent behavior without scattering lock handling across commands.

The policy is one initial attempt plus at most three retries with increasing delays of 100ms, 250ms, and 500ms. A failure is retryable only when stderr matches Git's canonical inability to create an `index.lock` because the file exists. The runner never deletes the lock and returns the original command failure details if the retry window is exhausted.

**Alternatives considered**:

- Delete the lock automatically: rejected because the lock may belong to a live Git process and deleting it would violate repository safety.
- Retry every exit-code-128 failure: rejected because authentication, invalid refs, repository corruption, and other permanent failures should surface immediately.
- Retry only in `switchBranch`: rejected because rebase and other index-writing commands can encounter the same contention, and command-specific handling would drift.
- Retry indefinitely: rejected because a persistent or stale lock requires user intervention and should not hang an agent workflow.

## Decision: Treat sync lifecycle classification as a separate planning step before branch rewrite

**Rationale**: In the live `feat/ENG-7187/ENG-7641_nc_nested_routes_central` monorepo stack investigated on June 29, 2026, `gt stack sync` matched the merged root PR `#10396`, squashed the root branch, and then immediately conflicted while restacking child branch `#10431`. The branch web combined a merged root PR, an open child PR still locally parented to that root, and merged descendants that had already been consumed by parent PRs. That failure shows sync cannot start by rewriting whichever branch name matches a trunk commit. It first needs a per-branch lifecycle classification that distinguishes open, merged-into-trunk, merged-into-parent, closed-without-merge, and ambiguous branches.

**Alternatives considered**:

- Keep the current branch-name match and rewrite flow: rejected because it can replay already-consumed descendant changes and strand open children when a merged parent still anchors local stack metadata.
- Compare every branch directly to `main`: rejected because stacked children may be merged into their parent long before anything reaches trunk.

## Decision: Keep parent signals separate and resolve conflicts conservatively

**Rationale**: The same monorepo investigation showed three distinct parent signals drifting apart at once: Charcoal tracked `feat/ENG-7187/chore_review_learnings_skills` under the merged root branch, GitHub showed that PR based on `main`, and other descendants carried stale or duplicate `github-pr-base-branch` entries. A safe sync flow must treat local stack parent, PR base, and local ancestry as independent inputs and choose the action that preserves descendant reachability before cleaning up merged ancestors.

**Alternatives considered**:

- Treat PR base as the sole source of truth: rejected because the broader hive model must work without PR metadata and local stack operations still need a local parent.
- Treat local Charcoal parent as the sole source of truth: rejected because merged-parent cleanup needs to react when remote PR state has already moved on.

## Decision: Reparent open descendants before pruning merged ancestors

**Rationale**: When a parent branch is merged into trunk but a child branch remains open, the safe cleanup is to reattach or preserve that child before deleting or collapsing the merged parent. This matches the real `#10396` and `#10414` relationship observed in monorepo and avoids rewriting the root in a way that forces immediate descendant conflicts.

**Alternatives considered**:

- Squash and rebase the merged parent first, then restack descendants: rejected because this was the failing behavior in the observed `gt stack sync` run.
- Leave merged parents in place indefinitely: rejected because stale merged branches make the local hive and stack harder to reason about.
