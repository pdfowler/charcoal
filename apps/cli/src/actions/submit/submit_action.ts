import chalk from 'chalk';
import { TContext } from '../../lib/context';
import { TScopeSpec } from '../../lib/engine/scope_spec';
import { ExitFailedError, KilledError } from '../../lib/errors';
import { CommandFailedError } from '../../lib/git/runner';
import { getPRInfoForBranches } from './prepare_branches';
import { validateBranchesToSubmit } from './validate_branches';
import { submitPullRequest } from './submit_prs';
import {
  createPrBodyFooter,
  footerEndMarker,
  footerStartMarker,
} from '../create_pr_body_footer';
import { syncPrInfo } from '../sync_pr_info';
import { execFileSync } from 'child_process';
import { TBranchPRInfo } from '../../lib/engine/metadata_ref';

// eslint-disable-next-line max-lines-per-function
export async function submitAction(
  args: {
    scope: TScopeSpec;
    editPRFieldsInline: boolean | undefined;
    draft: boolean;
    publish: boolean;
    dryRun: boolean;
    updateOnly: boolean;
    reviewers: string | undefined;
    confirm: boolean;
    forcePush: boolean;
    select: boolean;
    always: boolean;
    branch: string | undefined;
  },
  context: TContext
): Promise<void> {
  // Check CLI pre-condition to warn early
  if (args.draft && args.publish) {
    throw new ExitFailedError(
      `Can't use both --publish and --draft flags in one command`
    );
  }
  const populateRemoteShasPromise = context.engine.populateRemoteShas();
  if (args.dryRun) {
    context.splog.info(
      chalk.yellow(
        `Running submit in 'dry-run' mode. No branches will be pushed and no PRs will be opened or updated.`
      )
    );
    context.splog.newline();
    args.editPRFieldsInline = false;
  }

  if (!context.interactive) {
    args.editPRFieldsInline = false;
    args.reviewers = undefined;

    context.splog.info(
      `Running in non-interactive mode. Inline prompts to fill PR fields will be skipped${
        !(args.draft || args.publish)
          ? ' and new PRs will be created in draft mode'
          : ''
      }.`
    );
    context.splog.newline();
  }

  const allBranchNames = context.engine
    .getRelativeStack(context.engine.currentBranchPrecondition, args.scope)
    .filter((branchName) => !context.engine.isTrunk(branchName));

  const branchNames = args.select
    ? await selectBranches(context, allBranchNames)
    : allBranchNames;

  context.splog.info(
    chalk.blueBright(
      `🥞 Validating that this Charcoal stack is ready to submit...`
    )
  );
  context.splog.newline();
  await validateBranchesToSubmit(branchNames, context);

  context.splog.info(
    chalk.blueBright(
      '✏️  Preparing to submit PRs for the following branches...'
    )
  );
  await populateRemoteShasPromise;
  const submissionInfos = await getPRInfoForBranches(
    {
      branchNames: branchNames,
      editPRFieldsInline: args.editPRFieldsInline && context.interactive,
      draft: args.draft,
      publish: args.publish,
      updateOnly: args.updateOnly,
      reviewers: args.reviewers,
      dryRun: args.dryRun,
      select: args.select,
      always: args.always,
    },
    context
  );

  if (
    await shouldAbort(
      { ...args, hasAnyPrs: submissionInfos.length > 0 },
      context
    )
  ) {
    return;
  }

  context.splog.info(
    chalk.blueBright('📨 Pushing to remote and creating/updating PRs...')
  );

  for (const submissionInfo of submissionInfos) {
    try {
      context.engine.pushBranch(submissionInfo.head, args.forcePush);
    } catch (err) {
      if (
        err instanceof CommandFailedError &&
        err.message.includes('stale info')
      ) {
        throw new ExitFailedError(
          [
            `Force-with-lease push of ${chalk.yellow(
              submissionInfo.head
            )} failed due to external changes to the remote branch.`,
            'If you are collaborating on this stack, try `gt downstack get` to pull in changes.',
            'Alternatively, use the `--force` option of this command to bypass the stale info warning.',
          ].join('\n')
        );
      }
      throw err;
    }

    await submitPullRequest([submissionInfo], context);
  }

  context.splog.info(
    chalk.blueBright('\n🌳 Updating dependency trees in PR bodies...')
  );

  for (const branch of branchNames) {
    const cachedPrInfo = context.engine.getPrInfo(branch);
    const footer = createPrBodyFooter(context, branch);

    if (!cachedPrInfo) {
      throw new Error(`PR info is undefined for branch ${branch}`);
    }

    const cachedUpdatedBody = updatePrBodyFooter(cachedPrInfo.body, footer);
    if (cachedUpdatedBody === (cachedPrInfo.body ?? '')) {
      continue;
    }

    const prInfo = await getLivePrInfoForBodyFooter(branch, context);
    const updatedBody = updatePrBodyFooter(prInfo.body, footer);
    const prFooterChanged = updatedBody !== (prInfo.body ?? '');

    if (prFooterChanged) {
      execFileSync('gh', [
        'pr',
        'edit',
        `${prInfo.number}`,
        '--body',
        updatedBody,
      ]);

      context.splog.info(
        `${chalk.green(branch)}: ${prInfo.url} (${
          prFooterChanged ? chalk.yellow('Updated') : 'No-op'
        })`
      );
    }
  }

  if (!context.interactive) {
    return;
  }
}

