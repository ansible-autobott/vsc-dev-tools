'use strict';

const vscode = require('vscode');
const { JsonView } = require('./jsonView');

// Each tool is one view in the "Dev Tools" sidebar: declare it in package.json (contributes.views)
// and register it here.

/** @param {vscode.ExtensionContext} context */
function activate(context) {
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('devTools.json', new JsonView(context.extensionUri), {
      // Keeps the pasted text while the sidebar shows something else. It stays in memory:
      // the text can hold secrets, so it is not saved to disk.
      webviewOptions: { retainContextWhenHidden: true },
    }),
  );
}

module.exports = { activate };
