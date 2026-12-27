import { setTimeout } from 'node:timers/promises';
import type { ExtensionContext } from 'vscode';
import { activate } from '../src/extension';
import { FakeRepository, reset } from './fakeVscode';

/** Activates the extension in a window that has these repositories open. */
export async function activateWith(...repositories: FakeRepository[]): Promise<void> {
  reset(repositories);
  await activateAgain();
}

/** Activates without the reset, for a test that prepares the window itself. */
export async function activateAgain(): Promise<void> {
  await activate({ subscriptions: [] } as unknown as ExtensionContext);
}

/** Repeats the assertion until it holds, because event handlers wait for git processes. */
export async function eventually(assertion: () => void): Promise<void> {
  const deadline = Date.now() + 2000;
  for (;;) {
    try {
      return assertion();
    } catch (error) {
      if (Date.now() > deadline) {
        throw error;
      }
      await setTimeout(10);
    }
  }
}
