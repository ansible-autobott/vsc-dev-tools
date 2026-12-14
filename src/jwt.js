'use strict';

const { format } = require('./json');

// Decodes JSON Web Tokens (RFC 7519). It does not verify the signature: src/jwtVerify.js does.

const TIMES = { iat: 'Issued', nbf: 'Valid from', exp: 'Expires' };

/**
 * @param {string} token with or without "Bearer" in front; line breaks and spaces are ignored
 * @returns {{parts: string[], header: {value: object, text: string}, payload: {value: object, text: string}}}
 *   the 3 parts as written, and the first two decoded
 */
function parse(token) {
  const parts = token.replace(/^\s*(authorization:\s*)?(bearer\s)?/i, '').replace(/\s+/g, '').split('.');
  if (parts.length === 5) throw new Error('The token is encrypted (JWE), so it cannot be decoded without its key');
  if (parts.length !== 3) throw new Error(`A JWT has 3 parts with dots between them, found ${parts.length}`);
  return { parts, header: decodePart(parts[0], 'header'), payload: decodePart(parts[1], 'payload') };
}

/**
 * @param {string} token
 * @param {number} now in milliseconds
 * @returns {{header: string, payload: string, times: string[], expired: boolean, early: boolean}}
 *   header and payload are formatted JSON with the values exactly as they are in the token
 */
function decode(token, now = Date.now()) {
  const { header, payload } = parse(token);
  const { exp, nbf } = payload.value;
  return {
    header: header.text,
    payload: payload.text,
    times: Object.keys(TIMES)
      .filter((claim) => Object.hasOwn(payload.value, claim))
      .map((claim) => `${TIMES[claim]}: ${describeTime(payload.value[claim], now)}`),
    expired: typeof exp === 'number' && exp * 1000 <= now,
    early: typeof nbf === 'number' && nbf * 1000 > now,
  };
}

function decodePart(part, name) {
  // Buffer skips invalid characters without an error, so check them first.
  if (!/^[\w-]+$/.test(part) || part.length % 4 === 1) throw new Error(`The ${name} is not valid Base64URL`);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(part, 'base64url'));
  } catch {
    throw new Error(`The ${name} is not valid UTF-8 text`);
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`The ${name} is not valid JSON`);
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`The ${name} is not a JSON object`);
  }
  return { value, text: format(text) };
}

/** @param {unknown} seconds since 1970, as the token has it */
function describeTime(seconds, now) {
  const date = new Date(typeof seconds === 'number' ? seconds * 1000 : NaN);
  if (Number.isNaN(date.getTime())) return `not a valid time: ${JSON.stringify(seconds)}`;
  const utc = date.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
  return `${utc} (${relative(date.getTime() - now)})`;
}

const UNITS = [['year', 31557600], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];

function relative(milliseconds) {
  const seconds = Math.trunc(milliseconds / 1000);
  const [unit, size] = UNITS.find(([, length]) => Math.abs(seconds) >= length) ?? UNITS.at(-1);
  return new Intl.RelativeTimeFormat('en').format(Math.trunc(seconds / size), unit);
}

module.exports = { parse, decode };
