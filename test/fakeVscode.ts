// Stands in for the 'vscode' module in the unit tests. `npm test` maps the import to this file.
// Repositories are real ones in a temporary directory, and the git API behaves like the one of
// VS Code 1.151: setConfig() appends a line, and a failed config command returns ''.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';

const workDir = realpathSync(mkdtempSync(join(tmpdir(), 'git-remote-test-')));
process.on('exit', () => rmSync(workDir, { recursive: true }));

export const globalConfigFile = join(workDir, 'global.gitconfig');
process.env.GIT_CONFIG_GLOBAL = globalConfigFile;
process.env.GIT_CONFIG_NOSYSTEM = '1';

type Listener<T> = (value: T) => unknown;

export class EventEmitter<T> {
  private readonly listeners = new Set<Listener<T>>();

  readonly event = (listener: Listener<T>): { dispose(): void } => {
    this.listeners.add(listener);
    return { dispose: () => this.listeners.delete(listener) };
  };

  get listenerCount(): number {
    return this.listeners.size;
  }

  fire(value: T): void {
    [...this.listeners].forEach((listener) => listener(value));
  }

  dispose(): void {
    this.listeners.clear();
  }
}

export class Uri {
  private constructor(
    readonly scheme: string,
    readonly fsPath: string,
    private readonly text: string
  ) {}

  static file(path: string): Uri {
    return new Uri('file', path, `file://${path}`);
  }

  static parse(text: string): Uri {
    const url = new URL(text);
    return new Uri(url.protocol.slice(0, -1), url.pathname, text);
  }

  toString(): string {
    return this.text;
  }
}

interface FakeRemote {
  name: string;
  fetchUrl?: string;
  pushUrl?: string;
}

export class FakeRepository {
  readonly stateChanged = new EventEmitter<void>();
  readonly root: string;
  remotes: FakeRemote[];
  /** VS Code 1.85 rejects when `git config` finds no value. Later versions return ''. */
  rejectsMissingConfig = false;

  constructor(name: string, remotes: Record<string, string>, config: Record<string, string> = {}) {
    this.root = mkdtempSync(join(workDir, `${name.replaceAll('/', '')}-`));
    this.remotes = Object.entries(remotes).map(([remote, url]) => ({
      name: remote,
      fetchUrl: url,
      pushUrl: url,
    }));
    this.git('init', '--quiet');
    Object.entries(config).forEach(([key, value]) => this.git('config', '--add', key, value));
  }

  git(...args: string[]): string {
    return execFileSync('git', args, { cwd: this.root, encoding: 'utf8', stdio: 'pipe' }).trim();
  }

  /** Every value of the key in the config file of the repository. */
  configLines(key: string): string[] {
    return this.tryGit('config', '--local', '--get-all', key).split('\n').filter(Boolean);
  }

  /** Makes every config write fail, as a second git process that holds the lock does. */
  lockConfig(): void {
    writeFileSync(join(this.root, '.git', 'config.lock'), '');
  }

  /** The git extension wraps a repository in a new object at every access. */
  wrap(): object {
    return {
      rootUri: Uri.file(this.root),
      state: { remotes: this.remotes, onDidChange: this.stateChanged.event },
      getConfigs: async () => this.listConfig(),
      getConfig: async (key: string) => this.readConfig('--local', key),
      getGlobalConfig: async (key: string) => this.readConfig('--global', key),
      setConfig: async (key: string, value: string) =>
        this.tryGit('config', '--add', '--local', key, value),
    };
  }

  private listConfig(): { key: string; value: string }[] {
    return this.git('config', '--local', '-l').split('\n').map((line) => {
      const separator = line.indexOf('=');
      return { key: line.slice(0, separator), value: line.slice(separator + 1) };
    });
  }

  private readConfig(scope: string, key: string): string {
    const args = ['config', scope, '--get', key];
    return this.rejectsMissingConfig ? this.git(...args) : this.tryGit(...args);
  }

  private tryGit(...args: string[]): string {
    try {
      return this.git(...args);
    } catch {
      return '';
    }
  }
}

const opened = new EventEmitter<object>();
const closed = new EventEmitter<object>();
const enablementChanged = new EventEmitter<boolean>();
const editorChanged = new EventEmitter<object | undefined>();
const settingsChanged = new EventEmitter<object>();
let repositories: FakeRepository[] = [];
let settings: Record<string, unknown> = {};
let gitReady = true;

