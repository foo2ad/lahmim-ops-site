'use strict';

// Stockage simple : un fichier JSON Lines (une entrée par ligne).
// contacts.jsonl pour les demandes de contact, newsletter.jsonl pour les inscriptions.
// Suffisant pour démarrer ; remplaçable par une base de données plus tard
// sans toucher au reste du serveur (même interface : save / list).

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

function createStorage(dataDir, fileName = 'contacts.jsonl') {
  const file = path.join(dataDir, fileName);
  fs.mkdirSync(dataDir, { recursive: true });

  // Écritures en série pour ne jamais entrelacer deux lignes.
  let queue = Promise.resolve();

  async function save(data, meta = {}) {
    const record = {
      id: crypto.randomUUID(),
      receivedAt: new Date().toISOString(),
      ...data,
      ...meta
    };
    queue = queue.then(() => fsp.appendFile(file, JSON.stringify(record) + '\n', 'utf8'));
    await queue;
    return record;
  }

  async function list() {
    let text;
    try {
      text = await fsp.readFile(file, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    return text.split('\n').filter(Boolean).map((line) => JSON.parse(line)).reverse();
  }

  return { save, list, file };
}

module.exports = { createStorage };
