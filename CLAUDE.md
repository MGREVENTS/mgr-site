# MGR Events — Site vitrine

## Convention de prompts (deux projets, un seul repo de référence)

Deux projets coexistent, et les demandes peuvent concerner l'un ou l'autre.
Pour éviter les allers-retours entre conversations, les prompts utilisent
toujours un préfixe explicite :

| Préfixe | Projet ciblé | Repo / déploiement |
|---|---|---|
| **« change le site … »** | `mgr-site` (vitrine `mgrevents.fr`) | ce repo, déploiement Vercel via push `main` |
| **« change sur planning … »** | `planniflow` (app interne, planning, CRM, booking, etc.) | repo séparé, déployé sur `planniflow-4jrm.vercel.app` |

→ Si le prompt commence par **« change le site »**, toutes les modifs se font
dans **ce repo** (`mgr-site`).
→ Si le prompt commence par **« change sur planning »**, la cible est le
projet **PlanniFlow** (autre repo). Depuis ce repo on ne peut rien y faire ;
il faut basculer sur le repo planniflow.

## Lien entre les deux projets — les proxies (`vercel.json`)

`mgrevents.fr` proxifie un grand nombre de routes vers l'app PlanniFlow via
les `rewrites` de `vercel.json`. Concrètement, l'utilisateur ne quitte jamais
le domaine `mgrevents.fr`, mais les pages servies viennent de PlanniFlow.

### Ce qui est proxifié aujourd'hui : **tout, par défaut**

Depuis le passage au *catch-all*, `vercel.json` ne liste plus les routes une
par une. La dernière rewrite envoie **toute URL non gérée par le site
statique** vers PlanniFlow :

```json
{ "source": "/:path*", "destination": "https://planniflow-4jrm.vercel.app/:path*" }
```

→ **Une nouvelle page PlanniFlow est immédiatement accessible sur
`mgrevents.fr`, sans rien ajouter ici.**

### Ordre de résolution Vercel (à connaître avant de modifier `vercel.json`)

1. **`redirects`** — les 301 historiques (`/real`, `/dj-*`…)
2. **Fichiers statiques et fonctions `api/`** — `index.html`, `mariage.html`,
   `celebration.html`, `blog.html`, `article.html`, `mentions.html`,
   `assets/*`, `robots.txt`, `sitemap.xml`, `/api/lead`,
   `/api/catalogue-mariage`.
   Ils sont servis **ici**, donc aucune rewrite ne peut les intercepter.
3. **`rewrites`**, dans l'ordre — la première qui correspond gagne :
   - `/mariage`, `/celebration`, `/blog`, `/blog/:slug` → pages statiques du site
   - `/app`, `/app/*` → PlanniFlow **en retirant le préfixe** `/app`
     (seules règles qui transforment le chemin : à conserver)
   - `/:path*` → **catch-all PlanniFlow**

### Ce qui appartient au site vs à l'app

