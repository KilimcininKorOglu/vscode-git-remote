import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { FakeRepository, statusBarItem } from './fakeVscode';

test('names a push URL that differs, without its credentials', async () => {
  const repository = new FakeRepository('/a', {});
  repository.remotes = [
    {
      name: 'origin',
      fetchUrl: 'https://example.com/fetch.git',
      pushUrl: 'https://user:SECRET@example.com/push.git',
    },
  ];
  await activateWith(repository);
  assert.match(statusBarItem.tooltip, /^Push: https:\/\/example\.com\/push\.git$/m);
});

test('leaves out a push URL that is the same', async () => {
  await activateWith(new FakeRepository('/a', { origin: 'https://example.com/a.git' }));
  assert.doesNotMatch(statusBarItem.tooltip, /Push:/);
});
