import { expect } from 'chai';
import { BasicScene } from '../../lib/scenes/basic_scene';
import { configureTest } from '../../lib/utils/configure_test';

for (const scene of [new BasicScene()]) {
  describe(`(${scene}): user submit-tree`, function () {
    configureTest(this, scene);

    it('defaults to commenting out the only PR line', () => {
      expect(scene.repo.runCliCommandAndGetOutput([`user`, `submit-tree`])).to.equal(
        'single-PR dependency trees will comment out the only PR line'
      );
    });

    it('can disable commenting out the only PR line', () => {
      expect(() =>
        scene.repo.runCliCommand([
          `user`,
          `submit-tree`,
          `--no-comment-out-single-pr`,
        ])
      ).to.not.throw(Error);
      expect(scene.repo.runCliCommandAndGetOutput([`user`, `submit-tree`])).to.equal(
        'single-PR dependency trees will show the only PR line'
      );
    });

    it('can enable commenting out the only PR line', () => {
      expect(() =>
        scene.repo.runCliCommand([
          `user`,
          `submit-tree`,
          `--comment-out-single-pr`,
        ])
      ).to.not.throw(Error);
      expect(scene.repo.runCliCommandAndGetOutput([`user`, `submit-tree`])).to.equal(
        'single-PR dependency trees will comment out the only PR line'
      );
    });
  });
}