| URL | Servie par |
|---|---|
| `/`, `/mariage`, `/celebration`, `/blog`, `/blog/:slug`, `/mentions.html` | site statique (ce repo) |
| `/avis-soiree` | site statique (ce repo), hors index : questionnaire de retour de soirée (3 questions à boutons). Le contenu vient de Supabase, table `avis_evenements` (une ligne par soirée) ; réponses dans `avis_soirees`, désinscriptions dans `avis_desinscriptions`. Changer de soirée = ajouter une ligne, pas toucher à la page |
| `/api/lead`, `/api/catalogue-mariage`, `/api/avis-envoi` | fonctions serverless de **ce** repo |
| `/salon-du-mariage` | **PlanniFlow** (l'ancienne page statique est dans `archive/`, non déployée — voir `.vercelignore`) |
| tout le reste | **PlanniFlow** |

### Conséquences à garder en tête

1. **Une URL inexistante affiche le 404 de PlanniFlow**, plus celui du site.
   C'est le prix du catch-all.
2. **Pour rendre une URL au site statique** : ajouter le fichier
   correspondant (le filesystem passe avant les rewrites), ou une rewrite
   placée **avant** le catch-all.
3. **Collision de noms `/api/`** : si PlanniFlow crée une route nommée
   `lead` ou `catalogue-mariage`, elle sera masquée par la fonction locale.
4. **Le formulaire de contact** (`POST /api/send-contact`) part vers
   PlanniFlow. Si la route change côté planning, le formulaire casse
   silencieusement (bouton « Erreur — Réessayer »).
5. **CSP** (`index.html`) autorise déjà `planniflow-4jrm.vercel.app` et
   `spsnpknxqmogwymutvqu.supabase.co` dans `connect-src`.
6. **`vercel.json` n'accepte pas de clé de commentaire** (`"//"`) : Vercel
   valide le schéma et fait échouer le build. La doc vit ici.
7. **Indexation** : le catch-all rend toute l'app explorable sous
   `mgrevents.fr`. `robots.txt` fonctionne donc en **liste blanche**
   (`Disallow: /` + `Allow:` explicites) : rien n'est indexable par défaut.
   → **Une nouvelle page publique doit être ajoutée à `robots.txt` ET à
   `sitemap.xml`**, sinon elle ne sera jamais indexée.
   → `/recrutement*` (pages PlanniFlow) est **volontairement** hors index :
   accès par lien direct partagé, pas par Google. Ce n'est pas un oubli, ne
   pas l'ajouter à la liste blanche sans demande explicite.

### Accès à l'app depuis le site

`/app` est une **porte discrète** : aucun lien n'y mène depuis le site (ni
menu, ni pied de page, ni sitemap), et `robots.txt` la bloque. Ne pas ajouter
de lien « Espace client » sans demande explicite.

Elle n'est pas pour autant nécessaire : depuis le catch-all, toutes les routes
de l'app sont directement accessibles (`/login`, `/mobile-planning`…). `/app`
ne sert plus qu'à donner une URL à la **racine** de l'app, `/` étant occupé par
la vitrine — et le préfixe disparaît dès la première navigation, puisque la
règle le retire.

### Hôte canonique : `www`

`<link rel="canonical">`, `og:url`, le JSON-LD et `sitemap.xml` pointent tous
sur `https://www.mgrevents.fr`. Toute redirection doit donc aller **apex →
`www`**, jamais l'inverse.

Les deux hôtes sont attachés au projet Vercel. Un cookie de session posé sur
l'un n'est pas envoyé à l'autre : traverser les deux pendant une connexion
provoque des déconnexions apparemment aléatoires.

### Trois univers, trois pages d'arrivée

MGR reste la marque mère ; chaque intention commerciale a sa page et son
tunnel, pour que les posts Google et les campagnes arrivent au bon endroit :

| Univers | Pour qui | Page | Devis |
|---|---|---|---|
| **MGR Events** | clubs, établissements, entreprises (B2B) | `/` | formulaire de l'accueil |
| **MGR Wedding** | mariages | `/mariage` | `/devis-mariage` (PlanniFlow) |
| **MGR Célébration** | anniversaires dès 18 ans, fiançailles, noces, baby showers, fêtes privées | `/celebration` | formulaire en bas de page |

### MGR Célébration — `/celebration`

- `celebration.html` + `assets/celebration.css` (variante de `base.css` :
  noir chaud, bordeaux, or, crème — la palette des flyers Célébration). Tout
  le contenu est dans `config.js`, `celebrationPage` ; les sections suivent
  le brief du 30 septembre 2026, de 1 à 10.
- **Le formulaire** poste sur `/api/send-contact` (PlanniFlow), comme
  l'accueil. La route n'accepte que sa liste de types : la demande part en
  `Booking DJ — Événement privé`, et le détail (occasion, date, lieu,
  invités, prestations, univers, provenance utm) ouvre le message.
  **Un type « Célébration » dédié, ou un rangement dans le CRM, se fait côté
  PlanniFlow** (« change sur planning »).
- À l'envoi réussi, il déclenche la conversion Google Ads
  `ads_conversion_Demande_de_devis_1` (le même nom que PlanniFlow,
  `lib/ads.mjs`) via `window.mgrConversion` — seulement si le visiteur a
  accepté les cookies.
- Liens de campagne : `/celebration?occasion=18-ans` arrive avec l'occasion
  déjà cochée (les `id` de `celebrationPage.evenements`).
- Photos : uniquement de vraies photos MGR. Ce qu'il manque :
  `assets/photos/celebration/README.md`.

### Logo (nouvelle DA MGR Events, septembre 2026)

