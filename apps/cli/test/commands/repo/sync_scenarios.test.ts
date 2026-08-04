import { API_ROUTES } from '@withgraphite/graphite-cli-routes';
import { expect } from 'chai';
import fs from 'fs-extra';
import nock from 'nock';
import path from 'path';
import stripAnsi from 'strip-ansi';
import {
  readMetadataRef,
  writeMetadataRef,
} from '../../../src/lib/engine/metadata_ref';
import { DEFAULT_GRAPHITE_API_SERVER } from '../../../src/lib/spiffy/user_config_spf';
import { allScenes } from '../../lib/scenes/all_scenes';
import { configureTest } from '../../lib/utils/configure_test';
import { expectBranches } from '../../lib/utils/expect_branches';
import { expectCommits } from '../../lib/utils/expect_commits';
import { expectParentMap } from '../../lib/utils/expect_parent_map';
import {
  fakeGitSquashAndMerge,
  fakeGitSquashAndMergeInto,
} from '../../lib/utils/fake_squash_and_merge';

type TScenarioContext = {
  output?: string;
};

type TRepoSyncScenario = {
  name: string;
  setup: (scene: (typeof allScenes)[number], ctx: TScenarioContext) => void;
  run?: (scene: (typeof allScenes)[number], ctx: TScenarioContext) => void;
  assert: (scene: (typeof allScenes)[number], ctx: TScenarioContext) => void;
};

function createTrackedStack(
  scene: (typeof allScenes)[number],
  branchNames: string[]
): void {
  branchNames.forEach((branchName, index) => {
    scene.repo.createChange(`${index + 2}`, branchName);
    scene.repo.runCliCommand([
      `branch`,
      `create`,
      branchName,
      `-m`,
      branchName,
    ]);
  });
}

function setPrState(
  scene: (typeof allScenes)[number],
  branchName: string,
  state: 'OPEN' | 'CLOSED' | 'MERGED'
): void {
  writeMetadataRef(
    branchName,
    {
      ...readMetadataRef(branchName, scene.dir),
      prInfo: { ...readMetadataRef(branchName, scene.dir).prInfo, state },
    },
    scene.dir
  );
}

const defaultRun = (
  scene: (typeof allScenes)[number],
  ctx: TScenarioContext
): void => {
  ctx.output = stripAnsi(
    scene.repo.runCliCommandAndGetOutput([`repo`, `sync`, `-f`, `--no-pull`])
  );
};

