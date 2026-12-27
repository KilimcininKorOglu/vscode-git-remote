import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { commands, FakeRepository, statusBarItem, user } from './fakeVscode';

const remotes = { origin: 'https://example.com/origin.git', fork: 'https://example.com/fork.git' };

async function select(name: string): Promise<void> {
  user.pick = (items) => items.find((item) => item.label.includes(name));
  await commands.executeCommand('gitRemote.selectRemote');
}

test('keeps one saved value after several choices', async () => {
  const repository = new FakeRepository('/a', remotes);
  await activateWith(repository);
  await select('fork');
  await select('origin');
  assert.deepEqual(repository.configLines('remote.pushDefault'), ['origin']);
  assert.equal(statusBarItem.text, '$(globe) https://example.com/origin.git');
});

test('replaces the values that an earlier version piled up', async () => {
  const repository = new FakeRepository('/a', remotes);
  repository.git('config', '--add', 'remote.pushDefault', 'origin');
  repository.git('config', '--add', 'remote.pushDefault', 'fork');
  await activateWith(repository);
  await select('origin');
  assert.deepEqual(repository.configLines('remote.pushDefault'), ['origin']);
});

test('reports a failed save and keeps showing the remote that is in effect', async () => {
  const repository = new FakeRepository('/a', remotes, { 'remote.pushDefault': 'origin' });
  await activateWith(repository);
  repository.lockConfig();
  await select('fork');
  assert.equal(user.messages.length, 1);
  assert.match(user.messages[0], /^Failed to set default push remote/);
  assert.equal(statusBarItem.text, '$(globe) https://example.com/origin.git');
  assert.deepEqual(repository.configLines('remote.pushDefault'), ['origin']);
});

test('passes a remote name that looks like an option as a value', async () => {
  const repository = new FakeRepository('/a', { ...remotes, '--unset-all': 'https://example.com/x' });
  await activateWith(repository);
  await select('--unset-all');
  assert.deepEqual(repository.configLines('remote.pushDefault'), ['--unset-all']);
});
