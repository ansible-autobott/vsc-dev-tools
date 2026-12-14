'use strict';

const { decode } = require('./jwt');
const { verify } = require('./jwtVerify');

const body = `
  <div id="buttons">
    <button data-copy="header">Copy header</button>
    <button data-copy="payload">Copy payload</button>
    <button id="clear" class="secondary">Clear</button>
    <button id="openDialog">Verify signature</button>
    <div id="status" role="status"></div>
  </div>
  <div class="split">
    <div>
      <label for="text">JWT</label>
      <textarea id="text" class="token" placeholder="Paste a JWT here" spellcheck="false"></textarea>
    </div>
    <div>
      <label for="header">Header</label>
      <textarea id="header" wrap="off" spellcheck="false" readonly></textarea>
      <label for="payload">Payload</label>
      <textarea id="payload" class="large" wrap="off" spellcheck="false" readonly></textarea>
      <div id="times"></div>
      <div id="signature"></div>
    </div>
  </div>
  <dialog id="dialog" aria-labelledby="dialogTitle">
    <h2 id="dialogTitle">Verify signature</h2>
    <label for="key">Secret or public key</label>
    <textarea id="key" class="token" placeholder="Secret, or public key as PEM, JWK or JWKS" spellcheck="false"></textarea>
    <label class="check"><input id="base64" type="checkbox"> The secret is in Base64</label>
    <div class="row">
      <button id="verify">Verify</button>
      <button id="closeDialog" class="secondary">Close</button>
      <div id="result" role="status"></div>
    </div>
  </dialog>`;

/**
 * Runs an action of the page.
 * @param {{action: string, text: string, key?: string, base64?: boolean, revision?: number}} message
 */
function handle({ action, text, key, base64, revision }) {
  switch (action) {
    case 'decode':
      return showToken(text);
    case 'verify':
      // The page ignores the result if the token or the key changed in the meantime (another revision).
      return { signature: checkSignature(text, key, base64), revision };
    default:
      return { error: `Unknown action: ${action}` };
  }
}

/** @returns {{header: string, payload: string, times: string, info?: string, error?: string}} what the page shows */
function showToken(text) {
  const empty = { header: '', payload: '', times: '' };
  if (!text.trim()) return empty;
  try {
    const { header, payload, times, expired, early } = decode(text);
    const shown = { header, payload, times: times.join('\n') };
    if (expired) return { ...shown, error: 'The token has expired' };
    if (early) return { ...shown, error: 'The token is not valid yet' };
    return { ...shown, info: 'Decoded' };
  } catch (error) {
    return { ...empty, error: error.message };
  }
}

/** @returns {{valid: boolean, text: string}} */
function checkSignature(token, key, base64) {
  if (!token.trim()) return { valid: false, text: 'Paste a token first' };
  try {
    const valid = verify(token, key, base64);
    return { valid, text: valid ? 'The signature is valid' : 'The signature does not match this key' };
  } catch (error) {
    return { valid: false, text: error.message };
  }
}

/** @type {import('./toolPanel').Tool} */
module.exports = { id: 'jwt', label: 'JWT', description: 'Decode and verify tokens', body, handle };