const scenarios: TRepoSyncScenario[] = [
  {
    name: 'noops when there are no tracked stacks',
    setup: () => {},
    assert: () => {},
  },
  {
    name: 'deletes a single branch that was squash-merged to trunk',
    setup: (scene) => {
      createTrackedStack(scene, ['a']);
      fakeGitSquashAndMerge(scene.repo, 'a', 'squash_a');
    },
    assert: (scene) => {
      expectBranches(scene.repo, 'main');
    },
  },
  {
    name: 'deletes a branch marked merged by PR metadata',
    setup: (scene) => {
      createTrackedStack(scene, ['a']);
      setPrState(scene, 'a', 'MERGED');
    },
    assert: (scene) => {
      expectBranches(scene.repo, 'main');
    },
  },
  {
    name: 'deletes a branch marked closed by PR metadata',
    setup: (scene) => {
      createTrackedStack(scene, ['a']);
      setPrState(scene, 'a', 'CLOSED');
    },
    assert: (scene) => {
      expectBranches(scene.repo, 'main');
    },
  },
  {
    name: 'keeps an open PR branch even if its contents were already squash-merged',
    setup: (scene) => {
      createTrackedStack(scene, ['a']);
      fakeGitSquashAndMerge(scene.repo, 'a', 'squash_a');
      setPrState(scene, 'a', 'OPEN');
    },
    assert: (scene) => {
      expectBranches(scene.repo, 'a, main');
      scene.repo.checkoutBranch('a');
      expectCommits(scene.repo, 'a, 1');
    },
  },
  {
    name: 'deletes a merged foundation branch and restacks its child',
    setup: (scene) => {
      createTrackedStack(scene, ['a', 'b']);
      fakeGitSquashAndMerge(scene.repo, 'a', 'squash_a');
    },
    run: (scene, ctx) => {
      ctx.output = stripAnsi(
        scene.repo.runCliCommandAndGetOutput([
          `repo`,
          `sync`,
          `-f`,
          `--no-pull`,
          `--restack`,
        ])
      );
    },
    assert: (scene) => {
      expectBranches(scene.repo, 'b, main');
      expectParentMap(scene.dir, { b: 'main' });
      scene.repo.checkoutBranch('b');
      expectCommits(scene.repo, 'b, squash_a, 1');
    },
  },
  {
    name: 'deletes an interior branch that was squash-merged into its parent',
    setup: (scene) => {
      createTrackedStack(scene, ['a', 'b', 'c']);
      fakeGitSquashAndMergeInto(scene.repo, 'b', 'a', 'squash_b');
    },
    run: (scene, ctx) => {
      ctx.output = stripAnsi(
        scene.repo.runCliCommandAndGetOutput([
          `repo`,
          `sync`,
          `-f`,
          `--no-pull`,
          `--restack`,
        ])
      );
    },
    assert: (scene) => {
      expectBranches(scene.repo, 'a, c, main');
      expectParentMap(scene.dir, { a: 'main', c: 'a' });
      scene.repo.checkoutBranch('c');
      expectCommits(scene.repo, 'c, squash_b, a, 1');
    },
  },
  {
    name: 'handles multiple merged branches across repeated sync runs',
    setup: (scene) => {
      createTrackedStack(scene, ['a', 'b', 'c']);
      fakeGitSquashAndMerge(scene.repo, 'a', 'squash_a');
      scene.repo.runCliCommand([
        `repo`,
        `sync`,
        `-f`,
        `--no-pull`,
        `--restack`,
      ]);
      fakeGitSquashAndMerge(scene.repo, 'b', 'squash_b');
    },
    assert: (scene) => {
      expectBranches(scene.repo, 'c, main');
      expectParentMap(scene.dir, { c: 'main' });
      const metadata = fs.readdirSync(
        `${scene.repo.dir}/.git/refs/branch-metadata`
      );
      expect(metadata.includes('a')).to.be.false;
      expect(metadata.includes('b')).to.be.false;
      expect(metadata.includes('c')).to.be.true;
    },
  },
  {
    name: 'skips the cleanup scan when every tracked branch is still open',
    setup: (scene) => {
      createTrackedStack(scene, ['a', 'b']);
      setPrState(scene, 'a', 'OPEN');
      setPrState(scene, 'b', 'OPEN');
    },
    run: (scene, ctx) => {
      ctx.output = stripAnsi(
        scene.repo.runCliCommandAndGetOutput([
          `repo`,
          `sync`,
          `-f`,
          `--no-pull`,
          `--restack`,
        ])
      );
    },
    assert: (scene, ctx) => {
      const expectedMessage =
        scene.toString() === 'BasicScene'
          ? 'All tracked branches with PRs are still open; skipping merged-branch cleanup scan.'
          : 'Checking if any branches have been merged/closed and can be deleted...';
      expect(ctx.output).to.include(expectedMessage);
      expectBranches(scene.repo, 'a, b, main');
      expectParentMap(scene.dir, { a: 'main', b: 'a' });
    },
  },
  {
    name: 'skips deleting a merged branch that is checked out in another worktree',
    setup: (scene) => {
      createTrackedStack(scene, ['a', 'b']);
      fakeGitSquashAndMerge(scene.repo, 'a', 'squash_a');

      const worktreeDir = path.join(scene.dir, 'worktree-a');
      scene.repo.runGitCommand([`worktree`, `add`, worktreeDir, `a`]);
    },
    run: (scene, ctx) => {
      ctx.output = stripAnsi(
        scene.repo.runCliCommandAndGetOutput([
          `repo`,
          `sync`,
          `-f`,
          `--no-pull`,
          `--restack`,
        ])
      );
    },
    assert: (scene, ctx) => {
      expect(ctx.output).to.include(
        'Skipped deleting a because it is checked out in another worktree.'
      );
      expectBranches(scene.repo, 'a, b, main');
      expectParentMap(scene.dir, { a: 'main', b: 'main' });
      scene.repo.checkoutBranch('b');
      expectCommits(scene.repo, 'b, squash_a, 1');
    },
  },
];

for (const scene of allScenes) {
  describe(`(${scene}): repo sync scenarios`, function () {
    configureTest(this, scene);

    beforeEach(() => {
      nock(DEFAULT_GRAPHITE_API_SERVER)
        .post(API_ROUTES.pullRequestInfo.url)
        .reply(200, {
          prs: [],
        });

      scene.repo.runCliCommand([`repo`, `owner`, `-s`, `integration_test`]);
      scene.repo.runCliCommand([`repo`, `name`, `-s`, `integration-test-repo`]);
    });

    afterEach(() => {
      nock.restore();
    });

    scenarios.forEach((scenario) => {
      it(scenario.name, () => {
        const ctx: TScenarioContext = {};
        scenario.setup(scene, ctx);
        (scenario.run ?? defaultRun)(scene, ctx);
        scenario.assert(scene, ctx);
      });
    });
  });
}
