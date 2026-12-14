'use strict';

const crypto = require('node:crypto');
const { parse } = require('./jwt');

// Verifies the signature of JSON Web Tokens (RFC 7515, RFC 7518, RFC 8037).

const PSS = {
  padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
  saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST,
};
const EC = { dsaEncoding: 'ieee-p1363' };

// What each algorithm needs. HMAC has no key types: it needs a secret.
const ALGORITHMS = {
  HS256: { hash: 'sha256' },
  HS384: { hash: 'sha384' },
  HS512: { hash: 'sha512' },
  RS256: { hash: 'sha256', types: ['rsa'] },
  RS384: { hash: 'sha384', types: ['rsa'] },
  RS512: { hash: 'sha512', types: ['rsa'] },
  PS256: { hash: 'sha256', types: ['rsa', 'rsa-pss'], options: PSS },
  PS384: { hash: 'sha384', types: ['rsa', 'rsa-pss'], options: PSS },
  PS512: { hash: 'sha512', types: ['rsa', 'rsa-pss'], options: PSS },
  ES256: { hash: 'sha256', types: ['ec'], curve: 'prime256v1', options: EC },
  ES384: { hash: 'sha384', types: ['ec'], curve: 'secp384r1', options: EC },
  ES512: { hash: 'sha512', types: ['ec'], curve: 'secp521r1', options: EC },
  EdDSA: { hash: null, types: ['ed25519'] },
};

/**
 * @param {string} token
 * @param {string} key a secret, or a public key as PEM, JWK or JWKS
 * @param {boolean} base64 the secret is written in Base64 or Base64URL
 * @returns {boolean} whether the signature matches; it throws when it cannot check that
 */
function verify(token, key, base64 = false) {
  const { parts, header: { value: header } } = parse(token);
  const { alg } = header;
  if (alg === 'none') throw new Error('The token has no signature (alg is none)');
  if (typeof alg !== 'string' || !Object.hasOwn(ALGORITHMS, alg)) throw new Error(`The algorithm ${JSON.stringify(alg)} is not supported`);
  if (header.crit !== undefined) throw new Error('The token needs extensions (crit) that are not supported');
  if (!/^[\w-]+$/.test(parts[2]) || parts[2].length % 4 === 1) throw new Error('The signature is not valid Base64URL');
  if (!key.trim()) throw new Error('Paste the secret or the public key first');

  const algorithm = ALGORITHMS[alg];
  const signed = Buffer.from(`${parts[0]}.${parts[1]}`);
  const signature = Buffer.from(parts[2], 'base64url');
  const jwk = findJwk(key, header);
  if (!algorithm.types) {
    const secret = readSecret(key, jwk, base64, alg);
    return crypto.createHmac(algorithm.hash, secret).update(signed).digest().equals(signature);
  }
  const publicKey = readPublicKey(key, jwk, algorithm, alg);
  return crypto.verify(algorithm.hash, signed, { key: publicKey, ...algorithm.options }, signature);
}

/** @returns {object | undefined} the JWK, if the key is one or is a set (JWKS) that has one for the token */
function findJwk(key, { kid }) {
  let json;
  try {
    json = JSON.parse(key);
  } catch {
    return undefined;
  }
  if (Array.isArray(json?.keys)) {
    const { keys } = json;
    const found = kid === undefined ? keys.length === 1 && keys[0] : keys.find((jwk) => jwk?.kid === kid);
    if (found) return found;
    throw new Error(kid === undefined
      ? 'The token does not say which key of the set it uses (no kid)'
      : `The key set has no key with the kid ${JSON.stringify(kid)}`);
  }
  return typeof json?.kty === 'string' ? json : undefined;
}

function readSecret(key, jwk, base64, alg) {
  if (jwk?.kty === 'oct') return decodeSecret(String(jwk.k ?? ''));
  // A public key is no secret: anybody can sign with it, so a match would prove nothing.
  if (jwk || isPublicKeyText(key)) throw new Error(`${alg} needs a secret, but this is another type of key`);
  if (base64) return decodeSecret(key);
  return Buffer.from(key.replace(/[\r\n]+$/, '')); // a line break at the end comes from copying
}

function decodeSecret(base64) {
  const text = base64.replace(/\s+/g, '').replace(/={1,2}$/, '');
  if (!/^[\w+/-]*$/.test(text) || text.length % 4 === 1) throw new Error('The secret is not valid Base64');
  const secret = Buffer.from(text, 'base64');
  if (!secret.length) throw new Error('The secret is empty');
  return secret;
}

/** Also finds a public key that is incomplete: a PEM without its first and last line, or a broken JWK. */
function isPublicKeyText(key) {
  if (key.includes('-----BEGIN ') || /"kty"\s*:/.test(key)) return true;
  const der = Buffer.from(key, 'base64');
  return ['spki', 'pkcs1'].some((type) => {
    try {
      return Boolean(crypto.createPublicKey({ key: der, format: 'der', type }));
    } catch {
      return false;
    }
  });
}

/** Repairs the line breaks of a PEM that was indented or put on one line, as in YAML, JSON or .env files. */
function cleanPem(text) {
  const [, label, content] = text.match(/-----BEGIN ([^-]+)-----(.*?)-----END /s) ?? [];
  if (!label) return text;
  const lines = content.replace(/\\[rn]|\s/g, '').match(/.{1,64}/g) ?? [];
  return [`-----BEGIN ${label}-----`, ...lines, `-----END ${label}-----`, ''].join('\n');
}

function readPublicKey(key, jwk, { types, curve }, alg) {
  if (!jwk && !key.includes('-----BEGIN ')) throw new Error(`${alg} needs a public key as PEM, JWK or JWKS`);
  let publicKey;
  try {
    publicKey = crypto.createPublicKey(jwk ? { key: jwk, format: 'jwk' } : cleanPem(key));
  } catch {
    throw new Error('The public key cannot be read');
  }
  const { asymmetricKeyType: type, asymmetricKeyDetails: details } = publicKey;
  if (!types.includes(type) || (curve && details.namedCurve !== curve)) {
    throw new Error(`${alg} needs another type of key than this one (${details?.namedCurve ?? type})`);
  }
  return publicKey;
}

module.exports = { verify };
