import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith, settle } from './activateExtension';
import { closeRepository, FakeRepository, openRepository, statusBarItem } from './fakeVscode';

const remotes = { origin: 'https://example.com/origin.git', fork: 'https://example.com/fork.git' };

test('shows the saved remote of a repository that opens after activation', async () => {
  await activateWith();
  openRepository(new FakeRepository('/a', remotes, { 'remote.pushDefault': 'fork' }));
  await settle();
  assert.equal(statusBarItem.text, '$(globe) https://example.com/fork.git');
});

test('shows the saved remote of the next repository when the first one closes', async () => {
  const first = new FakeRepository('/a', remotes, { 'remote.pushDefault': 'origin' });
  await activateWith(first, new FakeRepository('/b', remotes, { 'remote.pushDefault': 'fork' }));
  closeRepository(first);
  await settle();
  assert.equal(statusBarItem.text, '$(globe) https://example.com/fork.git');
});

test('shows the first remote when the saved name matches no remote', async () => {
  await activateWith();
  openRepository(new FakeRepository('/a', remotes, { 'remote.pushDefault': 'deleted' }));
  await settle();
  assert.equal(statusBarItem.text, '$(globe) https://example.com/origin.git');
});
