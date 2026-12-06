'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');
const { validateNewsletter } = require('../src/validate');

const ORIGIN = 'https://lahmimops.net';
const silent = { info() {}, error() {} };
let server, base, dataDir;

function post(body) {
  return fetch(base + '/api/newsletter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify(body)
  });
}

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lahmim-news-'));
  server = createApp({ allowedOrigins: [ORIGIN], dataDir, rateLimitMax: 20, rateLimitWindowMs: 60000, logger: silent });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
  await new Promise((r) => server.close(r));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('newsletter : validation de l’adresse', () => {
  assert.equal(validateNewsletter({ email: 'pas-un-email' }).ok, false);
  const ok = validateNewsletter({ email: ' Nom@Exemple.MA ', lang: 'en' });
  assert.equal(ok.ok, true);
  assert.equal(ok.data.email, 'nom@exemple.ma');
  assert.equal(ok.data.lang, 'en');
});

test('POST /api/newsletter : inscription enregistrée dans son propre fichier', async () => {
  const res = await post({ email: 'inscrit@exemple.ma', lang: 'fr' });
  assert.equal(res.status, 201);
  const lines = fs.readFileSync(path.join(dataDir, 'newsletter.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  assert.equal(JSON.parse(lines[0]).email, 'inscrit@exemple.ma');
  assert.equal(fs.existsSync(path.join(dataDir, 'contacts.jsonl')), false);
});

test('POST /api/newsletter : adresse invalide refusée', async () => {
  const res = await post({ email: 'faux' });
  assert.equal(res.status, 400);
  assert.ok((await res.json()).errors.email);
});

test('POST /api/newsletter : champ piège = faux succès, rien d’enregistré', async () => {
  const file = path.join(dataDir, 'newsletter.jsonl');
  const before = fs.readFileSync(file, 'utf8');
  const res = await post({ email: 'robot@exemple.ma', website: 'http://spam.example' });
  assert.equal(res.status, 201);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});
