import { expect } from 'chai';
import {
  __setGhPrFetcherForTesting,
  getPrInfoForBranches,
} from '../../../src/lib/api/pr_info';

type TGhPrFetcher = NonNullable<
  Parameters<typeof __setGhPrFetcherForTesting>[0]
>;
type TGhPrResponse = Awaited<ReturnType<TGhPrFetcher>>;

const basePr: Omit<TGhPrResponse, 'state' | 'number' | 'headRefName'> = {
  url: 'https://example.com/pr/1',
  title: 'title',
  body: 'body',
  baseRefName: 'main',
  reviewDecision: undefined,
  isDraft: false,
};

describe('getPrInfoForBranches', () => {
  afterEach(() => {
    __setGhPrFetcherForTesting();
  });

  it('prefers open PRs when closed PR info exists for branch', async () => {
    const fetchStub: TGhPrFetcher = async (identifier: string) => {
      if (identifier === '4700') {
        return {
          ...basePr,
          state: 'CLOSED',
          headRefName: 'feat/test-branch',
          number: 4700,
        };
      }

      if (identifier === 'feat/test-branch') {
        return {
          ...basePr,
          state: 'OPEN',
          headRefName: 'feat/test-branch',
          number: 4800,
        };
      }

      throw new Error('unexpected identifier');
    };

    __setGhPrFetcherForTesting(fetchStub);

    const result = await getPrInfoForBranches([
      { branchName: 'feat/test-branch', prNumber: 4700 },
    ]);

    expect(result).to.have.lengthOf(2);

    const openPr = result.find((pr) => pr.prNumber === 4800);
    expect(openPr?.headRefName).to.equal('feat/test-branch');
    expect(openPr?.state).to.equal('OPEN');
  });
});
