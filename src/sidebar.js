'use strict';

const vscode = require('vscode');
const { page } = require('./page');

/** The list of the tools. It looks like the Extensions list, which the native tree view cannot do. */
class Sidebar {
  /**
   * @param {vscode.Uri} extensionUri
   * @param {import('./toolPanel').Tool[]} tools
   * @param {(id: string) => void} open
   */
  constructor(extensionUri, tools, open) {
    this.mediaUri = vscode.Uri.joinPath(extensionUri, 'media');
    this.tools = tools;
    this.open = open;
  }

  /** @param {vscode.WebviewView} view */
  resolveWebviewView({ webview }) {
    webview.options = { enableScripts: true, localResourceRoots: [this.mediaUri] };
    webview.onDidReceiveMessage(({ open }) => this.open(open));
    webview.html = page(webview, this.mediaUri, {
      title: 'Tools',
      style: 'sidebar.css',
      scripts: ['sidebar.js'],
      body: (media) => this.tools.map(({ id, label, description }) => `
  <button data-tool="${id}">
    <img src="${media(`${id}.svg`)}" alt="">
    <span class="name">${label}</span>
    <span class="description">${description}</span>
  </button>`).join(''),
    });
  }
}

module.exports = { Sidebar };
