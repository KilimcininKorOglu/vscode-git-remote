import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { commands, FakeRepository, user } from './fakeVscode';

const opened = [
  ['https://user:SECRET@example.com/owner/a.git', 'https://example.com/owner/a'],
  ['http://example.com:8080/owner/a', 'http://example.com:8080/owner/a'],
  ['git@example.com:owner/a.git', 'https://example.com/owner/a'],
  ['example.com:owner/a.git', 'https://example.com/owner/a'],
  ['ssh://git@example.com:2222/owner/a.git', 'https://example.com/owner/a'],
  ['git://example.com/owner/a.git/', 'https://example.com/owner/a'],
];

for (const [url, page] of opened) {
  test(`opens the web page of ${url}`, async () => {
    await activateWith(new FakeRepository('/a', { origin: url }));
    await commands.executeCommand('gitRemote.openInBrowser');
    assert.deepEqual(user.openedUrls, [page]);
  });
}

const refused = ['/srv/git/a.git', '../a.git', 'C:\\git\\a.git', 'C:/git/a.git', 'file:///srv/a.git',
  'vscode://example/a', 'javascript:alert(1)', 'https://'];

for (const url of refused) {
  test(`opens nothing for ${url}`, async () => {
    await activateWith(new FakeRepository('/a', { origin: url }));
    await commands.executeCommand('gitRemote.openInBrowser');
    assert.deepEqual(user.openedUrls, []);
    assert.equal(user.messages.length, 1);
  });
}

test('offers the web page in the menu', async () => {
  await activateWith(new FakeRepository('/a', { origin: 'https://example.com/a.git' }));
  user.pick = (items) => items.find((item) => item.label.includes('Browser'));
  await commands.executeCommand('gitRemote.selectRemote');
  assert.deepEqual(user.openedUrls, ['https://example.com/a']);
});
