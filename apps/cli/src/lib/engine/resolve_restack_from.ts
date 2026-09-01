/**
 * Choose the `git rebase --onto` `from` revision for restacking a branch.
 *
 * Charcoal records `parentBranchRevision` when a branch last successfully
 * restacked (or was created). Restack normally uses that as `from` so that
 * after a parent rewrite we still replay from the old parent tip onto the new
 * one.
 *
 * When trunk (or another parent) fast-forwards and the branch history already
 * includes some of those shared commits — but metadata still points at an older
 * parent tip — using the recorded revision replays the overlap. That is what
 * surfaces as bogus conflicts on already-landed commits (e.g. `[skip ci]
 * release` package.json version bumps).
 *
 * If the recorded revision is an ancestor of the real merge-base with the
 * current parent tip, advance `from` to that merge-base so only branch-unique
 * commits are replayed. If it is not an ancestor (typical after a parent
 * rewrite), keep the recorded revision.
 */
export function resolveRestackFromRevision({
  recordedParentRevision,
  mergeBaseWithParent,
  getMergeBase,
}: {
  recordedParentRevision: string;
  mergeBaseWithParent: string;
  getMergeBase: (left: string, right: string) => string;
}): string {
  if (recordedParentRevision === mergeBaseWithParent) {
    return recordedParentRevision;
  }

  const recordedIsAncestorOfMergeBase =
    getMergeBase(recordedParentRevision, mergeBaseWithParent) ===
    recordedParentRevision;

  return recordedIsAncestorOfMergeBase
    ? mergeBaseWithParent
    : recordedParentRevision;
}
