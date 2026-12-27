import * as vscode from 'vscode';
import { findShownRemote, GitRepository, RemoteInfo, RemoteManager } from './remoteManager';
import { toWebUrl } from './remoteUrl';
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
    vscode.window.showInformationMessage(
      `'git push' in the terminal now uses '${remoteName}'. The Push button of VS Code still uses the upstream of the branch.`
    );
  } catch (error) {
    vscode.window.showErrorMessage(`Failed to set default push remote. ${error}`);
  }
  await restoreSelection();
}

async function resetSelection({ repo }: ShownRemote): Promise<void> {
  if (!(await remoteManager.getSavedPushDefault(repo))) {
    vscode.window.showInformationMessage('This repository has no default push remote to reset.');
    return;
  }

  try {
    await remoteManager.removePushDefault(repo);
    vscode.window.showInformationMessage('Default push remote reset.');
  } catch (error) {
    vscode.window.showErrorMessage(`Failed to reset default push remote. ${error}`);
  }
  await restoreSelection();
}

interface ShownRemote {
  readonly repo: GitRepository;
  readonly remotes: RemoteInfo[];
  readonly remote: RemoteInfo;
}

/** Runs the action on what the status bar shows, or warns when there is no remote. */
async function withShownRemote(action: (shown: ShownRemote) => Promise<void>): Promise<void> {
  const repo = remoteManager.getRepository();
  const remotes = repo ? remoteManager.getRemotes(repo) : [];
  const remote = findShownRemote(remotes, selectedRemoteName);

  if (repo && remote) {
    await action({ repo, remotes, remote });
  } else {
    vscode.window.showWarningMessage('No git remotes found.');
  }
}

async function copyUrl({ remote }: ShownRemote): Promise<void> {
  await vscode.env.clipboard.writeText(remote.url);
  vscode.window.showInformationMessage(`Copied ${remote.url}`);
}

async function openInBrowser({ remote }: ShownRemote): Promise<void> {
  const webUrl = toWebUrl(remote.url);
  if (webUrl) {
    await vscode.env.openExternal(vscode.Uri.parse(webUrl));
  } else {
    vscode.window.showWarningMessage(`This remote has no web page: ${remote.url}`);
  }
}

interface MenuItem extends vscode.QuickPickItem {
  readonly run?: () => Promise<void>;
}

async function showMenu(shown: ShownRemote): Promise<void> {
  const remoteItems: MenuItem[] = shown.remotes.map((remote) => ({
    label: remote === shown.remote ? `$(check) ${remote.name}` : remote.name,
    description: remote.url,
    run: () => saveSelection(shown.repo, remote.name),
  }));
  const actionItems: MenuItem[] = [
    { label: 'Actions', kind: vscode.QuickPickItemKind.Separator },
    { label: '$(copy) Copy URL', run: () => copyUrl(shown) },
    { label: '$(link-external) Open in Browser', run: () => openInBrowser(shown) },
    { label: '$(discard) Reset Default Push Remote', run: () => resetSelection(shown) },
  ];

  const selected = await vscode.window.showQuickPick([...remoteItems, ...actionItems], {
    placeHolder: 'Select the default push remote or an action',
  });
  await selected?.run?.();
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  remoteManager = new RemoteManager();
  statusBarManager = new StatusBarManager();

  context.subscriptions.push(remoteManager, statusBarManager);

  context.subscriptions.push(
    vscode.commands.registerCommand('gitRemote.selectRemote', () => withShownRemote(showMenu)),
    vscode.commands.registerCommand('gitRemote.copyUrl', () => withShownRemote(copyUrl)),
    vscode.commands.registerCommand('gitRemote.openInBrowser', () =>
      withShownRemote(openInBrowser)
    ),
    vscode.commands.registerCommand('gitRemote.resetRemote', () => withShownRemote(resetSelection))
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('gitRemote')) {
        refreshStatusBar();
      }
    }),
    remoteManager.onDidChangeRemotes(() => refreshStatusBar()),
    remoteManager.onDidChangeRepositories(() => restoreSelection())
  );

  await remoteManager.initialize();
  await restoreSelection();
}

export function deactivate(): void {
  // Disposables are handled by context.subscriptions
}
