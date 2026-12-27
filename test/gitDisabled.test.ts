import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateAgain, eventually } from './activateExtension';
import { disableGit, enableGit, FakeRepository, reset, statusBarItem } from './fakeVscode';

test('activates while git is disabled and connects when it is enabled', async () => {
  reset([new FakeRepository('/a', { origin: 'https://example.com/origin.git' })]);
  disableGit();
  await activateAgain();
  enableGit();
  await eventually(() =>
    assert.equal(statusBarItem.text, '$(globe) https://example.com/origin.git')
  );
});
