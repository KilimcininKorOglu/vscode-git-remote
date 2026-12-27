import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { commands, FakeRepository, user } from './fakeVscode';

test('marks the remote that is shown', async () => {
  const remotes = { origin: 'https://example.com/o.git', fork: 'https://example.com/f.git' };
  await activateWith(new FakeRepository('/a', remotes, { 'remote.pushDefault': 'fork' }));
  let marked: string[] = [];
  user.pick = (items) => {
    marked = items.map((item) => item.label).filter((label) => label.startsWith('$(check)'));
    return undefined;
  };
  await commands.executeCommand('gitRemote.selectRemote');
  assert.deepEqual(marked, ['$(check) fork']);
});
