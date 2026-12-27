import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { activateAgain } from './activateExtension';
import { FakeRepository, globalConfigFile, reset, statusBarItem } from './fakeVscode';

const remotes = { origin: 'https://example.com/origin.git', fork: 'https://example.com/fork.git' };

test('uses the global push default when the repository has none', async () => {
  reset([new FakeRepository('/a', remotes)]);
  writeFileSync(globalConfigFile, '[remote]\n\tpushDefault = fork\n');
  await activateAgain();
  assert.equal(statusBarItem.text, '$(globe) https://example.com/fork.git');
});

test('prefers the value of the repository over the global one', async () => {
  reset([new FakeRepository('/a', remotes, { 'remote.pushDefault': 'origin' })]);
  writeFileSync(globalConfigFile, '[remote]\n\tpushDefault = fork\n');
  await activateAgain();
  assert.equal(statusBarItem.text, '$(globe) https://example.com/origin.git');
});
