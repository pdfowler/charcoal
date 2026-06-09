import yargs from 'yargs';
import { graphiteWithoutRepo } from '../../lib/runner';

const args = {
  ['comment-out-single-pr']: {
    demandOption: false,
    type: 'boolean',
    describe:
      'Comment out the only PR line when rendering a single-PR dependency tree by default. Disable with --no-comment-out-single-pr.',
  },
} as const;

type argsT = yargs.Arguments<yargs.InferredOptionTypes<typeof args>>;

export const command = 'submit-tree';
export const description = 'Options for PR dependency tree rendering.';
export const canonical = 'user submit-tree';
export const builder = args;
export const handler = async (argv: argsT): Promise<void> => {
  return graphiteWithoutRepo(argv, canonical, async (context) => {
    if (argv['comment-out-single-pr'] === true) {
      context.userConfig.update(
        (data) => (data.submitCommentOutSinglePrDependencyTree = true)
      );
      context.splog.info(
        `single-PR dependency trees will comment out the only PR line`
      );
    } else if (argv['comment-out-single-pr'] === false) {
      context.userConfig.update(
        (data) => (data.submitCommentOutSinglePrDependencyTree = false)
      );
      context.splog.info(
        `single-PR dependency trees will show the only PR line`
      );
    } else {
      context.userConfig.data.submitCommentOutSinglePrDependencyTree ?? true
        ? context.splog.info(
            `single-PR dependency trees will comment out the only PR line`
          )
        : context.splog.info(
            `single-PR dependency trees will show the only PR line`
          );
    }
  });
};
