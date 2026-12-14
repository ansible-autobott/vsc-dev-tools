'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { verify } = require('../src/jwtVerify');

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function sign(header, signer) {
  const signed = `${encode(header)}.${encode({ sub: 'me' })}`;
  return `${signed}.${signer(Buffer.from(signed)).toString('base64url')}`;
}
const hmac = (secret, hash = 'sha256') => (data) => crypto.createHmac(hash, secret).update(data).digest();
const pem = (key) => key.export({ type: 'spki', format: 'pem' });
const jwk = (key) => key.export({ format: 'jwk' });

/** The same token with another payload. */
function forge(token) {
  const [header, , signature] = token.split('.');
  return `${header}.${encode({ sub: 'you' })}.${signature}`;
}

const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const p256 = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const PSS = { padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST };

test('verifies the example token of RFC 7515', () => {
  const token = 'eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9'
    + '.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ'
    + '.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  const k = 'AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow';
  assert.equal(verify(token, k, true), true);
  assert.equal(verify(token, JSON.stringify({ kty: 'oct', k })), true);
  assert.equal(verify(token, k), false);
  assert.equal(verify(`Bearer ${token}\n`, `${k}\n`, true), true);
});

test('verifies every algorithm, and rejects a changed token and another key', () => {
  for (const bits of ['256', '384', '512']) {
    const hash = `sha${bits}`;
    const curve = { 256: 'P-256', 384: 'P-384', 512: 'P-521' }[bits];
    const ec = (namedCurve) => crypto.generateKeyPairSync('ec', { namedCurve });
    const rsaPair = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

    const secret = sign({ alg: `HS${bits}` }, hmac('s3cret ñ', hash));
    assert.equal(verify(secret, 's3cret ñ'), true);
    assert.equal(verify(secret, 's3cret ñ\n'), true);
    assert.equal(verify(secret, 'other'), false);
    assert.equal(verify(forge(secret), 's3cret ñ'), false);

    for (const [alg, pair, other, options] of [
      [`RS${bits}`, rsa, rsaPair(), {}],
      [`PS${bits}`, rsa, rsaPair(), PSS],
      [`ES${bits}`, ec(curve), ec(curve), { dsaEncoding: 'ieee-p1363' }],
    ]) {
      const token = sign({ alg }, (data) => crypto.sign(hash, data, { key: pair.privateKey, ...options }));
      assert.equal(verify(token, pem(pair.publicKey)), true, alg);
      assert.equal(verify(token, JSON.stringify(jwk(pair.publicKey))), true, alg);
      assert.equal(verify(forge(token), pem(pair.publicKey)), false, alg);
      assert.equal(verify(token, pem(other.publicKey)), false, alg);
    }
  }
  const ed = crypto.generateKeyPairSync('ed25519');
  const token = sign({ alg: 'EdDSA' }, (data) => crypto.sign(null, data, ed.privateKey));
  assert.equal(verify(token, pem(ed.publicKey)), true);
  assert.equal(verify(token, JSON.stringify(jwk(ed.publicKey))), true);
  assert.equal(verify(forge(token), pem(ed.publicKey)), false);
});

test('reads a PEM that is indented, on one line or between other text', () => {
  const token = sign({ alg: 'RS256' }, (data) => crypto.sign('sha256', data, rsa.privateKey));
  const key = pem(rsa.publicKey);
  for (const text of [
    key.replace(/^/gm, '    '),
    key.replaceAll('\n', ' '),
    key.replaceAll('\n', '\\n'),
    key.replaceAll('\n', '\r\n'),
    `key: "${key}"`,
  ]) assert.equal(verify(token, text), true, text);
});

test('finds the key of the token in a key set', () => {
  const signer = (data) => crypto.sign('sha256', data, { key: p256.privateKey, dsaEncoding: 'ieee-p1363' });
  const token = sign({ alg: 'ES256', kid: 'b' }, signer);
  const set = (...kids) => JSON.stringify({
    keys: kids.map((kid) => ({ ...jwk((kid === 'b' ? p256 : rsa).publicKey), kid })),
  });
  assert.equal(verify(token, set('a', 'b')), true);
  assert.throws(() => verify(token, set('a')), /no key with the kid "b"/);
  const noKid = sign({ alg: 'ES256' }, signer);
  assert.equal(verify(noKid, set('b')), true);
  assert.throws(() => verify(noKid, set('a', 'b')), /no kid/);
});

test('says why it cannot verify', () => {
  const publicPem = pem(rsa.publicKey);
  const es256 = sign({ alg: 'ES256' }, () => Buffer.alloc(64));
  const p384 = crypto.generateKeyPairSync('ec', { namedCurve: 'P-384' });
  const cases = [
    [sign({ alg: 'none' }, () => Buffer.alloc(0)), 'x', /no signature/],
    [sign({ alg: 'XX1' }, () => Buffer.alloc(1)), 'x', /"XX1" is not supported/],
    [sign({ alg: 'toString' }, () => Buffer.alloc(1)), 'x', /not supported/],
    [sign({}, () => Buffer.alloc(1)), 'x', /not supported/],
    [sign({ alg: 'HS256', crit: ['b64'], b64: false }, hmac('x')), 'x', /extensions/],
    [sign({ alg: 'HS256' }, () => Buffer.alloc(0)), 'x', /signature is not valid Base64URL/],
    [sign({ alg: 'HS256' }, hmac('x')), ' ', /first/],
    // signed with the public key as the secret: a known attack
    [sign({ alg: 'HS256' }, hmac(publicPem)), publicPem, /needs a secret/],
    [sign({ alg: 'HS256' }, hmac('x')), JSON.stringify(jwk(rsa.publicKey)), /needs a secret/],
    [sign({ alg: ['HS256'] }, hmac('x')), 'x', /not supported/],
    ...[
      publicPem.replace(/-----.*-----\n/g, ''),
      JSON.stringify([jwk(rsa.publicKey)]),
      JSON.stringify(jwk(rsa.publicKey)).replace('}', ',}'),
    ].map((key) => [sign({ alg: 'HS256' }, hmac(key.trimEnd())), key, /needs a secret/]),
    [sign({ alg: 'HS256' }, hmac('')), JSON.stringify({ kty: 'oct', k: '' }), /secret is empty/],
    [es256, 'x', /ES256 needs a public key/],
    [es256, publicPem, /another type of key than this one \(rsa\)/],
    [es256, pem(p384.publicKey), /another type of key than this one \(secp384r1\)/],
    [es256, '-----BEGIN PUBLIC KEY-----\nx\n-----END PUBLIC KEY-----', /cannot be read/],
  ];
  for (const [token, key, message] of cases) assert.throws(() => verify(token, key), { message });
  for (const key of ['a b!', 'abcde', 'A']) {
    assert.throws(() => verify(sign({ alg: 'HS256' }, hmac('')), key, true), /not valid Base64/);
  }
  assert.throws(() => verify(sign({ alg: 'HS256' }, hmac('')), '==', true), /secret is empty/);
});
