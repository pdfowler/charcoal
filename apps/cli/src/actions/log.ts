import chalk from 'chalk';
import stripAnsi from 'strip-ansi';
import { GRAPHITE_COLORS } from '../lib/colors';
import { TContext } from '../lib/context';
import { clearPromptResultLine, suggest } from '../lib/utils/prompts_helpers';
import { getBranchInfo } from './show_branch';

function getUntrackedBranchNames(context: TContext) {
  return context.engine.allBranchNames.filter(
    (branchName) =>
      !context.engine.isTrunk(branchName) &&
      !context.engine.isBranchTracked(branchName)
  );
}

export function logAction(
  opts: {
    style: 'SHORT' | 'FULL';
    reverse: boolean;
    steps: number | undefined;
    branchName: string;
    showUntracked?: boolean;
  },
  context: TContext
): void {
  const logOutput = getStackLines(
    {
      short: opts.style === 'SHORT',
      reverse: opts.reverse,
      branchName: opts.branchName,
      indentLevel: 0,
      steps: opts.steps,
    },
    context
  )
    .concat(
      opts.showUntracked
        ? [
            '',
            chalk.yellowBright(`Untracked branches:`),
            ...getUntrackedBranchNames(context),
          ]
        : []
    )
    .join('\n');

  context.splog.page(logOutput);
}

/**
 * A branch in the stack, as consumed by tooling rather than read by a human.
 * Field names are a stable contract: adding fields is fine, renaming is not.
 *
 * `tracked` is false only for the extra branches that --show-untracked appends;
 * every branch in the stack itself (trunk included) is reported as tracked.
 */
export type TStackBranch = {
  name: string;
  parent: string | null;
  current: boolean;
  needsRestack: boolean;
  tracked: boolean;
};

function describeBranch(
  branchName: string,
  tracked: boolean,
  context: TContext
): TStackBranch {
  return {
    name: branchName,
    parent: context.engine.getParent(branchName) ?? null,
    current: branchName === context.engine.currentBranch,
    // isBranchFixed is only meaningful for branches Charcoal tracks; it reports
    // false for untracked ones, which would read as "needs restack".
    needsRestack: tracked && !context.engine.isBranchFixed(branchName),
    tracked,
  };
}

/**
 * The same branches, in the same order and under the same --stack/--steps
 * scoping as the rendered tree, with no glyphs, color, or status suffixes.
 */
export function getStackBranches(
  opts: {
    reverse: boolean;
    steps: number | undefined;
    branchName: string;
    showUntracked?: boolean;
  },
  context: TContext
): TStackBranch[] {
  const nodes = getStackNodes(
    {
      short: true,
      reverse: opts.reverse,
      branchName: opts.branchName,
      indentLevel: 0,
      steps: opts.steps,
    },
    context
  );

  const seen = new Set<string>();
  const branches: TStackBranch[] = [];

  for (const node of nodes) {
    if (seen.has(node.branchName)) {
      continue;
    }
    seen.add(node.branchName);
    branches.push(describeBranch(node.branchName, true, context));
  }

  if (opts.showUntracked) {
    for (const branchName of getUntrackedBranchNames(context)) {
      if (seen.has(branchName)) {
        continue;
      }
      seen.add(branchName);
      branches.push(describeBranch(branchName, false, context));
    }
  }

  return branches;
}

export function logMachineReadable(
  opts: {
    format: 'json' | 'plain';
    reverse: boolean;
    steps: number | undefined;
    branchName: string;
    showUntracked?: boolean;
  },
  context: TContext
): void {
  const branches = getStackBranches(opts, context);

  if (opts.format === 'json') {
    context.splog.raw(JSON.stringify(branches, null, 2));
    return;
  }

  // Emit nothing rather than a blank line, so `| while read` sees no branches
  // instead of one empty branch name.
  if (branches.length) {
    context.splog.raw(branches.map((branch) => branch.name).join('\n'));
  }
}

export function logForConflictStatus(
  rebaseHead: string,
  context: TContext
): void {
  getStackLines(
    {
      short: true,
      reverse: false,
      branchName: rebaseHead,
      indentLevel: 0,
      steps: 1,
      noStyleBranchName: true,
    },
    context
  ).forEach((line) => context.splog.info(line));
}

