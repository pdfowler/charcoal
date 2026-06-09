# Research: Fix PR Tree Duplication

## Decision: Use hidden boundary comments for generated tree ownership

**Rationale**: The generated dependency tree is part of a free-form PR description. Hidden comments give the tool a durable ownership boundary without changing the visible tree format for reviewers. They also match the user's preferred approach and allow exact replacement of the generated region.

**Alternatives considered**:

- Continue replacing by visible heading and footer only. Rejected because the current implementation only replaces terminal matches and can leave earlier duplicates.
- Move dependency trees to PR comments. Rejected because the specification keeps the generated tree in the PR description and this would change user workflow.

## Decision: Only replace marked sections; leave unmarked legacy sections alone

**Rationale**: Treating unmarked legacy sections as generated content risks rewriting user-authored prose and adds migration complexity that is not required for this fork. Hidden markers are the only authoritative ownership signal. Older unmarked trees remain visible history in the PR body and the new marked tree is appended once.

**Alternatives considered**:

- Attempt legacy migration using the generated title plus footer. Rejected because it can still misclassify prose and because cleanup of older trees is not required here.
- Treat any `PR Dependency Tree` heading as generated. Rejected because users may write similar headings manually.

## Decision: Compare transformed body against current body

**Rationale**: The current submit flow skips updates when the current body contains the exact new footer. That shortcut can preserve stale marked sections and malformed marker states. Computing the updated body first and comparing strings keeps replacement and idempotency on one path.

**Alternatives considered**:

- Keep `body.includes(footer)` and add special duplicate checks. Rejected because it spreads the ownership logic across multiple checks and is easier to regress.

## Decision: Keep tests focused on the pure body transform

**Rationale**: The highest-risk behavior is deterministic text transformation. Focused helper tests can cover marker replacement, idempotency, malformed markers, content preservation, and single-PR rendering without requiring GitHub CLI integration.

**Alternatives considered**:

- Add full submit integration tests around `gh pr edit`. Rejected for this feature because they would be slower and more brittle while still depending on the same string transform.

## Decision: Use user config for single-PR placeholder rendering

**Rationale**: Charcoal already has an established user config mechanism and `gt user ...` subcommands for boolean toggles. A one-PR rendering preference belongs there so maintainers can opt out without introducing repo config or command flags in the submit path.

**Alternatives considered**:

- Hard-code the commented single-PR placeholder behavior. Rejected because the maintainer explicitly wants a compatible toggle.
- Add a per-command flag on submit. Rejected because this is a stable user preference, not a one-off submission option.

## Decision: No new dependencies

**Rationale**: The generated section has a small bounded format. Existing TypeScript and regular expression/string helpers are sufficient, and avoiding a markdown parser keeps the CLI lightweight.

**Alternatives considered**:

- Parse PR bodies as markdown. Rejected because hidden comments and generated footer evidence provide a simpler and more direct ownership model.