/**
 * A submit can take long enough for someone to edit a PR description after
 * validation has refreshed the cache.  Refresh again immediately before
 * replacing the generated dependency-tree region, and refuse to write if the
 * PR cannot be read.  Writing a stale full body would otherwise discard
 * out-of-band edits.
 */
export async function getLivePrInfoForBodyFooter(
  branch: string,
  context: TContext
): Promise<TBranchPRInfo> {
  const refreshedPrs = await syncPrInfo([branch], context);
  const prInfo = context.engine.getPrInfo(branch);

  const refreshedPr = refreshedPrs.find(
    (pr) => pr.headRefName === branch && pr.prNumber === prInfo?.number
  );

  if (!prInfo || !refreshedPr) {
    throw new Error(
      `Could not refresh PR information for ${branch}; refusing to overwrite its description.`
    );
  }

  return prInfo;
}

export function updatePrBodyFooter(
  body: string | undefined,
  footer: string
): string {
  if (!body) {
    return footer;
  }

  const normalizedBody = removeMalformedBoundaryMarkers(body);
  const markedRegions = getMarkedFooterRegions(normalizedBody);

  if (!markedRegions.length) {
    return appendFooter(normalizedBody, footer);
  }

  return replaceGeneratedRegions(normalizedBody, markedRegions, footer);
}

type TRegion = {
  start: number;
  end: number;
};

function getMarkedFooterRegions(body: string): TRegion[] {
  const regions: TRegion[] = [];
  let searchIndex = 0;

  while (searchIndex < body.length) {
    const start = body.indexOf(footerStartMarker, searchIndex);
    if (start === -1) {
      break;
    }

    const endMarkerStart = body.indexOf(
      footerEndMarker,
      start + footerStartMarker.length
    );
    if (endMarkerStart === -1) {
      break;
    }

    const end = endMarkerStart + footerEndMarker.length;
    regions.push({ start, end });
    searchIndex = end;
  }

  return regions;
}

function removeMalformedBoundaryMarkers(body: string): string {
  const validRegions = getMarkedFooterRegions(body);
  let output = '';
  let cursor = 0;

  for (const region of validRegions) {
    output += removeBoundaryMarkers(body.slice(cursor, region.start));
    output += body.slice(region.start, region.end);
    cursor = region.end;
  }

  return output + removeBoundaryMarkers(body.slice(cursor));
}

function removeBoundaryMarkers(body: string): string {
  return body.split(footerStartMarker).join('').split(footerEndMarker).join('');
}

function replaceGeneratedRegions(
  body: string,
  generatedRegions: TRegion[],
  footer: string
): string {
  let output = '';
  let cursor = 0;

  generatedRegions.forEach((region, index) => {
    output += body.slice(cursor, region.start);
    if (index === 0) {
      output = appendFooter(output, footer);
    }
    cursor = region.end;
  });

  return output + body.slice(cursor);
}

function appendFooter(body: string, footer: string): string {
  if (!body) {
    return footer;
  }

  return body.replace(/\n*$/, '') + '\n\n' + footer;
}

async function selectBranches(
  context: TContext,
  branchNames: string[]
): Promise<string[]> {
  const result = [];
  for (const branchName of branchNames) {
    const selected = (
      await context.prompts({
        name: 'value',
        initial: true,
        type: 'confirm',
        message: `Would you like to submit ${chalk.cyan(branchName)}?`,
      })
    ).value;
    // Clear the prompt result
    process.stdout.moveCursor(0, -1);
    process.stdout.clearLine(1);
    if (selected) {
      result.push(branchName);
    }
  }
  return result;
}

async function shouldAbort(
  args: { dryRun: boolean; confirm: boolean; hasAnyPrs: boolean },
  context: TContext
): Promise<boolean> {
  if (args.dryRun) {
    context.splog.info(chalk.blueBright('✅ Dry run complete.'));
    return true;
  }

  if (!args.hasAnyPrs) {
    context.splog.info(chalk.blueBright('🆗 All PRs up to date.'));
    return true;
  }

  if (
    context.interactive &&
    args.confirm &&
    !(
      await context.prompts({
        type: 'confirm',
        name: 'value',
        message: 'Continue with this submit operation?',
        initial: true,
      })
    ).value
  ) {
    context.splog.info(chalk.blueBright('🛑 Aborted submit.'));
    throw new KilledError();
  }

  return false;
}