export async function interactiveBranchSelection(
  opts: {
    message: string;
    omitCurrentBranch?: boolean;
    showUntracked?: boolean;
  },
  context: TContext
): Promise<string> {
  const choices = getStackLines(
    {
      short: true,
      reverse: false,
      branchName: context.engine.trunk,
      indentLevel: 0,
      omitCurrentBranch: opts.omitCurrentBranch,
      noStyleBranchName: true,
    },
    context
  )
    .map((stackLine) => ({
      title: stackLine,
      value: ((stackLine) =>
        stackLine.substring(stackLine.lastIndexOf('  ') + 2))(
        stripAnsi(stackLine)
      ),
    }))
    .concat(
      opts.showUntracked
        ? getUntrackedBranchNames(context).map((branchName) => ({
            title: branchName,
            value: branchName,
          }))
        : []
    );
  const indexOfCurrentIfPresent = choices.findIndex(
    (choice) =>
      choice.value ===
      (opts.omitCurrentBranch
        ? context.engine.getParentPrecondition(
            context.engine.currentBranchPrecondition
          )
        : context.engine.currentBranch)
  );

  const initial =
    indexOfCurrentIfPresent !== -1
      ? indexOfCurrentIfPresent
      : choices.length - 1;

  const chosenBranch = (
    await context.prompts({
      type: 'autocomplete',
      name: 'branch',
      message: opts.message,
      choices,
      initial,
      suggest,
    })
  ).branch;

  clearPromptResultLine();
  context.splog.debug(`Selected ${chosenBranch}`);
  return chosenBranch;
}

type TPrintStackArgs = {
  short: boolean;
  reverse: boolean;
  branchName: string;
  indentLevel: number;
  omitCurrentBranch?: boolean;
  noStyleBranchName?: boolean; // Currently only implemented for short = true
  steps?: number;
};

function getLogShortColor(toColor: string, index: number): string {
  return chalk.rgb(
    ...GRAPHITE_COLORS[Math.floor(index / 2) % GRAPHITE_COLORS.length]
  )(toColor);
}

/**
 * One branch in the stack, in output order, carrying the indentation the tree
 * renderer gives it. Scoping (which branches --stack and --steps select, and in
 * what order) lives here alone, so the human-readable tree and the
 * machine-readable output of getStackBranches() cannot drift apart.
 */
type TStackNode = {
  branchName: string;
  indentLevel: number;
  skipBranchingLine?: boolean;
};

function getStackNodes(args: TPrintStackArgs, context: TContext): TStackNode[] {
  const outputDeep = [
    getUpstackExclusiveNodes(args, context),
    [{ branchName: args.branchName, indentLevel: args.indentLevel }],
    getDownstackExclusiveNodes(args, context),
  ];

  return args.reverse ? outputDeep.reverse().flat() : outputDeep.flat();
}

function getStackLines(args: TPrintStackArgs, context: TContext): string[] {
  const nodes = getStackNodes(args, context);
  const overallIndent = nodes.reduce(
    (max, node) => Math.max(max, node.indentLevel),
    0
  );

  return nodes
    .flatMap((node) => getBranchLines({ ...args, ...node }, context))
    .map((line) => {
      if (!args.short) {
        return line;
      }
      // This lambda is for finalizing log short formatting
      const circleIndex = line.indexOf('◯');
      const arrowIndex = line.indexOf('▸');
      const branchNameAndDetails = line.slice(arrowIndex + 1);

      const replaceCircle =
        !args.noStyleBranchName &&
        context.engine.currentBranch &&
        branchNameAndDetails.split(' ')[0] === context.engine.currentBranch;

      return `${line
        .slice(0, arrowIndex)
        .split('')
        .map(getLogShortColor)
        .map((c) => (replaceCircle ? c.replace('◯', '◉') : c))
        .join('')}${' '.repeat(
        overallIndent * 2 + 3 - arrowIndex
      )}${getLogShortColor(line.slice(arrowIndex + 1), circleIndex)}`;
    });
}

function getDownstackExclusiveNodes(
  args: TPrintStackArgs,
  context: TContext
): TStackNode[] {
  if (context.engine.isTrunk(args.branchName)) {
    return [];
  }

  const outputDeep = [
    context.engine.trunk,
    ...context.engine.getRelativeStack(args.branchName, {
      recursiveParents: true,
    }),
  ]
    .slice(-(args.steps ?? 0))
    .map((branchName) => [
      // skip the branching line for downstack because we show 1 child per branch
      { branchName, indentLevel: args.indentLevel, skipBranchingLine: true },
    ]);

  // opposite of the rest of these because we got the list from trunk upward
  return args.reverse ? outputDeep.flat() : outputDeep.reverse().flat();
}

