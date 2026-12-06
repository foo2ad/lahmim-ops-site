'use strict';

// Validation des demandes de contact. Mêmes règles que le formulaire du site
// (docs/main.js), messages en français pour être renvoyés tels quels.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+0-9 ().-]{6,30}$/;
const SECTORS = new Set(['', 'hotel', 'comptabilite', 'btp', 'autre']);

const LIMITS = { name: 100, company: 120, email: 160, phone: 30, sector: 20, message: 3000 };

function clean(value) {
  if (typeof value !== 'string') return '';
  // Retire les caractères de contrôle (sauf retours à la ligne et tabulations).
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

/**
 * @param {unknown} body
 * @returns {{ ok: true, data: object, spam: boolean } | { ok: false, errors: Record<string, string> }}
 */
function validateContact(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: { _form: 'Requête invalide.' } };
  }

  const data = {
    name: clean(body.name),
    company: clean(body.company),
    email: clean(body.email).toLowerCase(),
    phone: clean(body.phone),
    sector: clean(body.sector),
    message: clean(body.message)
  };
  const spam = clean(body.website) !== ''; // champ piège invisible

  const errors = {};
  for (const [field, max] of Object.entries(LIMITS)) {
    if (data[field].length > max) errors[field] = `${max} caractères maximum.`;
  }
  if (!errors.name && data.name.length < 2) errors.name = 'Indiquez votre nom.';
  if (!errors.company && data.company.length < 2) errors.company = 'Indiquez le nom de votre entreprise.';
  if (!errors.email && !EMAIL_RE.test(data.email)) errors.email = 'Indiquez une adresse e-mail valide.';
  if (!errors.phone && data.phone && !PHONE_RE.test(data.phone)) errors.phone = 'Ce numéro ne semble pas valide.';
  if (!errors.sector && !SECTORS.has(data.sector)) errors.sector = 'Secteur inconnu.';
  if (!errors.message && data.message.length < 10) {
    errors.message = 'Décrivez votre besoin en quelques mots (10 caractères minimum).';
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data, spam };
}

/**
 * Inscription à la lettre d'information : une adresse e-mail, rien d'autre.
 * @param {unknown} body
 */
function validateNewsletter(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: { _form: 'Requête invalide.' } };
  }
  const email = clean(body.email).toLowerCase();
  const lang = clean(body.lang) === 'en' ? 'en' : 'fr';
  const spam = clean(body.website) !== '';
  if (email.length > LIMITS.email || !EMAIL_RE.test(email)) {
    return { ok: false, errors: { email: 'Indiquez une adresse e-mail valide.' } };
  }
  return { ok: true, data: { email, lang }, spam };
}

module.exports = { validateContact, validateNewsletter, LIMITS };
