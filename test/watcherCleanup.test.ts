import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { closeRepository, FakeRepository, openRepository } from './fakeVscode';

test('stops listening to a repository that closes and keeps the others', async () => {
  const closing = new FakeRepository('/a', {});
  const staying = new FakeRepository('/b', {});
  await activateWith();
  openRepository(closing);
  openRepository(staying);
  closeRepository(closing);
  assert.equal(closing.stateChanged.listenerCount, 0);
  assert.equal(staying.stateChanged.listenerCount, 1);
});
