'use strict';

// Point d'entrée : lit la configuration dans les variables d'environnement
// (voir .env.example) et démarre l'API.

const path = require('node:path');
const { createApp } = require('./app');

const config = {
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || '0.0.0.0',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  dataDir: path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data')),
  adminToken: process.env.ADMIN_TOKEN || '',
  trustProxy: process.env.TRUST_PROXY === 'true',
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 5,
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 10 * 60 * 1000
};

const server = createApp(config);
server.listen(config.port, config.host, () => {
  console.log(`API de contact Lahmim Ops sur http://${config.host}:${config.port}`);
  console.log(`Origines autorisées : ${config.allowedOrigins.join(', ') || '(aucune — appels navigateur refusés)'}`);
  console.log(`Demandes enregistrées dans : ${config.dataDir}`);
  if (!config.adminToken) console.log('GET /api/contacts désactivé (ADMIN_TOKEN non défini).');
});

function shutdown() { server.close(() => process.exit(0)); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
