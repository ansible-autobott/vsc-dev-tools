'use strict';

const vscode = require('vscode');
const { format, minify, JsonError } = require('./json');

const body = `
  <div id="buttons">
    <button data-action="format">Format</button>
    <button data-action="minify">Minify</button>
    <button data-action="copy" class="secondary">Copy</button>
    <button data-action="openInTab" class="secondary">Open in tab</button>
    <button data-action="clear" class="secondary">Clear</button>
    <div id="status" role="status"></div>
  </div>
  <textarea id="text" aria-label="JSON" placeholder="Paste JSON here" wrap="off" spellcheck="false"></textarea>`;

/**
 * Runs the action of a button.
 * @param {{action: string, text: string}} message
 * @returns {Promise<{text?: string, error?: string, offset?: number}>} what the page shows
 */
async function handle({ action, text }) {
  try {
    switch (action) {
      case 'format':
        return { text: format(text, vscode.workspace.getConfiguration('devTools.json').get('indent')) };
      case 'minify':
        return { text: minify(text) };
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
    if (!(error instanceof JsonError)) throw error;
    return { error: `Line ${error.line}, column ${error.column}: ${error.message}`, offset: error.offset };
  }
}

/** @type {import('./toolPanel').Tool} */
module.exports = { id: 'json', label: 'JSON', description: 'Format and minify JSON', body, handle };