type PickItem = Record<string, unknown> & { label: string };

export const statusBarItem = {
  text: '',
  tooltip: '',
  command: undefined as string | undefined,
  visible: false,
  show(): void {
    this.visible = true;
  },
  hide(): void {
    this.visible = false;
  },
  dispose(): void {},
};

/** What the extension showed to the user, and how the user answers the quick pick. */
export const user = {
  messages: [] as string[],
  clipboard: '',
  openedUrls: [] as string[],
  pick: (_items: PickItem[]): PickItem | undefined | Promise<PickItem | undefined> => undefined,
};

export function reset(initial: FakeRepository[]): void {
  [opened, closed, enablementChanged, editorChanged, settingsChanged].forEach((e) => e.dispose());
  repositories = initial;
  settings = {};
  gitReady = true;
  registeredCommands.clear();
  gitExports.enabled = true;
  window.activeTextEditor = undefined;
  Object.assign(statusBarItem, { text: '', tooltip: '', command: undefined, visible: false });
  Object.assign(user, { messages: [], clipboard: '', openedUrls: [], pick: () => undefined });
  writeFileSync(globalConfigFile, '');
}

export function openRepository(repository: FakeRepository): void {
  repositories.push(repository);
  opened.fire(repository.wrap());
}

export function closeRepository(repository: FakeRepository): void {
  repositories = repositories.filter((other) => other !== repository);
  closed.fire(repository.wrap());
}

export function disableGit(): void {
  gitReady = false;
  gitExports.enabled = false;
}

/** The git extension fires the event before its API is complete. */
export function enableGit(): void {
  gitExports.enabled = true;
  enablementChanged.fire(true);
  gitReady = true;
}

export function openEditor(uri: Uri | undefined): void {
  window.activeTextEditor = uri && { document: { uri } };
  editorChanged.fire(window.activeTextEditor);
}

export function changeSetting(key: string, value: unknown): void {
  settings[key] = value;
  settingsChanged.fire({ affectsConfiguration: (section: string) => key.startsWith(section) });
}

const gitApi = {
  git: { path: 'git' },
  get repositories(): object[] {
    return repositories.map((repository) => repository.wrap());
  },
  getRepository(uri: Uri): object | null {
    const isInside = (repository: FakeRepository): boolean =>
      uri.scheme === 'file' && uri.fsPath.startsWith(repository.root + sep);
    return repositories.find(isInside)?.wrap() ?? null;
  },
  onDidOpenRepository: opened.event,
  onDidCloseRepository: closed.event,
};

const gitExports = {
  enabled: true,
  onDidChangeEnablement: enablementChanged.event,
  getAPI(): object {
    if (!gitReady) {
      throw new Error('Git model not found');
    }
    return gitApi;
  },
};

export const extensions = {
  getExtension: () => ({ isActive: true, exports: gitExports }),
};

const showMessage = async (message: string): Promise<void> => {
  user.messages.push(message);
};

export const window = {
  activeTextEditor: undefined as { document: { uri: Uri } } | undefined,
  onDidChangeActiveTextEditor: editorChanged.event,
  createStatusBarItem: () => statusBarItem,
  showQuickPick: async (items: PickItem[]) => user.pick(items),
  showInformationMessage: showMessage,
  showWarningMessage: showMessage,
  showErrorMessage: showMessage,
};

const registeredCommands = new Map<string, () => unknown>();

export const commands = {
  registerCommand(id: string, handler: () => unknown): { dispose(): void } {
    registeredCommands.set(id, handler);
    return { dispose: () => registeredCommands.delete(id) };
  },
  async executeCommand(id: string): Promise<unknown> {
    const handler = registeredCommands.get(id);
    if (!handler) {
      throw new Error(`command '${id}' not found`);
    }
    return handler();
  },
};

export const workspace = {
  getConfiguration: (section: string) => ({
    get: (key: string, fallback: unknown) => settings[`${section}.${key}`] ?? fallback,
  }),
  onDidChangeConfiguration: settingsChanged.event,
};

export const env = {
  clipboard: {
    writeText: async (text: string): Promise<void> => {
      user.clipboard = text;
    },
  },
  openExternal: async (uri: Uri): Promise<boolean> => {
    user.openedUrls.push(uri.toString());
    return true;
  },
};

export const StatusBarAlignment = { Left: 1 };
export const QuickPickItemKind = { Separator: -1, Default: 0 };
