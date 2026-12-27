import * as vscode from 'vscode';
import { findShownRemote, GitRepository, RemoteManager } from './remoteManager';
import { StatusBarManager } from './statusBar';

let remoteManager: RemoteManager;
let statusBarManager: StatusBarManager;
let selectedRemoteName: string | undefined;
let latestRestore = 0;

function refreshStatusBar(): void {
  const repo = remoteManager.getRepository();
  if (repo) {
    statusBarManager.update(remoteManager.getRemotes(repo), selectedRemoteName);
  } else {
    statusBarManager.hide();
  }
}

/** Loads the saved selection of the current repository and shows it. */
async function restoreSelection(): Promise<void> {
  const restore = ++latestRestore;
  const repo = remoteManager.getRepository();
  const savedName = repo && (await remoteManager.getPushDefault(repo));

  // A newer restore can belong to another repository, so its result wins.
  if (restore === latestRestore) {
    selectedRemoteName = savedName;
    refreshStatusBar();
  }
}

async function saveSelection(repo: GitRepository, remoteName: string): Promise<void> {
  try {
    await remoteManager.setPushDefault(repo, remoteName);
    vscode.window.showInformationMessage(`Default push remote set to '${remoteName}'.`);
  } catch (error) {
    vscode.window.showErrorMessage(`Failed to set default push remote. ${error}`);
  }
  await restoreSelection();
}

async function selectRemote(): Promise<void> {
  const repo = remoteManager.getRepository();
  const remotes = repo ? remoteManager.getRemotes(repo) : [];

  if (!repo || remotes.length === 0) {
    vscode.window.showWarningMessage('No git remotes found.');
    return;
  }

  const shownRemote = findShownRemote(remotes, selectedRemoteName);
  const items = remotes.map((remote) => ({
    label: remote === shownRemote ? `$(check) ${remote.name}` : remote.name,
    description: remote.url,
    remoteName: remote.name,
  }));

  const selected = await vscode.window.showQuickPick(items, {
    placeHolder: 'Select a remote to display in the status bar',
  });

  if (selected) {
    await saveSelection(repo, selected.remoteName);
  }
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  remoteManager = new RemoteManager();
  statusBarManager = new StatusBarManager();

  context.subscriptions.push(remoteManager, statusBarManager);

  context.subscriptions.push(
    vscode.commands.registerCommand('gitRemote.selectRemote', selectRemote)
  );

  context.subscriptions.push(
    remoteManager.onDidChangeRemotes(() => refreshStatusBar()),
    remoteManager.onDidChangeRepositories(() => restoreSelection())
  );

  await remoteManager.initialize();
  await restoreSelection();
}

export function deactivate(): void {
  // Disposables are handled by context.subscriptions
}
