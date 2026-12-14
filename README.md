# Dev Tools

Small developer tools in the sidebar of VSCodium and VS Code. Click the `{ }` button in the left bar to open them.

## JSON

Paste any JSON into the box, without opening a file.

| Button | What it does |
|---|---|
| **Format** | puts one key or value on each line |
| **Minify** | puts everything on one line |
| **Copy** | copies the text |
| **Open in tab** | opens the text in a new unsaved JSON tab |
| **Clear** | empties the box |

- Only the whitespace changes. Large numbers, escapes and duplicate keys stay exactly as they are.
- If the JSON is not valid, the tool shows the line and column, and selects the position.
- `Ctrl+Z` undoes a change, except for texts over 200,000 characters.
- The text stays in memory only and is gone when you close the window. A tab from **Open in tab** is a normal
  unsaved tab, which the editor keeps on disk until you close it.

The setting `devTools.json.indent` sets the spaces per level (default 2).

The extension does not use the network or read your files, so it also works in Restricted Mode.

## Development

Plain JavaScript without a build step. The tests need only Node.js; `make build` installs the packaging tool.

| Command | What it does |
|---|---|
| `make test` | run the tests |
| `make run` | try the extension from the sources in a separate window |
| `make build` | build the package into `dist/` |
| `make install` | build it and install it in your VSCodium (`CODE=code` for VS Code) |
| `make tag version="v1.2.3"` | release: the pushed tag makes GitHub publish the package |

| Path | What |
|---|---|
| `src/extension.js` | registers the tools |
| `src/json.js` | formats and minifies JSON; does not depend on the editor |
| `src/jsonView.js` | connects the JSON page to the editor |
| `media/` | the page of the JSON tool and the icon |

To add a tool, add a view to `contributes.views.devTools` in `package.json` and register it in `src/extension.js`.

## License

GPL-3.0, see [LICENSE](LICENSE).
