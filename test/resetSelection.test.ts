import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { commands, FakeRepository, statusBarItem, user } from './fakeVscode';

const remotes = { origin: 'https://example.com/origin.git', fork: 'https://example.com/fork.git' };

test('removes every saved value and shows the first remote', async () => {
  const repository = new FakeRepository('/a', remotes);
  repository.git('config', '--add', 'remote.pushDefault', 'origin');
  repository.git('config', '--add', 'remote.pushDefault', 'fork');
  await activateWith(repository);
  user.pick = (items) => items.find((item) => item.label.includes('Reset'));
  await commands.executeCommand('gitRemote.selectRemote');
  assert.deepEqual(repository.configLines('remote.pushDefault'), []);
  assert.equal(statusBarItem.text, '$(globe) https://example.com/origin.git');
});

test('reports a failed reset and keeps the saved remote', async () => {
  const repository = new FakeRepository('/a', remotes, { 'remote.pushDefault': 'fork' });
  await activateWith(repository);
  repository.lockConfig();
  await commands.executeCommand('gitRemote.resetRemote');
  assert.match(user.messages[0], /^Failed to reset default push remote/);
  assert.deepEqual(repository.configLines('remote.pushDefault'), ['fork']);
  assert.equal(statusBarItem.text, '$(globe) https://example.com/fork.git');
});

test('does not report a failure when nothing is saved', async () => {
  await activateWith(new FakeRepository('/a', remotes));
  await commands.executeCommand('gitRemote.resetRemote');
  assert.equal(user.messages.length, 1);
  assert.doesNotMatch(user.messages[0], /Failed/);
});
