import { expect } from 'chai';
import { resolveRestackFromRevision } from '../../../src/lib/engine/resolve_restack_from';

describe('resolveRestackFromRevision', () => {
  it('keeps the recorded revision when it already matches the merge-base', () => {
    const from = resolveRestackFromRevision({
      getMergeBase: () => {
        throw new Error('getMergeBase should not be called');
      },
      mergeBaseWithParent: 'abc',
      recordedParentRevision: 'abc',
    });

    expect(from).to.equal('abc');
  });

  it('advances to the merge-base when the recorded revision is a stale ancestor', () => {
    const from = resolveRestackFromRevision({
      getMergeBase: (left, right) => {
        expect(left).to.equal('stale');
        expect(right).to.equal('merge-base');
        return 'stale';
      },
      mergeBaseWithParent: 'merge-base',
      recordedParentRevision: 'stale',
    });

    expect(from).to.equal('merge-base');
  });

  it('keeps the recorded revision when it is not an ancestor of the merge-base', () => {
    const from = resolveRestackFromRevision({
      getMergeBase: (left, right) => {
        expect(left).to.equal('old-parent-tip');
        expect(right).to.equal('shared-ancestor');
        return 'shared-ancestor';
      },
      mergeBaseWithParent: 'shared-ancestor',
      recordedParentRevision: 'old-parent-tip',
    });

    expect(from).to.equal('old-parent-tip');
  });
});
