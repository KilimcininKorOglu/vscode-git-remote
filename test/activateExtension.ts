import { setImmediate } from 'node:timers/promises';
import type { ExtensionContext } from 'vscode';
import { activate } from '../src/extension';
import { FakeRepository, reset } from './fakeVscode';

/** Activates the extension in a window that has these repositories open. */
export async function activateWith(...repositories: FakeRepository[]): Promise<void> {
  reset(repositories);
  await activate({ subscriptions: [] } as unknown as ExtensionContext);
}

/** Lets the asynchronous event handlers finish. */
export async function settle(): Promise<void> {
  await setImmediate();
}
