'use strict';

// The page of the JSON tool. It only shows the text: src/jsonView.js runs the actions.
(() => {
  const vscode = acquireVsCodeApi();
  const box = document.getElementById('text');
  const status = document.getElementById('status');

  // Replacing the text this way keeps Ctrl+Z working, but it is slow for a large text.
  const MAX_UNDO_LENGTH = 200000;

  function setText(text) {
    if (text === box.value) return;
    box.focus();
    box.select();
    const command = text ? 'insertText' : 'delete';
    const keepsUndo = Math.max(text.length, box.value.length) <= MAX_UNDO_LENGTH;
    if (!keepsUndo || !document.execCommand(command, false, text)) box.value = text;
    box.setSelectionRange(0, 0);
    box.scrollTo(0, 0);
  }

  function setStatus(text, isError) {
    status.textContent = text;
    status.classList.toggle('error', isError);
  }

  function select(offset) {
    box.setSelectionRange(offset, offset + 1);
    box.blur(); // focusing it again scrolls to the selection
    box.focus();
  }

  document.getElementById('buttons').addEventListener('click', ({ target }) => {
    const { action } = target.dataset;
    if (!action) return;
    setStatus('', false);
    if (action === 'clear') setText('');
    else vscode.postMessage({ action, text: box.value });
  });

  box.addEventListener('input', () => setStatus('', false));

  window.addEventListener('message', ({ data }) => {
    if (data.text !== undefined) setText(data.text);
    setStatus(data.error || data.info || '', Boolean(data.error));
    if (data.offset !== undefined) select(data.offset);
  });
})();
