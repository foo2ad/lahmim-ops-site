# Lahmim Ops — site web

Site de Lahmim Ops, société marocaine (Marrakech) qui conçoit et gère des agents IA pour les entreprises. Bilingue : français (par défaut) et anglais.

- En ligne : https://foo2ad.github.io/lahmim-ops-site/ (anglais : `?lang=en`)
- Dépôt : https://github.com/foo2ad/lahmim-ops-site

```
docs/      Front end statique (HTML, CSS, JS), publié tel quel sur GitHub Pages
           i18n.js = tous les textes FR et EN (une clé par texte)
tests/     Tests navigateur (Playwright, Python) : langues, formulaire, mobile
server/    API du formulaire de contact (Node.js, aucune dépendance)
```

Aucune étape de build : le front end est servi tel quel. Aucun secret dans ce dépôt. La configuration du serveur passe par des variables d'environnement (`server/.env`, ignoré par git).

---

## 1. Front end (`docs/`)

### Voir le site en local

```powershell
npx --yes serve docs -l 8080
```

Ou bien ouvrir directement `docs/index.html` dans le navigateur.

### Publication sur GitHub Pages (maintenant)

1. Sur GitHub, ouvrir le dépôt, puis **Settings → Pages**.
2. Source : **Deploy from a branch**, branche `main`, dossier `/docs`.
3. Le site est publié sur `https://foo2ad.github.io/lahmim-ops-site/`.

### Le formulaire de contact

Le front end lit l'adresse de l'API dans cette balise de `docs/index.html` :

```html
<meta name="lahmim-api" content="">
```

- **Vide (état actuel, GitHub Pages)** : le formulaire vérifie les champs, puis ouvre la messagerie du visiteur avec un e-mail déjà rédigé vers `contact@lahmimops.net`. Aucun serveur n'est nécessaire.
- **Renseignée** (par exemple `https://api.lahmimops.net`) : le formulaire envoie la demande à l'API (`POST /api/contact`), qui la valide et l'enregistre.

### Domaine lahmimops.net (plus tard)

1. Acheter `lahmimops.net` chez Namecheap (le domaine seulement, sans hébergement).
2. Dans GitHub, **Settings → Pages → Custom domain** : `lahmimops.net`. GitHub ajoute un fichier `docs/CNAME`.
3. Chez Namecheap, **Advanced DNS** :
   - 4 enregistrements `A` pour `@` : `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - 1 enregistrement `CNAME` pour `www` vers `foo2ad.github.io`
4. Une fois le DNS propagé, cocher **Enforce HTTPS** dans GitHub.
5. Pour les e-mails `contact@lahmimops.net` (Zoho Mail), ajouter les enregistrements `MX`, `SPF` et `DKIM` fournis par Zoho. Ils ne touchent pas au site.

Le changement d'hébergeur se fait ensuite uniquement par DNS. Le code ne change pas.

---

## 2. Back end (`server/`)

Petite API HTTP en Node.js 22 ou plus, sans aucune dépendance npm.

| Route | Rôle |
|---|---|
| `GET /health` | État du service |
| `POST /api/contact` | Reçoit une demande (JSON ou formulaire), la valide et l'enregistre |
| `GET /api/contacts` | Liste des demandes. Nécessite `Authorization: Bearer <ADMIN_TOKEN>`. Désactivée si `ADMIN_TOKEN` est vide |

**Validation** : nom (2 à 100 caractères), e-mail valide, téléphone facultatif, secteur (`hotel`, `comptabilite`, `btp`, `autre`), message (10 à 3 000 caractères). Les erreurs sont renvoyées en français, champ par champ (`400 { errors: { email: "..." } }`).

**Protections** :
- CORS limité à `ALLOWED_ORIGINS`
- limite de 5 demandes par IP toutes les 10 minutes (réglable)
- corps limité à 16 Ko
- champ piège anti-robots
- l'adresse IP n'est jamais stockée en clair (seulement une empreinte)

**Stockage** : `server/data/contacts.jsonl`, une demande par ligne. Ce fichier est ignoré par git. Le module `src/storage.js` peut être remplacé par une base de données sans toucher au reste.

### Lancer en local

```powershell
cd server
copy .env.example .env
npm start
```

L'API écoute sur `http://localhost:3000`. Pour tester le site avec l'API :
1. Mettre `content="http://localhost:3000"` dans la balise `lahmim-api` de `docs/index.html`.
2. Servir `docs/` sur `http://localhost:8080`. Cette origine est déjà dans `.env.example`.

### Tests

```powershell
cd server
npm test
```

15 tests : validation, enregistrement, CORS, champ piège, limite de débit, accès protégé.

### Déploiement (plus tard)

L'API tourne sur n'importe quel hébergeur Node.js (Render, Railway, Fly.io, un VPS…) :

- Commande de démarrage : `npm start`, dossier `server/`
- Variables d'environnement à définir sur l'hébergeur (voir `.env.example`) :
  - `ALLOWED_ORIGINS=https://lahmimops.net,https://www.lahmimops.net`
  - `TRUST_PROXY=true`
  - `DATA_DIR` sur un disque persistant
  - `ADMIN_TOKEN` (facultatif, valeur aléatoire longue, uniquement sur l'hébergeur)
- Puis renseigner l'URL de l'API dans la balise `lahmim-api` du front end, par exemple `https://api.lahmimops.net` via un `CNAME` chez Namecheap.

---

## Contact

contact@lahmimops.net · Marrakech, Maroc
