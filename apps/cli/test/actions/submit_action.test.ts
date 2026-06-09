import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';
import {
  createPrBodyFooter,
  footerEndMarker,
  footerStartMarker,
} from '../../src/actions/create_pr_body_footer';
import { inferPRBody } from '../../src/actions/submit/pr_body';
import { getPRTitle } from '../../src/actions/submit/pr_title';
import { updatePrBodyFooter } from '../../src/actions/submit/submit_action';
import { validateNoEmptyBranches } from '../../src/actions/submit/validate_branches';
import { BasicScene } from '../lib/scenes/basic_scene';
import { configureTest } from '../lib/utils/configure_test';

use(chaiAsPromised);

for (const scene of [new BasicScene()]) {
  describe(`(${scene}): correctly infers submit info from commits`, function () {
    configureTest(this, scene);

    it('can infer title/body from single commit', async () => {
      const title = 'Test Title';
      const body = ['Test body line 1.', 'Test body line 2.'].join('\n');
      const message = `${title}\n\n${body}`;

      scene.repo.createChange('a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, message]);

      expect(
        await getPRTitle(
          { branchName: 'a', editPRFieldsInline: false },
          scene.getContext()
        )
      ).to.equals(title);
      expect(
        inferPRBody(
          { branchName: 'a', template: 'template' },
          scene.getContext()
        ).inferredBody
      ).to.equals(`template`);

      scene
        .getContext()
        .userConfig.update((data) => (data.submitIncludeCommitMessages = true));

      expect(
        await getPRTitle(
          { branchName: 'a', editPRFieldsInline: false },
          scene.getContext()
        )
      ).to.equals(title);
      expect(
        inferPRBody(
          { branchName: 'a', template: 'template' },
          scene.getContext()
        ).inferredBody
      ).to.equals(`${body}\n\ntemplate`);
    });

    it('can infer just title with no body', async () => {
      const title = 'Test Title';
      const commitMessage = title;

      scene.repo.createChange('a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, commitMessage]);

      expect(
        await getPRTitle(
          { branchName: 'a', editPRFieldsInline: false },
          scene.getContext()
        )
      ).to.equals(title);
      expect(
        inferPRBody(
          { branchName: 'a', template: 'template' },
          scene.getContext()
        ).inferredBody
      ).to.equal('template');
    });

    it('can infer title/body from multiple commits', async () => {
      const title = 'Test Title';
      const secondSubj = 'Second commit subject';

      scene.repo.createChange('a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, title]);
      scene.repo.createChangeAndCommit(secondSubj);

      expect(
        await getPRTitle(
          { branchName: 'a', editPRFieldsInline: false },
          scene.getContext()
        )
      ).to.equals(title);
      expect(
        inferPRBody({ branchName: 'a' }, scene.getContext()).inferredBody
      ).to.equal(``);

      scene
        .getContext()
        .userConfig.update((data) => (data.submitIncludeCommitMessages = true));

      expect(
        await getPRTitle(
          { branchName: 'a', editPRFieldsInline: false },
          scene.getContext()
        )
      ).to.equals(title);
      expect(
        inferPRBody({ branchName: 'a' }, scene.getContext()).inferredBody
      ).to.equal(`${title}\n\n${secondSubj}`);
    });

    it('aborts if the branch is empty', async () => {
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `a`]);
      await expect(validateNoEmptyBranches(['a'], scene.getContext())).to.be
        .rejected;
    });

    it('does not abort if the branch is not empty', async () => {
      scene.repo.createChange('a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `a`]);
      await expect(validateNoEmptyBranches(['a'], scene.getContext())).to.be
        .fulfilled;
    });
  });

  describe(`(${scene}): createPrBodyFooter`, function () {
    configureTest(this, scene);

    it('comments out the only PR line for a single-branch stack by default', () => {
      scene.repo.createChange('a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `a`]);

      const context = scene.getContext();
      context.engine.upsertPrInfo('a', { number: 83 });

      const footer = createPrBodyFooter(context, 'a');

      expect(footer).to.include('<!-- * **PR #83** 👈 -->');
      expect(footer).to.not.include('\n* **PR #83** 👈');
    });

    it('renders the only PR line when the single-branch placeholder is disabled', () => {
      scene.repo.createChange('a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `a`]);

      const context = scene.getContext();
      context.userConfig.update(
        (data) => (data.submitCommentOutSinglePrDependencyTree = false)
      );
      context.engine.upsertPrInfo('a', { number: 83 });

      const footer = createPrBodyFooter(context, 'a');

      expect(footer).to.include('\n* **PR #83** 👈');
      expect(footer).to.not.include('<!-- * **PR #83** 👈 -->');
    });
  });
}

describe('updatePrBodyFooter', () => {
  const currentTree = `#### PR Dependency Tree


* **PR #83** 👈

This tree was auto-generated by [Charcoal](https://github.com/danerwilliams/charcoal)`;

  const changedTree = `#### PR Dependency Tree


* **PR #84** 👈

This tree was auto-generated by [Charcoal](https://github.com/danerwilliams/charcoal)`;

  const newFooter = markGeneratedTree(currentTree);
  const changedFooter = markGeneratedTree(changedTree);

  function markGeneratedTree(tree: string): string {
    return `${footerStartMarker}\n\n\n${tree}\n${footerEndMarker}`;
  }

  function countOccurrences(body: string, search: string): number {
    return body.split(search).length - 1;
  }

  function expectSingleMarkedTree(body: string): void {
    expect(countOccurrences(body, footerStartMarker)).to.equal(1);
    expect(countOccurrences(body, footerEndMarker)).to.equal(1);
    expect(countOccurrences(body, '#### PR Dependency Tree')).to.equal(1);
  }

  describe('when there is no existing body', () => {
    it('adds the footer', () => {
      const updatedPrBodyFooter = updatePrBodyFooter(undefined, newFooter);

      expect(newFooter).equal(updatedPrBodyFooter);
      expectSingleMarkedTree(updatedPrBodyFooter);
    });

    it('adds the footer to an empty body', () => {
      const updatedPrBodyFooter = updatePrBodyFooter('', newFooter);

      expect(newFooter).equal(updatedPrBodyFooter);
      expectSingleMarkedTree(updatedPrBodyFooter);
      expect(updatedPrBodyFooter).to.include('* **PR #83** 👈');
      expect(updatedPrBodyFooter).to.include(
        'This tree was auto-generated by [Charcoal]'
      );
    });
  });

  describe('when there is already a body', () => {
    it('replaces a marked footer', () => {
      const existingBody = `Fix issue where dependency tree prints multiple times

**Changes In This Pull Request:**

**Test Plan:**

![CleanShot 2024-02-08 at 21 18 49@2x](https://github.com/danerwilliams/charcoal/assets/22798229/3821e8dc-d6df-4e1d-bd4b-2ed5ccf7aec9)
${newFooter}
User-authored trailing notes`;

      const updatedPrBody = updatePrBodyFooter(existingBody, changedFooter);

      expect(updatedPrBody).equal(`Fix issue where dependency tree prints multiple times

**Changes In This Pull Request:**

**Test Plan:**

![CleanShot 2024-02-08 at 21 18 49@2x](https://github.com/danerwilliams/charcoal/assets/22798229/3821e8dc-d6df-4e1d-bd4b-2ed5ccf7aec9)
${changedFooter}
User-authored trailing notes`);
      expectSingleMarkedTree(updatedPrBody);
    });

    it('is idempotent when applied twice with the same footer', () => {
      const existingBody = `Summary${newFooter}`;
      const updatedPrBody = updatePrBodyFooter(existingBody, newFooter);
      const updatedAgain = updatePrBodyFooter(updatedPrBody, newFooter);

      expect(updatedAgain).equal(updatedPrBody);
      expectSingleMarkedTree(updatedAgain);
    });

    describe('and there is no existing footer', () => {
      it('adds the footer', () => {
        const existingBody = `Fix issue where dependency tree prints multiple times

**Changes In This Pull Request:**

**Test Plan:**

![CleanShot 2024-02-08 at 21 18 49@2x](https://github.com/danerwilliams/charcoal/assets/22798229/3821e8dc-d6df-4e1d-bd4b-2ed5ccf7aec9)`;

        const updatedPrBodyFooter = updatePrBodyFooter(existingBody, newFooter);

        expect(existingBody + newFooter).equal(updatedPrBodyFooter);
        expectSingleMarkedTree(updatedPrBodyFooter);
      });
    });

    it('does not alter unmarked legacy generated footers', () => {
      const existingBody = `Intro

${currentTree}

Middle content

${changedTree}

Outro`;

      const updatedPrBody = updatePrBodyFooter(existingBody, newFooter);

      expect(updatedPrBody).equal(existingBody + newFooter);
      expect(countOccurrences(updatedPrBody, '#### PR Dependency Tree')).to.equal(
        3
      );
      expect(countOccurrences(updatedPrBody, footerStartMarker)).to.equal(1);
      expect(countOccurrences(updatedPrBody, footerEndMarker)).to.equal(1);
    });

    it('does not remove an unmarked legacy footer when a marked footer already exists', () => {
      const existingBody = `Intro
${newFooter}
Between
${changedTree}
Outro`;

      const updatedPrBody = updatePrBodyFooter(existingBody, changedFooter);

      expect(updatedPrBody).equal(`Intro
${changedFooter}
Between
${changedTree}
Outro`);
      expect(countOccurrences(updatedPrBody, '#### PR Dependency Tree')).to.equal(
        2
      );
      expect(countOccurrences(updatedPrBody, footerStartMarker)).to.equal(1);
      expect(countOccurrences(updatedPrBody, footerEndMarker)).to.equal(1);
    });

    it('preserves trailing user content after an unmarked legacy footer', () => {
      const existingBody = `Intro

${currentTree}

User-authored trailing notes`;

      const updatedPrBody = updatePrBodyFooter(existingBody, changedFooter);

      expect(updatedPrBody).equal(existingBody + changedFooter);
      expect(countOccurrences(updatedPrBody, '#### PR Dependency Tree')).to.equal(
        2
      );
      expect(countOccurrences(updatedPrBody, footerStartMarker)).to.equal(1);
      expect(countOccurrences(updatedPrBody, footerEndMarker)).to.equal(1);
    });

    it('preserves user-authored content around a marked footer', () => {
      const existingBody = `Intro
${newFooter}
Outro`;

      const updatedPrBody = updatePrBodyFooter(existingBody, changedFooter);

      expect(updatedPrBody).equal(`Intro
${changedFooter}
Outro`);
      expectSingleMarkedTree(updatedPrBody);
    });

    it('preserves user-authored content between unmarked legacy generated footers', () => {
      const existingBody = `Intro
${currentTree}
Important user notes
${changedTree}
Outro`;

      const updatedPrBody = updatePrBodyFooter(existingBody, newFooter);

      expect(updatedPrBody).equal(existingBody + newFooter);
      expect(countOccurrences(updatedPrBody, '#### PR Dependency Tree')).to.equal(
        3
      );
      expect(countOccurrences(updatedPrBody, footerStartMarker)).to.equal(1);
      expect(countOccurrences(updatedPrBody, footerEndMarker)).to.equal(1);
    });

    it('preserves user-authored dependency tree headings', () => {
      const existingBody = `Intro

#### PR Dependency Tree

This section was written by a person.

Outro`;

      const updatedPrBody = updatePrBodyFooter(existingBody, newFooter);

      expect(updatedPrBody).equal(existingBody + newFooter);
      expect(countOccurrences(updatedPrBody, '#### PR Dependency Tree')).to.equal(
        2
      );
      expect(countOccurrences(updatedPrBody, footerStartMarker)).to.equal(1);
    });

    it('preserves user-authored prose that mentions generated footer text', () => {
      const existingBody = `Intro

#### PR Dependency Tree

This is not a generated dependency tree.

This tree was auto-generated by [Charcoal](https://github.com/danerwilliams/charcoal) is text being quoted in prose.

Outro`;

      const updatedPrBody = updatePrBodyFooter(existingBody, newFooter);

      expect(updatedPrBody).equal(existingBody + newFooter);
      expect(countOccurrences(updatedPrBody, '#### PR Dependency Tree')).to.equal(
        2
      );
      expect(countOccurrences(updatedPrBody, footerStartMarker)).to.equal(1);
      expect(countOccurrences(updatedPrBody, footerEndMarker)).to.equal(1);
    });

    it('removes malformed boundary markers before adding a footer', () => {
      const bodies = [
        `Intro${footerStartMarker}
Outro`,
        `Intro${footerEndMarker}
Outro`,
        `Intro${footerEndMarker}
Middle${footerStartMarker}
Outro`,
      ];

      for (const body of bodies) {
        const updatedPrBody = updatePrBodyFooter(body, newFooter);

        expectSingleMarkedTree(updatedPrBody);
        expect(countOccurrences(updatedPrBody, footerStartMarker)).to.equal(1);
        expect(countOccurrences(updatedPrBody, footerEndMarker)).to.equal(1);
      }
    });
  });
});
