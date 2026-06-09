<!--
Sync Impact Report
Version change: template -> 1.0.0
Modified principles:
- Template principle 1 -> I. Single-Maintainer Stewardship
- Template principle 2 -> II. Evergreen Compatibility
- Template principle 3 -> III. User-Visible Reliability
- Template principle 4 -> IV. Testable CLI Behavior
- Template principle 5 -> V. Minimal, Reversible Change
Added sections:
- Open Source Operating Model
- Development Workflow and Quality Gates
Removed sections:
- Template section 2
- Template section 3
Templates requiring updates:
- ✅ .specify/templates/plan-template.md
- ✅ .specify/templates/spec-template.md
- ✅ .specify/templates/tasks-template.md
- ✅ .cursor/rules/specify-rules.mdc
- ⚠ .specify/templates/commands/*.md not present
Follow-up TODOs:
- None
-->

# Charcoal Personal Fork Constitution

## Core Principles

### I. Single-Maintainer Stewardship

This fork MUST optimize for a single maintainer's ability to understand, ship,
rollback, and maintain changes over time. New process, architecture, and
dependencies MUST earn their cost by reducing real maintenance burden or user
risk. Community contributions are welcome, but the maintainer's workflow,
roadmap, and review capacity are the primary planning constraints.

Rationale: This is a personal fork first. Sustainable solo maintenance beats
process completeness that cannot be carried consistently.

### II. Evergreen Compatibility

The fork MUST favor small, continuous updates over large delayed migrations.
Runtime, package, GitHub CLI, and repository workflow assumptions SHOULD stay
close to currently supported versions unless compatibility requires a temporary
hold. Deprecations MUST be handled deliberately, with migration notes when user
behavior changes.

Rationale: Evergreen maintenance keeps the CLI useful in modern repositories
and avoids expensive catch-up work.

### III. User-Visible Reliability

Changes MUST protect the user's working tree, branches, pull requests, and PR
descriptions. Commands that mutate git state or GitHub state MUST be
idempotent where practical, clear about what changed, and conservative about
discarding user-authored content. Destructive behavior MUST require an explicit
flag, prompt, or documented precondition.

Rationale: The CLI sits directly in a developer's daily workflow. Reliability
is measured by whether repeated use remains safe and predictable.

### IV. Testable CLI Behavior

Every behavior change MUST have a focused validation path. User-facing CLI
behavior MUST be covered by tests at the smallest useful level, with broader
integration coverage when the behavior crosses git state, GitHub state, or
configuration boundaries. Bug fixes MUST include a regression test unless the
maintainer documents why the test would be more brittle than the bug.

Rationale: Single-maintainer speed depends on confidence. Tests MUST make
future changes easier rather than create ceremony.

### V. Minimal, Reversible Change

Implementations MUST prefer the smallest change that satisfies the spec and
fits existing local patterns. New abstractions, metadata formats, commands, or
configuration fields MUST have a clear owner and migration story. Large
roadmap ideas SHOULD be split into durable specs before code is written.

Rationale: Small reversible changes make the fork easier to keep evergreen and
reduce the cost of correcting a direction later.

## Open Source Operating Model

This repository remains an open-source fork of Charcoal and MUST preserve
upstream attribution, license notices, and useful compatibility with upstream
concepts where they still serve the maintainer's workflow. Public-facing docs
MUST be honest that this is a personal fork and not an upstream Charcoal
commitment.

Issues, specs, and roadmap artifacts SHOULD be used to make intent durable.
They MUST NOT become a requirement for every small fix when a direct commit is
clearer and lower overhead.

## Development Workflow and Quality Gates

Specs and plans MUST identify user value, safety risks, validation commands,
and compatibility impact before implementation. Implementation tasks MUST be
ordered so the most valuable independently testable behavior lands first.

Before merging or committing implementation work, the maintainer or agent MUST:

- Check the working tree and avoid staging unrelated user changes.
- Run focused tests for the changed behavior.
- Run lint/typecheck/build checks when the change touches shared CLI behavior
  or package contracts.
- Document skipped validation and the reason when a check is not practical.
- Use conventional commit messages for durable history.

## Governance

This constitution governs Spec Kit planning and implementation in this fork.
When it conflicts with generated templates, this constitution wins.

Amendments MUST update this file, include a Sync Impact Report, and propagate
material changes to dependent templates or runtime guidance. Versioning follows
semantic versioning:

- MAJOR for backward-incompatible governance or principle redefinitions.
- MINOR for new principles, sections, or materially expanded rules.
- PATCH for clarifications and non-semantic wording changes.

Plans and reviews MUST cite any intentional constitution violation in their
Complexity Tracking section with the simpler alternative that was rejected.

**Version**: 1.0.0 | **Ratified**: 2026-05-27 | **Last Amended**: 2026-05-27
