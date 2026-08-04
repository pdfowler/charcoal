import { expect } from 'chai';
import { readMetadataRef } from '../../../src/lib/engine/metadata_ref';

export function expectParentMap(
  cwd: string,
  expectedParents: Record<string, string>
): void {
  Object.entries(expectedParents).forEach(([branchName, parentBranchName]) => {
    expect(
      readMetadataRef(branchName, cwd).parentBranchName,
      `${branchName} parent`
    ).to.equal(parentBranchName);
  });
}
