import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith, eventually } from './activateExtension';
import { closeRepository, FakeRepository, openRepository, statusBarItem } from './fakeVscode';

test('shows the item only while a repository is open', async () => {
  const repository = new FakeRepository('/a', { origin: 'https://example.com/origin.git' });
  await activateWith();
  assert.equal(statusBarItem.visible, false);
  openRepository(repository);
  await eventually(() => assert.equal(statusBarItem.visible, true));
  closeRepository(repository);
  await eventually(() => assert.equal(statusBarItem.visible, false));
});

test('warns about a repository that has no remote', async () => {
  await activateWith(new FakeRepository('/a', {}));
  assert.equal(statusBarItem.visible, true);
  assert.equal(statusBarItem.text, '$(warning) No Remote');
});
