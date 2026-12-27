// Stands in for the 'vscode' module in the unit tests. `npm test` maps the import to this file.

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

export class FakeRepository {
  readonly stateChanged = new EventEmitter<void>();
  remotes: { name: string; fetchUrl: string }[];

  constructor(
    readonly root: string,
    remotes: Record<string, string>,
    readonly config: Record<string, string> = {}
  ) {
    this.remotes = Object.entries(remotes).map(([name, fetchUrl]) => ({ name, fetchUrl }));
  }

  /** The git extension wraps a repository in a new object at every access. */
  wrap(): object {
    return {
      rootUri: { toString: () => `file://${this.root}` },
      state: { remotes: this.remotes, onDidChange: this.stateChanged.event },
      getConfig: async (key: string) => this.config[key] ?? '',
      setConfig: async (key: string, value: string) => (this.config[key] = value),
    };
  }
}

const opened = new EventEmitter<object>();
const closed = new EventEmitter<object>();
let repositories: FakeRepository[] = [];

export const statusBarItem = { text: '', show(): void {}, dispose(): void {} };

export function reset(initial: FakeRepository[]): void {
  opened.dispose();
  closed.dispose();
  repositories = initial;
  statusBarItem.text = '';
}

export function openRepository(repository: FakeRepository): void {
  repositories.push(repository);
  opened.fire(repository.wrap());
}

export function closeRepository(repository: FakeRepository): void {
  repositories = repositories.filter((other) => other !== repository);
  closed.fire(repository.wrap());
}

const gitApi = {
  get repositories(): object[] {
    return repositories.map((repository) => repository.wrap());
  },
  onDidOpenRepository: opened.event,
  onDidCloseRepository: closed.event,
};

export const extensions = {
  getExtension: () => ({ isActive: true, exports: { getAPI: () => gitApi } }),
};
export const window = { createStatusBarItem: () => statusBarItem };
export const commands = { registerCommand: () => ({ dispose(): void {} }) };
export const StatusBarAlignment = { Left: 1 };
