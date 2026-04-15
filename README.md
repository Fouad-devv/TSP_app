# TSP-SÉISME BeniMellal

**Système de Logistique Humanitaire Dynamique & Optimisation de Routes**  
Réponse à la crise sismique — Région Béni Mellal-Khénifra, Maroc  
Modèle : MDVRPTW-HF (Multi-Dépôt · Fenêtres de Temps · Flotte Hétérogène)

---

## Architecture

```
┌──────────────────────────────────────────────────┐
│           Authentification — Keycloak             │
│  Realm: TSP-BeniMellal  |  JWT / OAuth2 / OIDC   │
│  Rôles: admin / analyst                          │
└───────────────────┬──────────────────────────────┘
                    ▼
┌──────────────────────────────────────────────────┐
│        Frontend — React + Vite + Tailwind        │
│  front_Keycloak/  (port 5173)                    │
│  • Carte Leaflet + PolyLines itinéraires         │
│  • Zustand / React Query / Axios                 │
│  • Recharts dashboard · react-hot-toast          │
└───────────────────┬──────────────────────────────┘
                    ▼
┌──────────────────────────────────────────────────┐
│      Backend — Node.js + Express (port 5000)     │
│  backend_keycloak/                               │
│  POST /api/solve   GET /api/history              │
│  GET  /api/villes  GET /api/users/me             │
│  Middleware: keycloak-connect · express-validator │
│  Proxy → Python solver                           │
└───────────────────┬──────────────────────────────┘
                    ▼
┌──────────────────────────────────────────────────┐
│   Microservice Python — OR-Tools (port 8000)     │
│  python-solver/                                  │
│  FastAPI · RoutingModel GUIDED_LOCAL_SEARCH      │
│  Matrice distances : OSRM → fallback geopy       │
└───────────────────┬──────────────────────────────┘
                    ▼
┌──────────────────────────────────────────────────┐
│            Base de données — MongoDB             │
│  Collections: villes · trajets · userlogs        │
│  Index: 2dsphere sur location · createdAt desc   │
└──────────────────────────────────────────────────┘
```

---

## Prérequis

| Outil | Version minimale |
|-------|-----------------|
| Node.js | 18+ |
| Python | 3.11+ |
| MongoDB | 7.0+ (local ou Atlas) |
| Docker + Compose | 24+ (optionnel) |
| Keycloak | 24.0 |

---

## Démarrage rapide — Docker (recommandé)

```bash
# 1. Cloner le projet
cd TSP_Application

# 2. Lancer tous les services
docker compose up --build

# Services démarrés :
#   Keycloak    → http://localhost:8081
#   Backend     → http://localhost:5000
#   Frontend    → http://localhost:3000
#   Solver      → http://localhost:8000
#   MongoDB     → localhost:27017
```

> Le realm **TSP-BeniMellal** est importé automatiquement depuis `keycloak-realm-export.json`.

---

## Démarrage manuel (développement)

### 1. MongoDB

Utilisez MongoDB Atlas (voir `.env`) ou démarrez localement :
```bash
docker run -d -p 27017:27017 --name mongo mongo:7.0
```

### 2. Keycloak

```bash
docker run -d -p 8081:8081 \
  -e KEYCLOAK_ADMIN=admin \
  -e KEYCLOAK_ADMIN_PASSWORD=admin \
  -v $(pwd)/keycloak-realm-export.json:/opt/keycloak/data/import/realm.json \
  quay.io/keycloak/keycloak:24.0 \
  start-dev --import-realm --http-port=8081
```

### 3. Python solver

```bash
cd python-solver
pip install -r requirements.txt
python main.py
# → http://localhost:8000
# → Docs: http://localhost:8000/docs
```

### 4. Backend Express

```bash
cd backend_keycloak
npm install
node seedVilles.js      # charger les 17 villes marocaines
npm run dev             # nodemon app.js → port 5000
```

### 5. Frontend React

```bash
cd front_Keycloak
npm install
npm run dev             # → http://localhost:5173
```

---

## Configuration Keycloak

### Comptes de test (pré-créés dans le realm export)

| Utilisateur | Mot de passe | Rôle |
|-------------|-------------|------|
| `admin` | `admin123` | `admin` |
| `analyst` | `analyst123` | `analyst` |

### Créer un nouvel utilisateur manuellement

1. Ouvrir `http://localhost:8081` → Admin Console → `admin / admin`
2. Sélectionner le realm **TSP-BeniMellal**
3. **Users → Add user** → remplir username, email, activer *Email Verified*
4. Onglet **Credentials** → Set password (désactiver *Temporary*)
5. Onglet **Role mapping** → Assign role → `admin` ou `analyst`

### Structure des clients

| Client | Type | Usage |
|--------|------|-------|
| `tsp-frontend` | Public / PKCE | Application React |
| `tsp-backend` | Bearer-only | Validation JWT Express |

---

## API — Documentation

### Authentification
Tous les endpoints `/api/*` requièrent un header :
```
Authorization: Bearer <keycloak_access_token>
```

### Endpoints

#### `GET /api/health`
Pas d'auth. Vérifie que le serveur tourne.

