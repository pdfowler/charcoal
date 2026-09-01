import { expect } from 'chai';
import { execSync } from 'child_process';
import { allScenes } from '../../lib/scenes/all_scenes';
import { configureTest } from '../../lib/utils/configure_test';
import { expectCommits } from '../../lib/utils/expect_commits';

for (const scene of allScenes) {
  // eslint-disable-next-line max-lines-per-function
  describe(`(${scene}): stack restack`, function () {
    configureTest(this, scene);

    it('Can restack a stack of three branches', () => {
      scene.repo.createChange('2', 'a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `2`]);
      scene.repo.createChangeAndCommit('2.5', 'a.5');

      scene.repo.createChange('3', 'b');
      scene.repo.runCliCommand([`branch`, `create`, `b`, `-m`, `3`]);
      scene.repo.createChangeAndCommit('3.5', 'b.5');

      scene.repo.createChange('4', 'c');
      scene.repo.runCliCommand([`branch`, `create`, `c`, `-m`, `4`]);

      expectCommits(scene.repo, '4, 3.5, 3, 2.5, 2, 1');

      scene.repo.checkoutBranch('main');
      scene.repo.createChangeAndCommit('1.5', 'main');
      expect(
        scene.repo.listCurrentBranchCommitMessages().slice(0, 2).join(', ')
      ).to.equal('1.5, 1');

      scene.repo.runCliCommand(['stack', 'restack', '-q']);

      expect(scene.repo.currentBranchName()).to.equal('main');

      scene.repo.checkoutBranch('c');
      expectCommits(scene.repo, '4, 3.5, 3, 2.5, 2, 1.5, 1');
    });

    it('Can handle merge conflicts', () => {
      scene.repo.createChange('2');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `2`]);

      scene.repo.createChange('3');
      scene.repo.runCliCommand([`branch`, `create`, `b`, `-m`, `3`]);

      scene.repo.checkoutBranch('main');
      scene.repo.createChangeAndCommit('1.5');

      expect(() =>
        scene.repo.runCliCommand(['stack', 'restack', '-q'])
      ).to.throw();
      expect(scene.repo.rebaseInProgress()).to.eq(true);

      scene.repo.resolveMergeConflicts();

      expect(() => scene.repo.runCliCommand(['continue', '-q'])).to.throw();
      expect(scene.repo.rebaseInProgress()).to.eq(true);

      scene.repo.markMergeConflictsAsResolved();
      scene.repo.runCliCommand(['continue', '-q']);

      expect(scene.repo.rebaseInProgress()).to.eq(false);
      expect(scene.repo.currentBranchName()).to.eq('main');

      scene.repo.checkoutBranch('b');
      expect(
        scene.repo.listCurrentBranchCommitMessages().slice(0, 4).join(', ')
      ).to.equal('3, 2, 1.5, 1');
    });

    it('Can restack one specific stack', () => {
      scene.repo.createChange('a', 'a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `a`]);

      scene.repo.createChange('b', 'b');
      scene.repo.runCliCommand([`branch`, `create`, `b`, `-m`, `b`]);

      scene.repo.checkoutBranch('main');
      scene.repo.createChangeAndCommit('1.5', '1.5');

      scene.repo.checkoutBranch('b');

      scene.repo.runCliCommand(['stack', 'restack', '-q']);

      expect(scene.repo.currentBranchName()).to.eq('b');
      expectCommits(scene.repo, 'b, a, 1.5, 1');
    });

    it('Skips shared parent commits when parentBranchRevision is stale', () => {
      // Branch is created while main is at the stale parent tip.
      scene.repo.createChange('feature', 'feature');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `feature`]);

      // Main gains an overlapping commit (same file path as a later bump).
      scene.repo.checkoutBranch('main');
      scene.repo.createChangeAndCommit('version-1', 'version');

      // Outside Charcoal: advance the branch history onto that main tip while
      // leaving parentBranchRevision pointed at the older parent tip.
      scene.repo.checkoutBranch('a');
      execSync(`git -C "${scene.repo.dir}" rebase main`);

      // Main advances again with a conflicting change on the same file. A naive
      // restack from the stale parent tip would replay version-1 and conflict.
      scene.repo.checkoutBranch('main');
      scene.repo.createChangeAndCommit('version-2', 'version');

      scene.repo.checkoutBranch('a');
      scene.repo.runCliCommand(['stack', 'restack', '-q']);

      expect(scene.repo.rebaseInProgress()).to.eq(false);
      expect(scene.repo.currentBranchName()).to.eq('a');
      expectCommits(scene.repo, 'feature, version-2, version-1');
    });
  });
}
