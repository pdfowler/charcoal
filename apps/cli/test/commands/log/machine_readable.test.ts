import { expect } from 'chai';
import { TrailingProdScene } from '../../lib/scenes/trailing_prod_scene';
import { configureTest } from '../../lib/utils/configure_test';

type TStackBranch = {
  name: string;
  parent: string | null;
  current: boolean;
  needsRestack: boolean;
  tracked: boolean;
};

// Built via RegExp so control characters stay escape sequences in source.
const ANSI_ESCAPE_G = new RegExp('\\u001b\\[[0-9;]*m', 'g');
const ANSI_ESCAPE = new RegExp('\\u001b\\[[0-9;]*m');
const NON_ASCII = new RegExp('[^\\u0000-\\u007f]');
const TREE_GLYPHS = /[◯◉│▸┴┐┘┬─]/;

for (const scene of [new TrailingProdScene()]) {
  describe(`(${scene}): log machine-readable output`, function () {
    configureTest(this, scene);

    // main -> a -> b, with b checked out.
    function buildStack(): void {
      scene.repo.createChange('a', 'a');
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `a`]);
      scene.repo.createChange('b', 'b');
      scene.repo.runCliCommand([`branch`, `create`, `b`, `-m`, `b`]);
    }

    function lines(args: string[]): string[] {
      return scene.repo
        .runCliCommandAndGetOutput(args)
        .split('\n')
        .filter((line) => line.length);
    }

    it('--plain prints one bare branch name per line', () => {
      buildStack();

      expect(lines([`log`, `--stack`, `--plain`, `--quiet`])).to.deep.equal([
        'b',
        'a',
        'main',
      ]);
    });

    it('--plain output carries no glyphs, color, or status suffixes', () => {
      buildStack();
      scene.repo.checkoutBranch('main');
      scene.repo.createChangeAndCommit('2', '2');
      scene.repo.checkoutBranch('b');

      const output = scene.repo.runCliCommandAndGetOutput([
        `log`,
        `--stack`,
        `--plain`,
        `--quiet`,
      ]);

      // The decorated tree carries all of these; a machine-readable mode must not.
      expect(TREE_GLYPHS.test(output)).to.be.false;
      expect(ANSI_ESCAPE.test(output)).to.be.false;
      expect(output).to.not.contain('(needs restack)');
      expect(output).to.not.contain('(current)');

      // Pure ASCII, so byte-wise and character-wise parsing agree. This is the
      // property that a bracket expression like [glyph1 glyph2] silently breaks
      // outside a UTF-8 locale.
      expect(NON_ASCII.test(output)).to.be.false;
    });

    it('--json reports parent, current, and tracked for each branch', () => {
      buildStack();

      const branches: TStackBranch[] = JSON.parse(
        scene.repo.runCliCommandAndGetOutput([
          `log`,
          `--stack`,
          `--json`,
          `--quiet`,
        ])
      );

      expect(branches.map((b) => b.name)).to.deep.equal(['b', 'a', 'main']);

      const byName = Object.fromEntries(branches.map((b) => [b.name, b]));
      expect(byName['b'].parent).to.equal('a');
      expect(byName['a'].parent).to.equal('main');
      expect(byName['main'].parent).to.be.null;

      expect(byName['b'].current).to.be.true;
      expect(byName['a'].current).to.be.false;

      expect(branches.every((b) => b.tracked)).to.be.true;
    });

    it('--json reports needsRestack when a parent has moved', () => {
      buildStack();
      scene.repo.checkoutBranch('main');
      scene.repo.createChangeAndCommit('2', '2');
      scene.repo.checkoutBranch('b');

      const branches: TStackBranch[] = JSON.parse(
        scene.repo.runCliCommandAndGetOutput([
          `log`,
          `--stack`,
          `--json`,
          `--quiet`,
        ])
      );
      const byName = Object.fromEntries(branches.map((b) => [b.name, b]));

      expect(byName['a'].needsRestack).to.be.true;
      expect(byName['main'].needsRestack).to.be.false;
    });

    it('honors --stack and --steps scoping', () => {
      buildStack();

      expect(lines([`log`, `--stack`, `--plain`, `--quiet`])).to.deep.equal([
        'b',
        'a',
        'main',
      ]);
      // One level downstack from b, so trunk falls out of range.
      expect(
        lines([`log`, `--stack`, `--steps`, `1`, `--plain`, `--quiet`])
      ).to.deep.equal(['b', 'a']);
    });

    it('honors --reverse', () => {
      buildStack();

      expect(
        lines([`log`, `--stack`, `--reverse`, `--plain`, `--quiet`])
      ).to.deep.equal(['main', 'a', 'b']);
    });

    it('orders identically to the rendered tree', () => {
      buildStack();

      const rendered = lines([`log`, `short`, `--stack`, `--quiet`]).map(
        (line) =>
          line
            .replace(ANSI_ESCAPE_G, '')
            .replace(/^[\s│]*[◯◉][─┴┐┘┬]*[▸]?\s*/, '')
            .replace(/ \(needs restack\)$/, '')
            .trim()
      );

      expect(lines([`log`, `--stack`, `--plain`, `--quiet`])).to.deep.equal(
        rendered
      );
    });

    it('--show-untracked marks untracked branches', () => {
      buildStack();

      const branches: TStackBranch[] = JSON.parse(
        scene.repo.runCliCommandAndGetOutput([
          `log`,
          `--stack`,
          `--json`,
          `--show-untracked`,
          `--quiet`,
        ])
      );

      // x2 is deliberately left untracked by the scene.
      expect(branches.filter((b) => !b.tracked).map((b) => b.name)).to.contain(
        'x2'
      );
      expect(branches.filter((b) => b.tracked).map((b) => b.name)).to.contain(
        'b'
      );
    });

    it('rejects --json together with --plain', () => {
      buildStack();
      expect(() =>
        scene.repo.runCliCommand([`log`, `--stack`, `--json`, `--plain`])
      ).to.throw(Error);
    });

    it('log short supports the same flags', () => {
      buildStack();

      expect(
        lines([`log`, `short`, `--stack`, `--plain`, `--quiet`])
      ).to.deep.equal(['b', 'a', 'main']);
    });
  });
}
