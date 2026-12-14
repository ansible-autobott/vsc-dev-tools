'use strict';

const crypto = require('node:crypto');
const vscode = require('vscode');
const { format, minify, JsonError } = require('./json');

/** The JSON tool: a text box with buttons. The page is in media/json.js and media/json.css. */
class JsonView {
  /** @param {vscode.Uri} extensionUri */
  constructor(extensionUri) {
    this.mediaUri = vscode.Uri.joinPath(extensionUri, 'media');
  }

  /** @param {vscode.WebviewView} view */
  resolveWebviewView(view) {
    const { webview } = view;
    webview.options = { enableScripts: true, localResourceRoots: [this.mediaUri] };
    webview.html = this.html(webview);
    webview.onDidReceiveMessage(async (message) => {
      webview.postMessage(await this.handle(message));
    });
  }

  /**
   * Runs the action of a button.
   * @param {{action: string, text: string}} message
   * @returns {Promise<{text?: string, info?: string, error?: string, offset?: number}>} what the page shows
   */
  async handle({ action, text }) {
    try {
      switch (action) {
        case 'format':
          return { text: format(text, vscode.workspace.getConfiguration('devTools.json').get('indent')) };
        case 'minify':
          return { text: minify(text) };
        case 'copy':
          await vscode.env.clipboard.writeText(text);
          return { info: 'Copied' };
        case 'openInTab':
          await vscode.window.showTextDocument(
            await vscode.workspace.openTextDocument({ language: 'json', content: text }),
            { preview: false },
          );
          return {};
        default:
          return { error: `Unknown action: ${action}` };
      }
    } catch (error) {
      if (error instanceof JsonError) {
        return { error: `Line ${error.line}, column ${error.column}: ${error.message}`, offset: error.offset };
      }
      return { error: String(error) };
    }
  }

  /** @param {vscode.Webview} webview */
  html(webview) {
    const media = (file) => webview.asWebviewUri(vscode.Uri.joinPath(this.mediaUri, file));
    const nonce = crypto.randomBytes(16).toString('hex');
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
  <link rel="stylesheet" href="${media('json.css')}">
  <title>JSON</title>
</head>
<body>
  <textarea id="text" aria-label="JSON" placeholder="Paste JSON here" wrap="off" spellcheck="false"></textarea>
  <div id="status" role="status"></div>
  <div id="buttons">
    <button data-action="format">Format</button>
    <button data-action="minify">Minify</button>
    <button data-action="copy" class="secondary">Copy</button>
    <button data-action="openInTab" class="secondary">Open in tab</button>
    <button data-action="clear" class="secondary">Clear</button>
  </div>
  <script nonce="${nonce}" src="${media('json.js')}"></script>
</body>
</html>`;
  }
}

module.exports = { JsonView };
