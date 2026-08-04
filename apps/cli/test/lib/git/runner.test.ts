import { expect } from 'chai';
import type { SpawnSyncReturns } from 'child_process';

// Use require so the test can replace spawnSync on the mutable CommonJS export.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const childProcess = require('child_process') as typeof import('child_process');
const runnerModulePath = require.resolve('../../../src/lib/git/runner');

const INDEX_LOCK_STDERR = `fatal: Unable to create '/tmp/repo/.git/index.lock': File exists.

Another git process seems to be running in this repository.`;

describe('git runner index.lock retries', function () {
  const originalSpawnSync = childProcess.spawnSync;
  const originalAtomicsWait = Atomics.wait;

  const loadRunner = () => {
    delete require.cache[runnerModulePath];
    return require(runnerModulePath) as typeof import('../../../src/lib/git/runner');
  };

  afterEach(() => {
    childProcess.spawnSync = originalSpawnSync;
    Atomics.wait = originalAtomicsWait;
    delete require.cache[runnerModulePath];
  });

  it('retries transient index.lock contention', function () {
    let attempt = 0;
    childProcess.spawnSync = (() => {
      attempt += 1;
      if (attempt < 3) {
        return {
          error: undefined,
          signal: null,
          status: 128,
          stdout: '',
          stderr: INDEX_LOCK_STDERR,
        } as SpawnSyncReturns<string>;
      }

      return {
        error: undefined,
        signal: null,
        status: 0,
        stdout: 'ok\n',
        stderr: '',
      } as SpawnSyncReturns<string>;
    }) as unknown as typeof childProcess.spawnSync;
    Atomics.wait = (() => 'timed-out') as typeof Atomics.wait;
    const { runGitCommand } = loadRunner();

    expect(() =>
      runGitCommand({
        args: ['status'],
        onError: 'throw',
        resource: null,
      })
    ).to.not.throw();
    expect(attempt).to.equal(3);
  });

  it('preserves the original failure after retry exhaustion', function () {
    let attempt = 0;
    childProcess.spawnSync = (() => {
      attempt += 1;
      return {
        error: undefined,
        signal: null,
        status: 128,
        stdout: '',
        stderr: INDEX_LOCK_STDERR,
      } as SpawnSyncReturns<string>;
    }) as unknown as typeof childProcess.spawnSync;
    Atomics.wait = (() => 'timed-out') as typeof Atomics.wait;
    const { CommandFailedError, runGitCommand } = loadRunner();

    expect(() =>
      runGitCommand({
        args: ['status'],
        onError: 'throw',
        resource: null,
      })
    ).to.throw(CommandFailedError, 'index.lock');
    expect(attempt).to.equal(5);
  });
});
