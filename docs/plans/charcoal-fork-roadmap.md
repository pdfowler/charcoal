# Charcoal Fork Roadmap

This document tracks roadmap work for my personal fork of Charcoal. It is not an upstream project commitment; it is a durable planning artifact for the workflow improvements I want from the CLI I use day to day.

## Goals

- Make stacked PR metadata reliable enough that repeated submit/sync operations are safe.
- Preserve useful stack context without keeping stale or misleading closed PRs around.
- Move personal-fork behavior into normal Charcoal commands instead of keeping one-off commands and manual cleanup habits.
- Keep the CLI fast enough for large repositories and branch-heavy workflows.

## Quick Wins

### 0. Restack Skips Stale Parent Overlap

`restackBranch` / `rebaseBranchOntoFetched` used cached `parentBranchRevision` as
`git rebase --onto` `from`. After `git sync-main` (or any trunk FF) when branch
history already includes some of those shared commits but metadata still points
at an older tip, restack replayed the overlap — classic symptom: conflicts on
`chore(monorepo): [skip ci] release` `package.json` version bumps.

Fix: `resolveRestackFromRevision` advances `from` to `merge-base(branch, parent)`
when the recorded revision is an ancestor of that merge-base; keeps the recorded
revision after parent rewrites (where it is not an ancestor).

### 1. Replace PR Dependency Tree Reliably

Repeated submits can duplicate the `PR Dependency Tree` section in PR descriptions. The current implementation in `apps/cli/src/actions/submit/submit_action.ts` replaces only a terminal matching footer and skips cleanup when the exact new footer is already present somewhere in the body.

Proposed implementation:

- Add hidden start/end markers around the generated tree in `apps/cli/src/actions/create_pr_body_footer.ts`.
- Update `updatePrBodyFooter` to replace a bounded section in place.
- Keep a legacy cleanup path that collapses duplicate unmarked `#### PR Dependency Tree` sections to one generated section.
- Remove the exact-body `includes` shortcut or replace it with a normalized comparison after cleanup.

Tests:

- Existing body with one bounded tree is replaced in place.
- Existing body with multiple legacy trees is collapsed to one tree.
- Existing body with no tree appends the bounded tree.
- Existing body whose tree is followed by other content is preserved correctly.

### 2. Prefer Active PRs For Branch Lookups

When multiple PRs exist for the same branch, code paths that call `gh pr view <branch>` can resolve an older closed PR. This affects PR info sync and submit/update behavior.

Proposed implementation:

- Add an explicit open-PR lookup that uses `gh pr list --head <branch> --state open --json ...`.
- Use stored PR numbers for known update operations before falling back to branch lookups.
- Keep closed or merged PR metadata only when it is the stored PR for the branch and no open replacement exists.
- Update `apps/cli/src/lib/api/pr_info.ts` and `apps/cli/src/actions/submit/submit_prs.ts` together so sync and submit agree on PR selection.

Tests:

- A branch with stale closed metadata and an open replacement resolves to the open PR.
- A branch lookup that would otherwise return a closed PR prefers the open PR from the list result.
- Submit update edits the known PR number instead of whichever PR `gh pr view <branch>` returns.

### 3. Optional Stacked PR Label

Add an opt-in label for PRs that are part of a stack. This can support repository policy that prevents upstack PRs from being merged prematurely.

Proposed implementation:

- Add user or repo configuration for the label name, likely through the existing spiffy config patterns in `apps/cli/src/lib/spiffy/user_config_spf.ts` or repo config if this should be repository-specific.
- Apply the label after PR creation or update in the submit flow.
- Treat label failures as visible warnings unless GitHub integration is explicitly required for the command.

## Designed Follow-Ups

### Preserve Merged Stack History

Lower PRs disappear from the generated tree after their branches are merged and cleaned up. Preserving history should be opt-in and should exclude PRs that are closed without being merged.

This likely needs a durable history model because `apps/cli/src/actions/sync/clean_branches.ts` deletes branches and rewrites parents. Once a branch is gone, `apps/cli/src/actions/create_pr_body_footer.ts` cannot reconstruct it from the live stack alone.

Open design points:

- Where history should live: branch metadata, a repo-level ref, or a local config artifact.
- Whether history belongs to branch names, PR numbers, or both.
- How to prune history when a PR is closed without merge.

### Fold Stack Sync Into Native Commands

The current stack-sync behavior should become part of native command flows instead of living as a separate concept.

Likely path:

- Start with `repo sync`, since `apps/cli/src/actions/sync/sync.ts` already pulls trunk, syncs PR info, deletes merged branches, and optionally restacks.
- Generalize squash-merge recognition from `apps/cli/src/lib/git/is_merged.ts` behind a cleaner sync primitive.
- Revisit downstack and upstack command behavior after the repo-level primitive is stable.

## Larger Roadmap

### Stack Sync Performance

The squash-merge detector is git-command-heavy. It should be profiled before changing command surfaces so performance work is tied to measured hotspots.

### Interactive Branch Switching

`apps/cli/src/actions/checkout_branch.ts` and `apps/cli/src/actions/log.ts` already have interactive branch selection. The next improvement should make common branch-switching flows easier without making non-interactive use ambiguous.

### Worktree-Aware Restack

Restacking fails when branches in the same stack are checked out across worktrees. This requires changes around git branch operations, rebase behavior, and probably explicit detection of worktree ownership before mutating branches.

### Large-Repo Log Performance

`apps/cli/src/actions/log.ts`, `apps/cli/src/actions/show_branch.ts`, and commit range helpers should be profiled for large repositories. Existing large-repo tests indicate this is already a known sensitive area.

### Stackless Grouping

Sometimes related PRs are stacked only to keep them associated, not because they depend on each other. A grouping model could allow association without forcing parent/child dependency semantics.

### Multiple Dependencies

Supporting multiple parents for one branch is a larger engine model change. It would affect metadata, traversal, rendering, restack semantics, and PR base selection. Treat this as exploratory until the single-parent roadmap is healthier.

## Suggested Implementation Order

1. Fix dependency tree replacement and legacy duplicate cleanup.
2. Fix active PR lookup and submit update targeting.
3. Add optional stacked PR labeling.
4. Design merged-history preservation.
5. Integrate stack sync into native sync flows.
6. Profile and address performance-sensitive areas.
7. Explore grouping and multiple-dependency models.
