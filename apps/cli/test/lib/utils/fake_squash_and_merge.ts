import { execSync } from 'child_process';
import { GitRepo } from '../../../src/lib/utils/git_repo';

export function fakeGitSquashAndMerge(
  repo: GitRepo,
  branchName: string,
  squashedCommitMessage: string
): void {
  fakeGitSquashAndMergeInto(repo, branchName, 'main', squashedCommitMessage);
}

export function fakeGitSquashAndMergeInto(
  repo: GitRepo,
  branchName: string,
  targetBranchName: string,
  squashedCommitMessage: string
): void {
  // Fake github squash and merge
  execSync(`git -C "${repo.dir}" switch -q -c temp ${branchName}`);
  execSync(`git -C "${repo.dir}" rebase ${targetBranchName} -Xtheirs`);
  execSync(
    `git -C "${repo.dir}" reset --soft $(git -C "${repo.dir}" merge-base HEAD ${targetBranchName})`
  );
  repo.checkoutBranch(targetBranchName);
  execSync(`git -C "${repo.dir}" commit -m "${squashedCommitMessage}"`);
  execSync(`git -C "${repo.dir}" branch -D temp`);
}
