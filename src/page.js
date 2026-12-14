'use strict';

const crypto = require('node:crypto');
const vscode = require('vscode');

/**
 * Builds a page that can load only files from media/.
 * @param {vscode.Webview} webview
 * @param {vscode.Uri} mediaUri
 * @param {{title: string, style: string, scripts: string[], body: (media: (file: string) => string) => string}} content
 *   file names in media/, and the HTML of the page; `media` gives the address of a file for it
 */
function page(webview, mediaUri, { title, style, scripts, body }) {
  const media = (file) => String(webview.asWebviewUri(vscode.Uri.joinPath(mediaUri, file)));
  const nonce = crypto.randomBytes(16).toString('hex');
  const source = webview.cspSource;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; img-src ${source}; style-src ${source}; script-src 'nonce-${nonce}';">
  <link rel="stylesheet" href="${media(style)}">
  <title>${title}</title>
</head>
<body>
${body(media)}
${scripts.map((file) => `  <script nonce="${nonce}" src="${media(file)}"></script>`).join('\n')}
</body>
</html>`;
}

module.exports = { page };
