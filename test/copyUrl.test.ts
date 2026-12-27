import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { commands, FakeRepository, statusBarItem, user } from './fakeVscode';

test('copies the shown URL without its credentials', async () => {
  const remotes = {
    origin: 'https://example.com/o.git',
    fork: 'https://user:SECRET@example.com/f.git',
  };
  await activateWith(new FakeRepository('/a', remotes, { 'remote.pushDefault': 'fork' }));
  await commands.executeCommand('gitRemote.copyUrl');
  assert.equal(user.clipboard, 'https://example.com/f.git');
});

test('offers the copy in the menu of a single remote', async () => {
  await activateWith(new FakeRepository('/a', { origin: 'https://example.com/o.git' }));
  assert.equal(statusBarItem.command, 'gitRemote.selectRemote');
  user.pick = (items) => items.find((item) => item.label.includes('Copy'));
  await commands.executeCommand('gitRemote.selectRemote');
  assert.equal(user.clipboard, 'https://example.com/o.git');
});

test('copies nothing without a remote', async () => {
  await activateWith(new FakeRepository('/a', {}));
  await commands.executeCommand('gitRemote.copyUrl');
  assert.equal(user.clipboard, '');
  assert.deepEqual(user.messages, ['No git remotes found.']);
});
