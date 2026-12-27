import * as vscode from 'vscode';
import { replaceConfig } from './gitConfig';
import { hideCredentials } from './remoteUrl';

interface GitRemoteSource {
  readonly name: string;
  readonly fetchUrl?: string;
  readonly pushUrl?: string;
}

export interface GitRepository {
  readonly rootUri: vscode.Uri;
  readonly state: {
    readonly remotes: GitRemoteSource[];
    readonly onDidChange: vscode.Event<void>;
  };
  getConfigs(): Promise<{ key: string; value: string }[]>;
}

interface GitApi {
  readonly git: { readonly path: string };
  readonly repositories: GitRepository[];
  readonly onDidOpenRepository: vscode.Event<GitRepository>;
  readonly onDidCloseRepository: vscode.Event<GitRepository>;
}

export interface RemoteInfo {
  readonly name: string;
  /** Without credentials, so every consumer can show it. */
  readonly url: string;
}

export class RemoteManager implements vscode.Disposable {
  private gitApi: GitApi | undefined;
  private disposables: vscode.Disposable[] = [];
  /** Keyed by root URI, because the git API returns a new repository object at every access. */
  private readonly repositoryWatchers = new Map<string, vscode.Disposable>();
  private readonly onDidChangeRemotesEmitter = new vscode.EventEmitter<void>();
  readonly onDidChangeRemotes = this.onDidChangeRemotesEmitter.event;
  private readonly onDidChangeRepositoriesEmitter = new vscode.EventEmitter<void>();
  /** Fires after a repository opens or closes, because repositories[0] can then be another one. */
  readonly onDidChangeRepositories = this.onDidChangeRepositoriesEmitter.event;

  async initialize(): Promise<void> {
    const gitExtension = vscode.extensions.getExtension<{ getAPI(version: number): GitApi }>('vscode.git');

    if (!gitExtension) {
      return;
    }

    if (!gitExtension.isActive) {
      await gitExtension.activate();
    }

    this.gitApi = gitExtension.exports.getAPI(1);

    this.gitApi.repositories.forEach((repo) => this.watchRepository(repo));

    this.disposables.push(
      this.gitApi.onDidOpenRepository((repo) => {
        this.watchRepository(repo);
        this.onDidChangeRepositoriesEmitter.fire();
      }),
      this.gitApi.onDidCloseRepository((repo) => {
        this.unwatchRepository(repo);
        this.onDidChangeRepositoriesEmitter.fire();
      })
    );
  }

  private watchRepository(repo: GitRepository): void {
    this.repositoryWatchers.set(
      repo.rootUri.toString(),
      repo.state.onDidChange(() => {
        this.onDidChangeRemotesEmitter.fire();
      })
    );
  }

  private unwatchRepository(repo: GitRepository): void {
    const key = repo.rootUri.toString();
    this.repositoryWatchers.get(key)?.dispose();
    this.repositoryWatchers.delete(key);
  }

  /** The repository that the status bar shows. */
  getRepository(): GitRepository | undefined {
    return this.gitApi?.repositories[0];
  }

  async setPushDefault(repo: GitRepository, remoteName: string): Promise<void> {
    await replaceConfig(this.gitPath(), repo.rootUri.fsPath, 'remote.pushDefault', remoteName);
  }

  private gitPath(): string {
    if (!this.gitApi) {
      throw new Error('Git is not available.');
    }
    return this.gitApi.git.path;
  }

  async getPushDefault(repo: GitRepository): Promise<string | undefined> {
    // getConfig() of VS Code 1.85 rejects when the key is missing. The list has lower case keys,
    // and git uses the last value of a key.
    const configs = await repo.getConfigs();
    return configs.filter(({ key }) => key === 'remote.pushdefault').at(-1)?.value || undefined;
  }

  getRemotes(repo: GitRepository): RemoteInfo[] {
    return repo.state.remotes
      .filter((remote) => remote.fetchUrl || remote.pushUrl)
      .map((remote) => ({
        name: remote.name,
        url: hideCredentials(remote.fetchUrl || remote.pushUrl || ''),
      }));
  }

  dispose(): void {
    this.onDidChangeRemotesEmitter.dispose();
    this.onDidChangeRepositoriesEmitter.dispose();
    this.repositoryWatchers.forEach((watcher) => watcher.dispose());
    this.repositoryWatchers.clear();
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
