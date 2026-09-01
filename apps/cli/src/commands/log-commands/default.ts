import yargs from 'yargs';
import { logAction, logMachineReadable } from '../../actions/log';
import { graphite } from '../../lib/runner';

const args = {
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

export const command = '*';
export const description =
  'Log all branches tracked by Charcoal, showing dependencies and info for each.';
export const builder = args;
export const canonical = 'log';

type argsT = yargs.Arguments<yargs.InferredOptionTypes<typeof args>>;
export const handler = async (argv: argsT): Promise<void> =>
  graphite(argv, canonical, async (context) => {
    const branchName =
      argv.steps || argv.stack
        ? context.engine.currentBranchPrecondition
        : context.engine.trunk;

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

    return logAction(
      {
        style: 'FULL',
        reverse: argv.reverse,
        branchName,
        steps: argv.steps,
        showUntracked: argv['show-untracked'],
      },
      context
    );
  });
