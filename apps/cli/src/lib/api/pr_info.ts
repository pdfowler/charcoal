import { API_ROUTES } from '@withgraphite/graphite-cli-routes';
import { execFileSync } from 'child_process';
import t from '@withgraphite/retype';

type TBranchNameWithPrNumber = {
  branchName: string;
  prNumber: number | undefined;
};

export type TPRInfoToUpsert = t.UnwrapSchemaMap<
  typeof API_ROUTES.pullRequestInfo.response
>['prs'];

type TGhPrResponse = {
  state: TPRInfoToUpsert[0]['state'];
  url: string;
  title: string;
  body: string;
  number: number;
  headRefName: string;
  baseRefName: string;
  reviewDecision?: TPRInfoToUpsert[0]['reviewDecision'];
  isDraft?: boolean;
};

type TGhPrFetcher = (
  identifier: string
) => TGhPrResponse | Promise<TGhPrResponse>;

const defaultGhPrFetcher: TGhPrFetcher = (identifier: string) =>
  JSON.parse(
    execFileSync('gh', [
      'pr',
      'view',
      identifier,
      '--json',
      'state,url,title,body,number,headRefName,baseRefName,reviewDecision,isDraft',
    ]).toString()
  );

let ghPrFetcher: TGhPrFetcher = defaultGhPrFetcher;

export function __setGhPrFetcherForTesting(fetcher?: TGhPrFetcher): void {
  ghPrFetcher = fetcher ?? defaultGhPrFetcher;
}

async function fetchPr(identifier: string): Promise<TGhPrResponse> {
  return ghPrFetcher(identifier);
}

function getPrInfoFromResponse(pr: TGhPrResponse): TPRInfoToUpsert[0] {
  return {
    ...pr,
    isDraft: pr.isDraft || false,
    prNumber: pr.number,
    reviewDecision: pr.reviewDecision || undefined,
  };
}

export async function getPrInfoForBranches(
  branchNamesWithExistingPrInfo: TBranchNameWithPrNumber[]
): Promise<TPRInfoToUpsert> {
  // We sync branches without existing PR info by name.  For branches
  // that are already associated with a PR, we sync by number and also
  // re-sync by branch name if the stored PR is no longer open (or the
  // head ref changed) so that new PRs for the same branch are detected.

  const branchesRequiringHeadLookup = new Set<string>();
  const existingPrInfo = new Map<number, string>();

  branchNamesWithExistingPrInfo.forEach((branch) => {
    if (branch?.prNumber === undefined) {
      branchesRequiringHeadLookup.add(branch.branchName);
    } else {
      existingPrInfo.set(branch.prNumber, branch.branchName);
    }
  });

  try {
    const response: TPRInfoToUpsert = [];

    for (const [prNumber, branchName] of existingPrInfo.entries()) {
      try {
        const prInfo = getPrInfoFromResponse(await fetchPr(`${prNumber}`));

        response.push(prInfo);

        if (prInfo.state !== 'OPEN' || prInfo.headRefName !== branchName) {
          branchesRequiringHeadLookup.add(branchName);
        }
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes('no pull requests found')
        ) {
          branchesRequiringHeadLookup.add(branchName);
          continue;
        }

        throw error;
      }
    }

    for (const branchName of branchesRequiringHeadLookup) {
      try {
        const prInfo = getPrInfoFromResponse(await fetchPr(branchName));

        response.push(prInfo);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes('no pull requests found')
        ) {
          continue;
        }

        throw error;
      }
    }

    return response.filter((pr) => {
      const branchNameIfAssociated = existingPrInfo.get(pr.prNumber);

      const shouldAssociatePrWithBranch =
        pr.state === 'OPEN' && branchesRequiringHeadLookup.has(pr.headRefName);

      const shouldUpdateExistingBranch =
        branchNameIfAssociated === pr.headRefName;

      return shouldAssociatePrWithBranch || shouldUpdateExistingBranch;
    });
  } catch {
    // Not really sure why this pattern was accepted but when this used the
    // Graphite API they'd just return an empty array if the request failed.
    return [];
  }
}
