# Quickstart: Fix PR Tree Duplication

## Prerequisites

- Install dependencies with the repository's existing Yarn setup.
- Work from branch `001-fix-pr-tree-duplication`.

## Implementation Path

1. Add generated dependency tree boundary markers in `apps/cli/src/actions/create_pr_body_footer.ts`.
2. Update `updatePrBodyFooter` in `apps/cli/src/actions/submit/submit_action.ts` to:
   - Replace valid marked regions in place.
   - Leave older unmarked tree text alone.
   - Append one marked section when no generated section exists.
   - Return stable output when applied repeatedly.
3. Add a user config option for single-PR tree rendering and hide the full single-PR generated tree behind a managed HTML comment block by default.
4. Update the submit flow to compute the updated body first and compare it to the existing body before calling `gh pr edit`.
5. Expand `apps/cli/test/actions/submit_action.test.ts` with cases for marker replacement, idempotency, malformed markers, user-authored content preservation, and single-PR rendering.

## Targeted Validation

```bash
yarn workspace @danerwilliams/charcoal run test-grep "updatePrBodyFooter"
```

## Broader Validation

```bash
yarn workspace @danerwilliams/charcoal run lint
yarn workspace @danerwilliams/charcoal run check
```

## Optional Full Validation

```bash
yarn workspace @danerwilliams/charcoal run test
```

## Manual Smoke Scenario

1. Create or identify a PR description body with an existing marked dependency tree.
2. Run the helper-level test or a stack submit path that updates dependency trees.
3. Confirm the resulting body contains one marked generated tree region, preserves user-authored content, and hides the full single-PR tree for one-PR stacks unless the config is disabled.
