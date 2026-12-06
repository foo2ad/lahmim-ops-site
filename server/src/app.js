'use strict';

// API de contact Lahmim Ops — Node.js pur, aucune dépendance externe.
//   GET  /health          -> état du service
//   POST /api/contact     -> reçoit, valide et enregistre une demande
//   POST /api/newsletter  -> enregistre une inscription à la lettre d'information
//   GET  /api/contacts    -> liste des demandes (protégée par ADMIN_TOKEN, désactivée sinon)

const http = require('node:http');
const crypto = require('node:crypto');
const { validateContact, validateNewsletter } = require('./validate');
const { createStorage } = require('./storage');

const MAX_BODY_BYTES = 16 * 1024;

function createApp(options = {}) {
  const config = {
    allowedOrigins: options.allowedOrigins || [],
    dataDir: options.dataDir || './data',
    adminToken: options.adminToken || '',
    trustProxy: !!options.trustProxy,
    rateLimitMax: options.rateLimitMax || 5,
    rateLimitWindowMs: options.rateLimitWindowMs || 10 * 60 * 1000,
    logger: options.logger || console
  };
  const storage = options.storage || createStorage(config.dataDir);
  const newsletter = options.newsletterStorage || createStorage(config.dataDir, 'newsletter.jsonl');
  const hits = new Map(); // ip -> [timestamps]

  function clientIp(req) {
    if (config.trustProxy) {
      const fwd = req.headers['x-forwarded-for'];
      if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
    }
    return req.socket.remoteAddress || 'unknown';
  }

  function rateLimited(ip) {
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < config.rateLimitWindowMs);
    if (recent.length >= config.rateLimitMax) { hits.set(ip, recent); return true; }
    recent.push(now);
    hits.set(ip, recent);
    // Nettoyage léger pour éviter une croissance infinie de la table.
    if (hits.size > 5000) {
      for (const [key, list] of hits) {
        if (!list.some((t) => now - t < config.rateLimitWindowMs)) hits.delete(key);
      }
    }
    return false;
  }

  function setCors(req, res) {
    const origin = req.headers.origin;
    if (origin && config.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Max-Age', '600');
    }
  }

  function send(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store'
    });
    res.end(body);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          reject(Object.assign(new Error('too large'), { status: 413 }));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
  }

  function parseBody(raw, contentType) {
    const type = (contentType || '').split(';')[0].trim().toLowerCase();
    if (type === 'application/json') return JSON.parse(raw || '{}');
    if (type === 'application/x-www-form-urlencoded') return Object.fromEntries(new URLSearchParams(raw));
    throw Object.assign(new Error('unsupported type'), { status: 415 });
  }

  function isAdmin(req) {
    if (!config.adminToken) return false;
    const header = req.headers.authorization || '';
    const given = header.startsWith('Bearer ') ? header.slice(7) : '';
    const a = Buffer.from(given);
    const b = Buffer.from(config.adminToken);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  async function handle(req, res) {
    setCors(req, res);
    const url = new URL(req.url, 'http://localhost');

    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

    if (url.pathname === '/health' && req.method === 'GET') {
      send(res, 200, { ok: true, service: 'lahmim-ops-contact' });
      return;
    }

    if (url.pathname === '/api/contact' || url.pathname === '/api/newsletter') {
      const isNews = url.pathname === '/api/newsletter';
      if (req.method !== 'POST') { send(res, 405, { ok: false, error: 'Méthode non autorisée.' }); return; }
      const origin = req.headers.origin;
      if (origin && config.allowedOrigins.length && !config.allowedOrigins.includes(origin)) {
        send(res, 403, { ok: false, error: 'Origine non autorisée.' });
        return;
      }
      const ip = clientIp(req);
      if (rateLimited(ip)) { send(res, 429, { ok: false, error: 'Trop de demandes. Réessayez plus tard.' }); return; }

      let body;
      try {
        body = parseBody(await readBody(req), req.headers['content-type']);
      } catch (err) {
        const status = err.status || 400;
        const messages = { 413: 'Demande trop volumineuse.', 415: 'Format non pris en charge.', 400: 'JSON invalide.' };
        send(res, status, { ok: false, error: messages[status] || messages[400] });
        return;
      }

      const result = isNews ? validateNewsletter(body) : validateContact(body);
      if (!result.ok) { send(res, 400, { ok: false, errors: result.errors }); return; }

      // Un robot qui remplit le champ piège reçoit un faux succès, rien n'est enregistré.
      if (result.spam) { send(res, 201, { ok: true }); return; }

      const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
      const target = isNews ? newsletter : storage;
      const record = await target.save(result.data, { ipHash, userAgent: String(req.headers['user-agent'] || '').slice(0, 200) });
      config.logger.info(isNews ? `[newsletter] nouvelle inscription ${record.id}` : `[contact] nouvelle demande ${record.id}`);
      send(res, 201, { ok: true, id: record.id });
      return;
    }

    if (url.pathname === '/api/contacts' && req.method === 'GET') {
      if (!isAdmin(req)) { send(res, 401, { ok: false, error: 'Non autorisé.' }); return; }
      send(res, 200, { ok: true, contacts: await storage.list() });
      return;
    }

    send(res, 404, { ok: false, error: 'Introuvable.' });
  }

  return http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      config.logger.error('[contact] erreur', err);
      if (!res.headersSent) send(res, 500, { ok: false, error: 'Erreur interne.' });
      else res.end();
    });
  });
}

module.exports = { createApp };
