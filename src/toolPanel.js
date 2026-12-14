'use strict';

const vscode = require('vscode');
const { page } = require('./page');

/**
 * The tab of a tool in the editor area. All tools share media/tool.css and media/tool.js;
 * the tool itself has the script media/<id>.js and the icon media/<id>.svg.
 *
 * @typedef {object} Tool
 * @property {string} id the command is devTools.<id>.open
 * @property {string} label
 * @property {string} description
 * @property {string} body HTML of the page, with a text box #text and a line #status
 * @property {(message: {action: string, text: string}) => object | Promise<object>} handle
 *   runs an action of the page and returns the answer for it
 */
class ToolPanel {
  /**
   * @param {vscode.Uri} extensionUri
   * @param {Tool} tool
   */
  constructor(extensionUri, tool) {
    this.mediaUri = vscode.Uri.joinPath(extensionUri, 'media');
    this.tool = tool;
  }

  /** Shows the tab. There is at most one per tool, so opening the tool again keeps its text. */
  open() {
    if (this.panel) {
      this.panel.reveal();
      return;
    }
    const { id, label, body } = this.tool;
    this.panel = vscode.window.createWebviewPanel(`devTools.${id}`, label, vscode.ViewColumn.Active, {
      enableScripts: true,
      localResourceRoots: [this.mediaUri],
      // Keeps the pasted text while another tab is in front. It stays in memory:
      // the text can hold secrets, so it is not saved to disk.
      retainContextWhenHidden: true,
    });
    this.panel.iconPath = vscode.Uri.joinPath(this.mediaUri, `${id}.svg`);
    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });
    const { webview } = this.panel;
    webview.html = page(webview, this.mediaUri, {
      title: label,
      style: 'tool.css',
      scripts: ['tool.js', `${id}.js`],
      body: () => body,
    });
    webview.onDidReceiveMessage(async (message) => {
      webview.postMessage(await this.handle(message));
    });
  }

  async handle(message) {
    try {
      if (message.action === 'copy') {
        await vscode.env.clipboard.writeText(message.text);
        return { info: 'Copied' };
      }
      return await this.tool.handle(message);
    } catch (error) {
      return { error: String(error) };
    }
  }
}

module.exports = { ToolPanel };
