'use strict';

const vscode = require('vscode');
const { Sidebar } = require('./sidebar');
const { ToolPanel } = require('./toolPanel');

// To add a tool, add it here and declare its command devTools.<id>.open in package.json (contributes.commands).
const TOOLS = [require('./jsonTool'), require('./jwtTool')];

/**
 * Adds the "Dev Tools" sidebar: a list of the tools. A click opens the tool in the editor area.
 * @param {vscode.ExtensionContext} context
 */
function activate({ extensionUri, subscriptions }) {
  const panels = new Map(TOOLS.map((tool) => [tool.id, new ToolPanel(extensionUri, tool)]));
  for (const [id, panel] of panels) {
    subscriptions.push(vscode.commands.registerCommand(`devTools.${id}.open`, () => panel.open()));
  }
  const sidebar = new Sidebar(extensionUri, TOOLS, (id) => panels.get(id)?.open());
  subscriptions.push(vscode.window.registerWebviewViewProvider('devTools.tools', sidebar));
}

module.exports = { activate };
