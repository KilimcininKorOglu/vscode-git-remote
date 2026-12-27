import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateAgain } from './activateExtension';
import { FakeRepository, reset, statusBarItem } from './fakeVscode';

test('activates in VS Code 1.85 when no remote is saved', async () => {
  const repository = new FakeRepository('/a', { origin: 'https://example.com/origin.git' });
  repository.rejectsMissingConfig = true;
  reset([repository]);
  await activateAgain();
  assert.equal(statusBarItem.text, '$(globe) https://example.com/origin.git');
});
