# Dev Tools

Small developer tools for VSCodium and VS Code. Click the `{ }` button in the left bar to list the tools, then click a
tool to open it as a tab in the editor area. The command palette also has them, under `Dev Tools`.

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
- A tab from **Open in tab** is a normal unsaved tab, which the editor keeps on disk until you close it.

The setting `devTools.json.indent` sets the spaces per level (default 2).

## JWT

Paste a JSON Web Token on the left. The right side shows the header, the payload, and the issue, start and expiry times.
In a narrow tab, the two sides are below each other.

- `Bearer` in front of the token and line breaks inside it are fine.
- Encrypted tokens (JWE) cannot be decoded without their key.

**Verify signature** opens a dialog where you paste the key, and checks the token against it. Without this check, the
content can be forged.

| Algorithm of the token | Key |
|---|---|
| HS256, HS384, HS512 | the secret, as text or in Base64, or as JWK |
| RS, PS and ES with 256, 384 or 512, and EdDSA with Ed25519 | the public key as PEM, JWK or JWKS, or a PEM certificate |

RSA keys of the special type RSA-PSS cannot be read; normal RSA keys work for PS256, PS384 and PS512.

The check covers only the signature. The tool shows separately if the token has expired.

## Privacy

The text of a tool stays in memory only and is gone when you close its tab or the window. The only exception is
**Open in tab** in the JSON tool.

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
| `src/extension.js` | has the list of the tools and registers their commands |
| `src/sidebar.js` | shows the tools in the sidebar |
| `src/json.js` | formats and minifies JSON; does not depend on the editor |
| `src/toolPanel.js` | opens the tab of a tool and connects its page to the editor |
| `src/page.js` | builds the HTML of the sidebar and the tabs |
| `src/jsonTool.js`, `src/jwtTool.js` | the page and the actions of each tool |
| `src/jwt.js`, `src/jwtVerify.js` | decode JWTs and verify their signature; do not depend on the editor |
| `media/` | the styles and scripts of the pages, and the icons |

To add a tool, write `src/<id>Tool.js`, `media/<id>.js` and the icon `media/<id>.svg`, add it to the list in
`src/extension.js`, and declare its command `devTools.<id>.open` in `contributes.commands` in `package.json`.

## License

GPL-3.0, see [LICENSE](LICENSE).
