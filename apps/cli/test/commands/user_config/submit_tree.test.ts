import { expect } from 'chai';
import { BasicScene } from '../../lib/scenes/basic_scene';
import { configureTest } from '../../lib/utils/configure_test';

for (const scene of [new BasicScene()]) {
  describe(`(${scene}): user submit-tree`, function () {
    configureTest(this, scene);

    it('defaults to hiding single-PR dependency trees', () => {
      expect(
        scene.repo.runCliCommandAndGetOutput([`user`, `submit-tree`])
      ).to.equal('single-PR dependency trees will be hidden by default');
    });

    it('can disable hiding single-PR dependency trees', () => {
      expect(() =>
        scene.repo.runCliCommand([
          `user`,
          `submit-tree`,
          `--no-comment-out-single-pr`,
        ])
      ).to.not.throw(Error);
      expect(
        scene.repo.runCliCommandAndGetOutput([`user`, `submit-tree`])
      ).to.equal('single-PR dependency trees will be shown by default');
    });

    it('can enable hiding single-PR dependency trees', () => {
      expect(() =>
        scene.repo.runCliCommand([
          `user`,
          `submit-tree`,
          `--comment-out-single-pr`,
        ])
      ).to.not.throw(Error);
      expect(
        scene.repo.runCliCommandAndGetOutput([`user`, `submit-tree`])
      ).to.equal('single-PR dependency trees will be hidden by default');
    });
  });
}
