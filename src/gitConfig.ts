// Config writes run git directly, because the git extension API appends a line instead of
// replacing the value, cannot remove several lines of one key, and hides write errors.

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** Removes every value of the key from the config file of the repository. Fails without a value. */
export async function removeConfig(gitPath: string, root: string, key: string): Promise<void> {
  await execFileAsync(gitPath, ['config', '--local', '--unset-all', '--', key], { cwd: root });
}

/** Sets the key in the config file of the repository and removes its other values. */
export async function replaceConfig(
  gitPath: string,
  root: string,
  key: string,
  value: string
): Promise<void> {
  await execFileAsync(gitPath, ['config', '--local', '--replace-all', '--', key, value], {
    cwd: root,
  });
}