« MGR » bordeaux, « EVENTS PARIS » or, fond transparent :
`assets/logo-mgr-events.webp` (en-tête de l'accueil et de `/celebration`,
`brand.logo` pour le blog), `.png` (source), `logo-mgr-events-carre.png`
(fond blanc, JSON-LD), `favicon-mgr.png` et `icone-mgr-180.png`. **MGR
Wedding garde sa propre identité** (et encore le favicon `waveform`).

### Workflow type
- « **change sur planning** ajoute une page `/devis` » → modif côté repo
  PlanniFlow **uniquement**. Le catch-all s'en charge, rien à faire ici.
- « **change le site** mets à jour la photo de Logan » → uniquement ce repo.

## Architecture
Site statique one-page (HTML/CSS/JS) hébergé sur Hostinger.
- `index.html` — le site complet, lit tout depuis `config.js`
- `config.js` — **TOUT le contenu éditable** (DJs, textes, stats, photos, marques)
- `assets/` — images (logo, photos DJs, photos sections)
- `deploy.sh` — déploiement vers Hostinger via rsync/SSH

## Règles

### Pour modifier du contenu
- **TOUJOURS éditer `config.js`**, jamais `index.html`
- Ajouter/retirer un DJ → modifier le tableau `djs` dans config.js
- Changer une photo → remplacer le fichier dans `assets/` et mettre à jour le chemin dans config.js
- Changer un texte → modifier la propriété correspondante dans config.js

### Pour ajouter un DJ
1. Ajouter la photo dans `assets/djs/prenom.jpg` (ratio 3:4, min 400x533px)
2. Ajouter un bloc dans `SITE_CONFIG.djs` dans config.js :
```js
{
  name: "DJ Prénom",
  photo: "assets/djs/prenom.jpg",
  style: "Genre1 · Genre2",
  venues: "Lieu1, Lieu2",
  instagram: "https://instagram.com/handle",
  soundcloud: "",
},
```

### Pour changer une photo de section
1. Mettre la nouvelle photo dans `assets/photos/`
2. Mettre à jour le chemin dans `SITE_CONFIG.photos` dans config.js

### Photos
- Photos DJs : ratio 3:4, min 400x533px, JPG optimisé
- Photos sections (about, brand heroes) : ratio 4:5, min 600x750px
- Optimiser avec : `sips -Z 800 photo.jpg` ou imagemagick

### Déploiement
```bash
./deploy.sh
```
Ou upload manuel via hPanel → Gestionnaire de fichiers → /public_html/

## Google Ads et consentement

- `assets/ads.js` prépare la balise (`AW-18438953840`) et ne la charge **que
  sur `mgrevents.fr` / `www.mgrevents.fr`** et **qu'après accord** du
  visiteur. Il expose `window.mgrAds.charger()`.
- `assets/consent.js` est le bandeau (chargé juste après `ads.js` dans le
  `<head>` de **toutes** les pages). Choix retenu 6 mois en `localStorage`,
  clé `mgr_consent`, valeur `{ "choix": "accepte"|"refuse", "date": ISO }`.
  Le lien « Cookies » du pied de page (`data-cookies`) le rouvre.
- **Le même choix vaut sur les pages PlanniFlow** servies sous
  `www.mgrevents.fr` (`/devis-mariage`, `/offres-mariage`,
  `/salon-du-mariage`) : même origine, même clé — `lib/consentement.mjs` et
  `components/BandeauCookies.js` là-bas. **Changer le format ici impose de
  le changer là-bas.**
- Sur un aperçu Vercel, ni balise ni bandeau : il n'y a rien à consentir.
- Pour tester en local, servir la page sous le vrai nom d'hôte (Playwright :
  `page.route('https://www.mgrevents.fr/**', …)` vers le serveur local).

## Stack
- HTML/CSS/JS vanilla (pas de framework, pas de build)
- Fonts : Google Fonts (DM Sans + Playfair Display)
- Palette : noir #0A0A0A, or #C9A84C, bordeaux #6B0F1A, blanc #F5F0EB
- Hébergement : Hostinger (WordPress désactivé, site statique)

## Formulaire contact
Le formulaire envoie actuellement à Formspree. Pour changer le endpoint :
modifier `FORM_ENDPOINT` dans config.js (ou brancher sur Supabase).
