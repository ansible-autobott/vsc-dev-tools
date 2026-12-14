'use strict';

// The page of the JWT tool. It only shows the text: src/jwtTool.js decodes and verifies the token.
(() => {
  const outputs = ['header', 'payload', 'times'].map((id) => document.getElementById(id));
  const key = document.getElementById('key');
  const base64 = document.getElementById('base64');
  const dialog = document.getElementById('dialog');
  const result = document.getElementById('result'); // in the dialog
  const signature = document.getElementById('signature'); // on the page, also visible without the dialog

  // Counts the changes of the token and the key: a result for an older revision is out of date.
  let revision = 0;

  function decode() {
    vscode.postMessage({ action: 'decode', text: box.value });
  }

  function setSignature(text, state) {
    signature.textContent = text;
    signature.className = state;
  }

  function resetSignature() {
    revision++;
    result.textContent = '';
    setSignature('The signature is not verified, so the content can be forged', 'note');
  }

  box.addEventListener('input', () => {
    resetSignature();
    decode();
  });
  key.addEventListener('input', resetSignature);
  base64.addEventListener('change', resetSignature);

  document.getElementById('openDialog').addEventListener('click', () => dialog.showModal());
  document.getElementById('closeDialog').addEventListener('click', () => dialog.close());

  document.getElementById('verify').addEventListener('click', () => {
    decode(); // the token can have expired since it was pasted
    vscode.postMessage({ action: 'verify', text: box.value, key: key.value, base64: base64.checked, revision });
  });

  document.getElementById('clear').addEventListener('click', () => {
    box.value = '';
    key.value = '';
    box.focus();
    resetSignature();
    decode();
  });

  document.getElementById('buttons').addEventListener('click', ({ target }) => {
    const { copy } = target.dataset;
    if (!copy) return;
    const text = document.getElementById(copy).value;
    if (text) vscode.postMessage({ action: 'copy', text });
  });

  window.addEventListener('message', ({ data }) => {
    if (data.signature) {
      const { valid, text } = data.signature;
      if (data.revision !== revision) return;
      setSignature(text, valid ? 'valid' : 'error');
      result.textContent = text;
      result.className = signature.className;
      return;
    }
    for (const output of outputs) {
      const text = data[output.id];
      if (text === undefined) continue; // the answer to a copy has only a status
      if (output.id === 'times') output.textContent = text;
      else if (output.value !== text) output.value = text; // keeps the scroll position
    }
    setStatus(data.error || data.info || '', Boolean(data.error));
    // After a copy, show the status of the token again: it can be a warning.
    if (data.header === undefined) setTimeout(decode, 1500);
  });

  resetSignature();
})();