function getUpstackInclusiveNodes(
  args: TPrintStackArgs,
  context: TContext
): TStackNode[] {
  const outputDeep = [
    getUpstackExclusiveNodes(args, context),
    [{ branchName: args.branchName, indentLevel: args.indentLevel }],
  ];

  return args.reverse ? outputDeep.reverse().flat() : outputDeep.flat();
}

function getUpstackExclusiveNodes(
  args: TPrintStackArgs,
  context: TContext
): TStackNode[] {
  if (args.steps === 0) {
    return [];
  }
  const children = context.engine
    .getChildren(args.branchName)
    .filter(
      (child) =>
        !args.omitCurrentBranch ||
        child !== context.engine.currentBranchPrecondition
    );
  const numChildren = children.length;
  return children.flatMap((child, i) =>
    getUpstackInclusiveNodes(
      {
        ...args,
        steps: args.steps ? args.steps - 1 : undefined,
        branchName: child,
        indentLevel:
          args.indentLevel + (args.reverse ? numChildren - i - 1 : i),
      },
      context
    )
  );
}

function getBranchLines(
  args: TPrintStackArgs & {
    skipBranchingLine?: boolean;
  },
  context: TContext
): string[] {
  const children = context.engine.getChildren(args.branchName);
  const numChildren =
    children.length -
    (args.omitCurrentBranch &&
    children.includes(context.engine.currentBranchPrecondition)
      ? 1
      : 0);

  // `gt log short` case
  if (args.short) {
    return [
      `${'│ '.repeat(args.indentLevel)}${'◯'}${
        args.skipBranchingLine || numChildren <= 2
          ? ''
          : (args.reverse ? '─┬' : '─┴').repeat(numChildren - 2)
      }${
        args.skipBranchingLine || numChildren <= 1
          ? ''
          : args.reverse
          ? '─┐'
          : '─┘'
      }▸${args.branchName}${
        args.noStyleBranchName || context.engine.isBranchFixed(args.branchName)
          ? ''
          : ` ${chalk.reset(`(needs restack)`)}`
      }`,
    ];
  }

  // `gt log` case
  const outputDeep = [
    args.skipBranchingLine
      ? []
      : getBranchingLine({
          numChildren,
          reverse: args.reverse,
          indentLevel: args.indentLevel,
        }),
    getInfoLines(
      { ...args, noStem: args.reverse && numChildren === 0 },
      context
    ),
  ];

  return args.reverse ? outputDeep.reverse().flat() : outputDeep.flat();
}

function getBranchingLine(args: {
  numChildren: number;
  reverse: boolean;
  indentLevel: number;
}): string[] {
  // return type is array so that we don't add lines to the output in the empty case
  if (args.numChildren < 2) {
    return [];
  }
  const [middleBranch, lastBranch] = args.reverse
    ? ['──┬', '──┐']
    : ['──┴', '──┘'];

  return [
    getPrefix(args.indentLevel) +
      '├'.concat(
        middleBranch.repeat(args.numChildren > 2 ? args.numChildren - 2 : 0),
        lastBranch
      ),
  ];
}

function getInfoLines(
  args: Omit<TPrintStackArgs, 'short'> & { noStem?: boolean },
  context: TContext
): string[] {
  const isCurrent = args.branchName === context.engine.currentBranch;
  return getBranchInfo(
    {
      branchName: args.branchName,
      displayAsCurrent: isCurrent,
      showCommitNames: args.reverse ? 'REVERSE' : 'STANDARD',
    },
    context
  )
    .map(
      (line, index) =>
        `${getPrefix(args.indentLevel)}${
          index === 0
            ? isCurrent
              ? chalk.cyan('◉')
              : '◯'
            : args.noStem
            ? ' '
            : '│'
        } ${line}`
    )
    .concat([getPrefix(args.indentLevel) + (args.noStem ? ' ' : '│')]);
}

function getPrefix(indentLevel: number): string {
  return '│  '.repeat(indentLevel);
}
