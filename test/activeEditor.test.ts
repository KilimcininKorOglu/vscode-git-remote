import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activateAgain, activateWith, eventually } from './activateExtension';
import {
  closeRepository,
  FakeRepository,
  openEditor,
  openRepository,
  reset,
  statusBarItem,
  Uri,
} from './fakeVscode';

const showsRemoteOf = (name: string) => (): void =>
  assert.equal(statusBarItem.text, `$(globe) https://example.com/${name}.git`);

function repositoryWithFork(name: string): FakeRepository {
  const remotes = { origin: 'https://example.com/unsaved.git', fork: `https://example.com/${name}.git` };
  return new FakeRepository(`/${name}`, remotes, { 'remote.pushDefault': 'fork' });
}

test('follows the repository of the active file', async () => {
  const [a, b] = [repositoryWithFork('a'), repositoryWithFork('b')];
  await activateWith(a, b);
  showsRemoteOf('a')();
  openEditor(Uri.file(`${b.root}/file.txt`));
  await eventually(showsRemoteOf('b'));
  openEditor(Uri.file(`${a.root}/file.txt`));
  await eventually(showsRemoteOf('a'));
});

test('uses the file that is active at startup', async () => {
  const [a, b] = [repositoryWithFork('a'), repositoryWithFork('b')];
  reset([a, b]);
  openEditor(Uri.file(`${b.root}/file.txt`));
  await activateAgain();
  showsRemoteOf('b')();
});

test('uses the active file when its repository opens later', async () => {
  const [a, b] = [repositoryWithFork('a'), repositoryWithFork('b')];
  await activateWith(a);
  openEditor(Uri.file(`${b.root}/file.txt`));
  openRepository(b);
  await eventually(showsRemoteOf('b'));
});

test('keeps the repository for an editor outside every repository', async () => {
  const [a, b] = [repositoryWithFork('a'), repositoryWithFork('b')];
  await activateWith(a, b);
  openEditor(Uri.file(`${b.root}/file.txt`));
  await eventually(showsRemoteOf('b'));
  openEditor(Uri.parse('untitled:Untitled-1'));
  openEditor(undefined);
  b.stateChanged.fire();
  showsRemoteOf('b')();
});

test('falls back to an open repository when the shown one closes', async () => {
  const [a, b] = [repositoryWithFork('a'), repositoryWithFork('b')];
  await activateWith(a, b);
  openEditor(Uri.file(`${b.root}/file.txt`));
  await eventually(showsRemoteOf('b'));
  closeRepository(b);
  await eventually(showsRemoteOf('a'));
});
