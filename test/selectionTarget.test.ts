import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { closeRepository, commands, FakeRepository, user } from './fakeVscode';

const remotes = { origin: 'https://example.com/origin.git', fork: 'https://example.com/fork.git' };

test('saves the choice in the repository that the list was opened for', async () => {
  const listed = new FakeRepository('/a', remotes);
  const other = new FakeRepository('/b', remotes);
  await activateWith(listed, other);
  user.pick = (items) => {
    closeRepository(listed);
    return items.find((item) => item.label.includes('fork'));
  };
  await commands.executeCommand('gitRemote.selectRemote');
  assert.deepEqual(other.configLines('remote.pushDefault'), []);
  assert.deepEqual(listed.configLines('remote.pushDefault'), ['fork']);
});
