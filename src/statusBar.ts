import * as vscode from 'vscode';
import { findShownRemote, RemoteInfo } from './remoteManager';
import { toShortUrl } from './remoteUrl';

export class StatusBarManager implements vscode.Disposable {
  private readonly statusBarItem: vscode.StatusBarItem;

  constructor() {
    this.statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Left,
      100
    );
  }

  hide(): void {
    this.statusBarItem.hide();
  }

  update(remotes: RemoteInfo[], selectedRemoteName: string | undefined): void {
    this.statusBarItem.show();

    const remote = findShownRemote(remotes, selectedRemoteName);
    if (!remote) {
      this.statusBarItem.text = '$(warning) No Remote';
      this.statusBarItem.tooltip = 'No git remote configured';
      this.statusBarItem.command = undefined;
      return;
    }

    const format = vscode.workspace.getConfiguration('gitRemote').get<string>('urlFormat');
    const shownUrl = format === 'short' ? toShortUrl(remote.url) : remote.url;
    this.statusBarItem.text = `$(globe) ${shownUrl}`;
    this.statusBarItem.tooltip = `Remote: ${remote.name}\n${remote.url}`;
    if (remote.pushUrl !== remote.url) {
      this.statusBarItem.tooltip += `\nPush: ${remote.pushUrl}`;
    }

    this.statusBarItem.tooltip += '\n\nClick to select a remote or an action';
    this.statusBarItem.command = 'gitRemote.selectRemote';
  }

  dispose(): void {
    this.statusBarItem.dispose();
  }
}
