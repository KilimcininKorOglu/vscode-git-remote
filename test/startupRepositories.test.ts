import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith, eventually } from './activateExtension';
import { closeRepository, FakeRepository, statusBarItem } from './fakeVscode';

test('follows remote changes of a repository that was second at startup', async () => {
  const first = new FakeRepository('/a', { origin: 'https://example.com/a.git' });
  const second = new FakeRepository('/b', { origin: 'https://example.com/b.git' });
  await activateWith(first, second);
  closeRepository(first);
  await eventually(() => assert.equal(statusBarItem.text, '$(globe) https://example.com/b.git'));
  second.remotes = [{ name: 'origin', fetchUrl: 'https://example.com/moved.git' }];
  second.stateChanged.fire();
  assert.equal(statusBarItem.text, '$(globe) https://example.com/moved.git');
});
