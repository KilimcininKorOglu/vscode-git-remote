import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { changeSetting, FakeRepository, statusBarItem } from './fakeVscode';

const cases = [
  ['https://example.com/owner/a.git', 'owner/a'],
  ['git@example.com:group/team/a.git', 'group/team/a'],
  ['/srv/git/a.git', '/srv/git/a.git'],
];

for (const [url, short] of cases) {
  test(`shows ${url} in the short format`, async () => {
    await activateWith(new FakeRepository('/a', { origin: url }));
    assert.equal(statusBarItem.text, `$(globe) ${url}`);
    changeSetting('gitRemote.urlFormat', 'short');
    assert.equal(statusBarItem.text, `$(globe) ${short}`);
    assert.ok(statusBarItem.tooltip.includes(url));
  });
}
