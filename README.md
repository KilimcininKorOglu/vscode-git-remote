# Git Remote URL

Git Remote URL is a Visual Studio Code extension that shows the remote URL of the current git repository in the status bar. From the same place you can select the default push remote, copy the URL and open the repository in the browser.

![The remote URL in the status bar of Visual Studio Code](screenshot/image.png)

## Features

- **Remote URL in the status bar**: The URL updates when the remotes of the repository change.
- **Several repositories**: The status bar follows the repository of the active file.
- **Default push remote**: Select the remote that `git push` in the terminal uses.
- **Quick actions**: Copy the URL or open the web page of the repository.
- **Hidden credentials**: A password or token in a remote URL is never shown or copied.

## Installation

1. Download the latest `.vsix` file from the [Releases](https://github.com/KilimcininKorOglu/vscode-git-remote/releases) page.
2. In VS Code, open the Extensions view, select `...` and then `Install from VSIX...`.

As an alternative, install the file from the command line:

```bash
code --install-extension vscode-git-remote-<version>.vsix
```

### Requirements

- Visual Studio Code 1.85.0 or later
- Git, with the built-in Git extension of VS Code enabled

## Usage

The extension starts with VS Code and needs no configuration. The status bar shows one of these states:

| State                        | Status bar                                       |
|:-----------------------------|:-------------------------------------------------|
| The repository has a remote  | The URL of the selected remote, or the first one |
| The repository has no remote | A `No Remote` warning                            |
| No git repository is open    | Nothing                                          |

Point to the URL to see the name of the remote and the full URL. When the remote has a separate push URL, the tooltip shows it too.

Click the URL to open the menu. The menu lists the remotes, with a check mark at the one in the status bar, and the actions of the extension.

### Default push remote

When you select a remote in the menu, the extension saves it as [`remote.pushDefault`](https://git-scm.com/docs/git-config#Documentation/git-config.txt-remotepushDefault) in the config file of the repository.

| Push method                | Effect of the selection                                              |
|:---------------------------|:---------------------------------------------------------------------|
| `git push` in the terminal | Uses the selected remote, unless the branch has its own `pushRemote` |
| Push button of VS Code     | None for a branch with an upstream: VS Code pushes to the upstream   |

If the repository has no saved selection, the extension shows the `remote.pushDefault` of your global git config. If that is not set either, it shows the first remote.

To remove the selection, use `Git Remote: Reset Default Push Remote`.

### Open in browser

The extension derives the web page from the remote URL. For example, `git@github.com:owner/repo.git` opens `https://github.com/owner/repo`. This works for HTTPS, HTTP, SSH and `git://` remotes whose web page has the same host name and path. A remote on a local path has no web page.

## Commands

All commands are in the Command Palette.

| Command                                 | Description                                           |
|:----------------------------------------|:------------------------------------------------------|
| `Git Remote: Select Remote`             | Open the menu with the remotes and the actions        |
| `Git Remote: Copy URL`                  | Copy the URL of the shown remote, without credentials |
| `Git Remote: Open in Browser`           | Open the web page of the shown remote                 |
| `Git Remote: Reset Default Push Remote` | Remove the saved selection from the repository        |

## Settings

| Setting               | Default | Description                                                                                                 |
|:----------------------|:--------|:------------------------------------------------------------------------------------------------------------|
| `gitRemote.urlFormat` | `full`  | `full` shows the whole URL. `short` shows only the path on the server, such as `owner/repo`, to save space. |

## Development

Development needs git and Node.js 24 or later. Node.js 22 works from version 22.13.

```bash
git clone https://github.com/KilimcininKorOglu/vscode-git-remote.git
cd vscode-git-remote
npm install
```

| Command           | Description                                            |
|:------------------|:-------------------------------------------------------|
| `npm run build`   | Bundle the extension into `dist/extension.js`          |
| `npm run watch`   | Bundle again after each change                         |
| `npm run lint`    | Check the types and the complexity of the code         |
| `npm test`        | Run the unit tests                                     |
| `npm run package` | Create the `.vsix` file. Run `npm run build` before it |

Press `F5` in VS Code to build the extension and start it in a new window.

### Release

A pushed version tag starts the release workflow. It checks, tests and packages the extension, and adds the `.vsix` file to a new GitHub release. The version in `package.json` must match the tag.

```bash
git tag v<version>
git push origin v<version>
```

See the [changelog](CHANGELOG.md) for the changes in each version.

## License

This project is available under the [MIT License](LICENSE).
