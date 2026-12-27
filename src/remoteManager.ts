import * as vscode from 'vscode';
import { removeConfig, replaceConfig } from './gitConfig';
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
  getGlobalConfig(key: string): Promise<string>;
}

interface GitApi {
  readonly git: { readonly path: string };
  readonly repositories: GitRepository[];
  getRepository(uri: vscode.Uri): GitRepository | null;
  readonly onDidOpenRepository: vscode.Event<GitRepository>;
  readonly onDidCloseRepository: vscode.Event<GitRepository>;
}

interface GitExtension {
  readonly enabled: boolean;
  /** Fires once at most, when git becomes available. */
  readonly onDidChangeEnablement: vscode.Event<boolean>;
  getAPI(version: 1): GitApi;
}

export interface RemoteInfo {
  readonly name: string;
  /** The fetch URL. Both URLs are without credentials, so every consumer can show them. */
  readonly url: string;
  readonly pushUrl: string;
}

/** The remote that the status bar shows: the selected one, else the first. */
export function findShownRemote(
  remotes: RemoteInfo[],
  selectedRemoteName: string | undefined
): RemoteInfo | undefined {
  return remotes.find((remote) => remote.name === selectedRemoteName) ?? remotes[0];
}

export class RemoteManager implements vscode.Disposable {
  private gitApi: GitApi | undefined;
  private activeRoot: string | undefined;
  private disposables: vscode.Disposable[] = [];
  /** Keyed by root URI, because the git API returns a new repository object at every access. */
  private readonly repositoryWatchers = new Map<string, vscode.Disposable>();
  private readonly onDidChangeRemotesEmitter = new vscode.EventEmitter<void>();
  readonly onDidChangeRemotes = this.onDidChangeRemotesEmitter.event;
  private readonly onDidChangeRepositoriesEmitter = new vscode.EventEmitter<void>();
  /** Fires when getRepository() can return another repository than before. */
  readonly onDidChangeRepositories = this.onDidChangeRepositoriesEmitter.event;

  async initialize(): Promise<void> {
    const gitExtension = vscode.extensions.getExtension<GitExtension>('vscode.git');

    if (!gitExtension) {
      return;
    }

    if (!gitExtension.isActive) {
      await gitExtension.activate();
    }

    const git = gitExtension.exports;
    if (git.enabled) {
      this.connect(git.getAPI(1));
      return;
    }

    // getAPI() throws while git is disabled or not installed.
    this.disposables.push(
      git.onDidChangeEnablement(async () => {
        // The event fires before the API is complete, so wait for the code that fired it.
        await Promise.resolve();
        this.connect(git.getAPI(1));
        this.onDidChangeRepositoriesEmitter.fire();
      })
    );
  }

  private connect(gitApi: GitApi): void {
    this.gitApi = gitApi;

    gitApi.repositories.forEach((repo) => this.watchRepository(repo));
    this.followActiveEditor(gitApi);

    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor(() => {
        const shownRoot = this.getRepository()?.rootUri.toString();
        this.followActiveEditor(gitApi);
        if (this.getRepository()?.rootUri.toString() !== shownRoot) {
          this.onDidChangeRepositoriesEmitter.fire();
        }
      }),
      gitApi.onDidOpenRepository((repo) => {
        this.watchRepository(repo);
        this.followActiveEditor(gitApi);
        this.onDidChangeRepositoriesEmitter.fire();
      }),
      gitApi.onDidCloseRepository((repo) => {
        this.unwatchRepository(repo);
        this.onDidChangeRepositoriesEmitter.fire();
      })
    );
  }

  /** An editor outside every repository, such as a settings tab, keeps the last repository. */
  private followActiveEditor(gitApi: GitApi): void {
    const editor = vscode.window.activeTextEditor;
    const repo = editor && gitApi.getRepository(editor.document.uri);
    if (repo) {
      this.activeRoot = repo.rootUri.toString();
    }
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

  /** The repository that the status bar shows: the one of the last active file, else the first. */
  getRepository(): GitRepository | undefined {
    const repositories = this.gitApi?.repositories ?? [];
    return (
      repositories.find((repo) => repo.rootUri.toString() === this.activeRoot) ?? repositories[0]
    );
  }

  async setPushDefault(repo: GitRepository, remoteName: string): Promise<void> {
    await replaceConfig(this.gitPath(), repo.rootUri.fsPath, 'remote.pushDefault', remoteName);
  }

  async removePushDefault(repo: GitRepository): Promise<void> {
    await removeConfig(this.gitPath(), repo.rootUri.fsPath, 'remote.pushDefault');
  }

  private gitPath(): string {
    if (!this.gitApi) {
      throw new Error('Git is not available.');
    }
    return this.gitApi.git.path;
  }

  /** The push default in effect: the value of the repository, else the global one. */
  async getPushDefault(repo: GitRepository): Promise<string | undefined> {
    return (await this.getSavedPushDefault(repo)) ?? (await this.getGlobalPushDefault(repo));
  }

  private async getGlobalPushDefault(repo: GitRepository): Promise<string | undefined> {
    try {
      return (await repo.getGlobalConfig('remote.pushDefault')) || undefined;
    } catch {
      // VS Code 1.85 rejects when the key is missing. Later versions return ''.
      return undefined;
    }
  }

  /** The value in the config file of the repository. */
  async getSavedPushDefault(repo: GitRepository): Promise<string | undefined> {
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
        pushUrl: hideCredentials(remote.pushUrl || remote.fetchUrl || ''),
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