#### `GET /api/users/me`
Rôles : `admin`, `analyst`  
Retourne le profil Keycloak + rôle de l'utilisateur courant.

#### `GET /api/users/stats`
Rôles : `admin`, `analyst`  
Retourne les statistiques globales (nb trajets, km, statuts).

#### `GET /api/villes`
Rôles : `admin`, `analyst`  
Query params : `?depot_only=true` `?region=Béni Mellal`  
Retourne la liste des villes/dépôts.

#### `POST /api/villes`
Rôle : `admin` uniquement  
```json
{
  "nom": "Nouvelle Ville",
  "lat": 32.1,
  "lng": -6.5,
  "demand": 100,
  "priority": 7,
  "isDepot": false
}
```

#### `PUT /api/villes/:id` / `DELETE /api/villes/:id`
Rôle : `admin` uniquement

#### `POST /api/solve`
Rôle : `admin` uniquement  
Lance le solveur MDVRPTW-HF.
```json
{
  "depot_id": "<ObjectId>",
  "ville_ids": ["<id1>", "<id2>", "..."],
  "num_vehicles": 3,
  "vehicle_capacities": [500, 500, 300],
  "w1": 1.0,
  "w2": 10.0,
  "time_limit_seconds": 30
}
```
Réponse : routes optimisées + sauvegarde MongoDB.

#### `GET /api/history`
Rôles : `admin`, `analyst`  
Query params : `?limit=20&page=1&status=OPTIMAL&date_from=2025-01-01&date_to=2025-12-31`

#### `GET /api/history/:id`
Rôles : `admin`, `analyst`  
Détail complet d'un trajet.

---

## Rôles et accès

| Fonctionnalité | admin | analyst |
|---------------|-------|---------|
| Voir la carte | ✅ | ✅ |
| Voir l'historique | ✅ | ✅ |
| Voir le dashboard | ✅ | ✅ |
| Lancer le solveur | ✅ | ❌ |
| Gérer les villes | ✅ | ❌ |
| Export CSV | ✅ | ✅ |

---

## Variables d'environnement

### `backend_keycloak/.env`
```
DATABASE_URI=mongodb+srv://...
PORT=5000
CLIENT_URL=http://localhost:5173
SESSION_SECRET=<changer en prod>
KEYCLOAK_SERVER_URL=http://localhost:8081/
KEYCLOAK_REALM=TSP-BeniMellal
KEYCLOAK_CLIENT_ID=tsp-frontend
PYTHON_SOLVER_URL=http://localhost:8000
```

### `front_Keycloak/.env`
```
VITE_KEYCLOAK_URL=http://localhost:8081
VITE_KEYCLOAK_REALM=TSP-BeniMellal
VITE_KEYCLOAK_CLIENT_ID=tsp-frontend
VITE_API_URL=http://localhost:5000
```

---

## Seed data

```bash
cd backend_keycloak
node seedVilles.js
```

Insère **17 localités** : 2 dépôts (Beni Mellal, Fquih Ben Salah) + 15 villages sinistrés de la région Béni Mellal-Khénifra avec priorités, demandes, fenêtres de temps et scores d'accessibilité réalistes.

---

## Structure du projet

```
TSP_Application/
├── backend_keycloak/          # Express.js API (port 5000)
│   ├── app.js                 # Entry point
│   ├── config/
│   │   ├── keycloak.js        # keycloak-connect config
│   │   └── mongoConn.js       # MongoDB connexion
│   ├── Middleware/
│   │   ├── attachUserId.js    # Extrait sub/roles du JWT
│   │   ├── requireRole.js     # Garde de rôle
│   │   └── validate.js        # express-validator handler
│   ├── models/
│   │   ├── Ville.js           # GeoJSON + demande + priorité
│   │   ├── Trajet.js          # Résultats solver
│   │   └── UserLog.js         # Logs utilisateurs
│   ├── controllers/
│   │   ├── solveController.js
│   │   ├── historyController.js
│   │   ├── villesController.js
│   │   └── usersController.js
│   ├── routers/
│   │   ├── solveRoute.js
│   │   ├── historyRoute.js
│   │   ├── villesRoute.js
│   │   └── usersRoute.js
│   ├── services/
│   │   └── orToolsProxy.js    # Appel Python solver
│   └── seedVilles.js          # Seed 17 villes marocaines
│
├── front_Keycloak/            # React + Vite (port 5173)
│   └── src/
│       ├── api/               # Axios + intercepteur JWT
│       ├── store/             # Zustand global state
│       ├── hooks/             # React Query hooks
│       ├── components/        # MapView, Sidebar, NavBar…
│       └── pages/             # Home, Map, Solver, History, Dashboard
│
├── python-solver/             # FastAPI + OR-Tools (port 8000)
│   ├── main.py                # FastAPI entry point
│   ├── solver/
│   │   ├── tsp_solver.py      # RoutingModel GUIDED_LOCAL_SEARCH
│   │   ├── distance_matrix.py # OSRM → geopy fallback
│   │   └── models.py          # Pydantic schemas
│   └── requirements.txt
│
├── keycloak-realm-export.json # Realm TSP-BeniMellal prêt à l'emploi
├── docker-compose.yml         # Stack complète
└── README.md
```
