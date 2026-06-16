# Contract: PR Description Dependency Tree Update

## Scope

This contract defines the observable behavior for updating generated PR dependency tree content inside a pull request description.

## Operation

`Update PR description dependency tree`

Inputs:

- Current PR description body, which may be empty.
- Newly generated dependency tree for the PR being updated.

Output:

- Updated PR description body.

## Guarantees

1. The output contains exactly one marked generated dependency tree region when the operation succeeds.
2. If a valid generated boundary is present, the content inside that boundary is replaced by the new generated tree.
3. If no generated dependency tree is present, the new generated tree is added once.
4. Older unmarked dependency tree text is treated as ordinary PR body content and is not automatically removed.
5. User-authored content outside generated dependency tree regions is preserved.
6. Running the operation repeatedly with the same input tree produces the same output after the first successful normalization.
7. Malformed generated boundaries do not cause repeated duplicate appends.
8. When generating a tree for a stack that contains exactly one PR, the generated tree is hidden inside a managed HTML comment block by default unless the user disables that behavior in config.

## Acceptance Examples

### Existing marked tree

Given a PR description with a complete generated start marker and end marker, when the dependency tree is updated, then the marked region is replaced in place and no second tree is appended.

### No generated tree

Given a PR description with only user-authored content, when the dependency tree is updated, then the user-authored content remains and one generated tree is added.

### Older unmarked tree content

Given a PR description with older unmarked dependency tree content, when the dependency tree is updated, then the older content remains unchanged and one current marked generated tree is appended.

### User-authored similar heading

Given a PR description with a user-authored heading that resembles a dependency tree heading, when the dependency tree is updated, then that user-authored section is preserved.

### Single-PR stack default

Given a stack with exactly one PR, when the dependency tree is generated with default settings, then the generated region contains one hidden HTML comment block with the generated heading, single PR line, attribution, and configuration hint.
