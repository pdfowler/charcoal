import yargs from 'yargs';
import { logAction, logMachineReadable } from '../../actions/log';
import { logShortClassic } from '../../actions/log_short_classic';
import { graphite } from '../../lib/runner';

const args = {
  classic: {
    type: 'boolean',
    default: false,
    alias: 'c',
    describe:
      'Use the old logging style, which runs out of screen real estate quicker. Other options will not work in classic mode.',
  },
  reverse: {
    describe: `Print the log upside down. Handy when you have a lot of branches!`,
    type: 'boolean',
    alias: 'r',
    default: false,
  },
  stack: {
    describe: `Only show ancestors and descendants of the current branch.`,
    type: 'boolean',
    alias: 's',
    default: false,
  },
  steps: {
    describe: `Only show this many levels upstack and downstack. Implies --stack.`,
    type: 'number',
    alias: 'n',
    default: undefined,
  },
  json: {
    describe: `Print the stack as JSON: [{name, parent, current, needsRestack, tracked}]. No glyphs, color, or paging.`,
    type: 'boolean',
    conflicts: 'plain',
  },
  plain: {
    describe: `Print one bare branch name per line, with no glyphs, color, or status suffixes.`,
    type: 'boolean',
    conflicts: 'json',
  },
  'show-untracked': {
    describe: `Include untracked branched in interactive selection`,
    demandOption: false,
    type: 'boolean',
    positional: false,
    alias: 'u',
  },
} as const;

export const command = 'short';
export const description =
  'Log all stacks tracked by Charcoal, arranged to show dependencies.';
export const builder = args;
export const aliases = ['s'];
export const canonical = 'log short';

type argsT = yargs.Arguments<yargs.InferredOptionTypes<typeof args>>;
export const handler = async (argv: argsT): Promise<void> =>
  graphite(argv, canonical, async (context) => {
    const branchName =
      argv.steps || argv.stack
        ? context.engine.currentBranchPrecondition
        : context.engine.trunk;

    // Machine-readable output wins over --classic, which ignores other options.
    if (argv.json || argv.plain) {
      return logMachineReadable(
        {
          format: argv.json ? 'json' : 'plain',
          reverse: argv.reverse,
          branchName,
          steps: argv.steps,
          showUntracked: argv['show-untracked'],
        },
        context
      );
    }

    return argv.classic
      ? logShortClassic(context)
      : logAction(
          {
            style: 'SHORT',
            reverse: argv.reverse,
            branchName,
            steps: argv.steps,
            showUntracked: argv['show-untracked'],
          },
          context
        );
  });
