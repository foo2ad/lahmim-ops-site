'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');
const { validateContact } = require('../src/validate');

const ORIGIN = 'https://lahmimops.net';
const silent = { info() {}, error() {} };
let server, base, dataDir;

const valid = {
  name: 'Sara Benali',
  company: 'Riad Exemple',
  email: 'Sara@Example.ma',
  phone: '+212 6 00 00 00 00',
  sector: 'hotel',
  message: 'Nous voulons automatiser les réponses aux demandes de réservation.'
};

function post(body, headers = {}) {
  return fetch(base + '/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lahmim-test-'));
  server = createApp({
    allowedOrigins: [ORIGIN], dataDir, adminToken: 'test-admin-token',
    rateLimitMax: 12, rateLimitWindowMs: 60000, logger: silent
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
  await new Promise((r) => server.close(r));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('validation : demande correcte acceptée et e-mail normalisé', () => {
  const r = validateContact(valid);
  assert.equal(r.ok, true);
  assert.equal(r.data.email, 'sara@example.ma');
  assert.equal(r.spam, false);
});

test('validation : champs obligatoires et formats', () => {
  const r = validateContact({ name: 'A', email: 'pas-un-email', phone: 'abc', sector: 'banque', message: 'court' });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ['company', 'email', 'message', 'name', 'phone', 'sector']);
});

test('validation : longueur maximale', () => {
  const r = validateContact({ ...valid, message: 'x'.repeat(3001) });
  assert.equal(r.ok, false);
  assert.match(r.errors.message, /3000/);
});

test('validation : corps non objet refusé', () => {
  assert.equal(validateContact(null).ok, false);
  assert.equal(validateContact([1, 2]).ok, false);
});

test('GET /health', async () => {
  const res = await fetch(base + '/health');
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
});

test('POST /api/contact : enregistre la demande, CORS pour l’origine autorisée', async () => {
  const res = await post(valid);
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.ok(json.id);
  const lines = fs.readFileSync(path.join(dataDir, 'contacts.jsonl'), 'utf8').trim().split('\n');
  const saved = JSON.parse(lines[lines.length - 1]);
  assert.equal(saved.id, json.id);
  assert.equal(saved.name, 'Sara Benali');
  assert.ok(!('ip' in saved), 'l’IP brute ne doit pas être stockée');
});

test('POST /api/contact : erreurs de validation en 400', async () => {
  const res = await post({ ...valid, email: 'faux' });
  assert.equal(res.status, 400);
  const json = await res.json();
  assert.ok(json.errors.email);
});

test('POST /api/contact : JSON invalide en 400, type inconnu en 415', async () => {
  assert.equal((await post('{pas du json')).status, 400);
  assert.equal((await post('x', { 'Content-Type': 'text/plain' })).status, 415);
});

test('POST /api/contact : formulaire urlencoded accepté', async () => {
  const res = await post(new URLSearchParams(valid).toString(), { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Test': '1' });
  assert.equal(res.status, 201);
});

test('POST /api/contact : origine non autorisée refusée', async () => {
  const res = await post(valid, { Origin: 'https://site-inconnu.example' });
  assert.equal(res.status, 403);
});

test('POST /api/contact : champ piège = faux succès, rien d’enregistré', async () => {
  const file = path.join(dataDir, 'contacts.jsonl');
  const before = fs.readFileSync(file, 'utf8');
  const res = await post({ ...valid, website: 'http://spam.example' });
  assert.equal(res.status, 201);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});

test('POST /api/contact : corps trop volumineux refusé', async () => {
  const res = await post({ ...valid, message: 'x'.repeat(20000) }).catch((e) => e);
  // Le serveur coupe la connexion ou répond 413 selon le moment de la coupure.
  if (res instanceof Error) assert.ok(true);
  else assert.ok([413, 429].includes(res.status), 'statut reçu : ' + res.status);
});

test('GET /api/contacts : protégé par jeton', async () => {
  assert.equal((await fetch(base + '/api/contacts')).status, 401);
  assert.equal((await fetch(base + '/api/contacts', { headers: { Authorization: 'Bearer mauvais' } })).status, 401);
  const ok = await fetch(base + '/api/contacts', { headers: { Authorization: 'Bearer test-admin-token' } });
  assert.equal(ok.status, 200);
  const json = await ok.json();
  assert.ok(json.contacts.length >= 1);
});

test('limite de débit : 429 après dépassement', async () => {
  let last;
  for (let i = 0; i < 14; i++) last = await post(valid);
  assert.equal(last.status, 429);
});

test('route inconnue : 404, mauvaise méthode : 405', async () => {
  assert.equal((await fetch(base + '/rien')).status, 404);
  assert.equal((await fetch(base + '/api/contact')).status, 405);
});
