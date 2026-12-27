# Git Remote URL

A Visual Studio Code extension that displays the current git remote URL in the status bar.

![Git Remote URL in status bar](screenshot/image.png)

## Features

- Displays the git remote URL in the status bar with a globe icon, without the user and password it can contain
- Follows the repository of the active file when several repositories are open
- Shows a warning indicator when a repository has no remote, and nothing when no repository is open
- Sets `remote.pushDefault` when a remote is selected, making it the default for `git push` in the terminal
- Copies the URL or opens the web page of the remote
- Automatically updates when git remotes change

## Usage

Once installed, the extension activates automatically and shows the remote URL in the status bar. Click it to open a menu with the remotes and the actions. The tooltip shows the whole URL, and the push URL when it differs.

### What the selection changes

The selection is saved as `remote.pushDefault` in the config file of the repository. It applies to `git push` in the terminal. The Push button of VS Code does not read this value: it pushes a branch that has an upstream to that upstream.

Without a saved selection, the extension shows the `remote.pushDefault` of your global git config, or else the first remote.

## Commands

| Command                                 | Description                                      |
|:----------------------------------------|:-------------------------------------------------|
| `Git Remote: Select Remote`             | Open the menu with the remotes and the actions   |
| `Git Remote: Copy URL`                  | Copy the shown URL without its user and password |
| `Git Remote: Open in Browser`           | Open the web page of the remote                  |
| `Git Remote: Reset Default Push Remote` | Remove the saved selection from the repository   |

## Settings

| Setting               | Values          | Description                                                         |
|:----------------------|:----------------|:--------------------------------------------------------------------|
| `gitRemote.urlFormat` | `full`, `short` | Show the whole URL (default) or only its path, such as `owner/repo` |

## Requirements

- Visual Studio Code 1.85.0 or later
- A workspace with a git repository

## Installation

Download the latest `.vsix` file from the [Releases](https://github.com/KilimcininKorOglu/vscode-git-remote/releases) page and install it:

```bash
code --install-extension vscode-git-remote-<version>.vsix
```

Or install from VS Code: `Extensions` > `...` > `Install from VSIX...`

## Development

```bash
npm install
npm run build
```

Press `F5` in VS Code to launch the Extension Development Host for testing.

## Release

A new release is automatically created via GitHub Actions when a version tag is pushed:

```bash
git tag v<version>
git push origin v<version>
```

## License

MIT
