import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateWith } from './activateExtension';
import { commands, FakeRepository, statusBarItem, user } from './fakeVscode';

const cases = [
  ['user and password', 'https://user:SECRET@example.com/a.git', 'https://example.com/a.git'],
  ['token as user name', 'https://SECRET@example.com/a.git', 'https://example.com/a.git'],
  ['@ in the password', 'https://user:SEC@RET@example.com/a.git', 'https://example.com/a.git'],
  ['/ in the password', 'https://user:SEC/RET@example.com/a.git', 'https://example.com/a.git'],
  ['upper case scheme', 'HTTPS://user:SECRET@example.com/a.git', 'HTTPS://example.com/a.git'],
  ['ssh password', 'ssh://git:SECRET@example.com:22/a.git', 'ssh://git@example.com:22/a.git'],
  ['ssh user', 'ssh://git@example.com/a.git', 'ssh://git@example.com/a.git'],
  ['scp form', 'git@example.com:owner/a.git', 'git@example.com:owner/a.git'],
  ['@ in the path', 'https://example.com/@owner/a.git', 'https://example.com/@owner/a.git'],
  ['local path', '/srv/git/a@b.git', '/srv/git/a@b.git'],
];

for (const [name, url, shown] of cases) {
  test(`shows no credentials: ${name}`, async () => {
    await activateWith(new FakeRepository('/a', { origin: url, fork: url }));
    let listed = '';
    user.pick = (items) => {
      listed = JSON.stringify(items);
      return undefined;
    };
    await commands.executeCommand('gitRemote.selectRemote');
    assert.equal(statusBarItem.text, `$(globe) ${shown}`);
    assert.ok(statusBarItem.tooltip.includes(shown));
    assert.ok(listed.includes(shown));
    assert.doesNotMatch(statusBarItem.text + statusBarItem.tooltip + listed, /SEC|RET/);
  });
}
