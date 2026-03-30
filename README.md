# The Archer Echec

Application d'echecs full-stack inspiree de Chess.com, construite avec un frontend React et un backend Node.js/Express.

## Pourquoi React plutot que Flutter

React est le meilleur choix ici pour trois raisons:

1. L'objectif vise explicitement une experience web proche d'une plateforme comme Chess.com.
2. L'integration avec Socket.io, `react-chessboard`, le routage et l'etat UI temps reel est plus directe.
3. Le cycle de developpement pour une interface competitive web responsive est plus rapide et plus simple a faire evoluer.

## Stack

- Frontend: React + Vite + React Router + Framer Motion + react-chessboard
- Backend: Node.js + Express + MongoDB + Mongoose + Socket.io
- Moteur: chess.js
- IA: Stockfish via binaire configure cote backend

## Structure

```text
/backend
  /config
  /controllers
  /middleware
  /models
  /routes
  /services
  /sockets
  /utils

/frontend
  /src/components
  /src/screens
  /src/services
  /src/utils
  /src/hooks
  /src/context
  /src/styles
```

## Fonctionnalites incluses

- Authentification JWT avec inscription, connexion et profil
- Parties locales a deux joueurs sur le meme appareil
- Parties contre Stockfish avec niveau configurable
- Matchmaking simple en ligne via Socket.io
- Synchronisation temps reel des coups et du chat
- Horloges de partie
- Historique des coups
- Resultat de partie
- Profil joueur et leaderboard
- Mise a jour ELO pour les parties classees en ligne

## Installation

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
```

Configurer ensuite `backend/.env`:

- `MONGODB_URI`: URL MongoDB
- `JWT_SECRET`: secret JWT fort
- `CLIENT_URLS`: liste d'origines frontend separees par des virgules
- `STOCKFISH_PATH`: chemin vers le binaire Stockfish

Exemple Windows:

```env
STOCKFISH_PATH=C:\stockfish\stockfish-windows-x86-64-avx2.exe
```

Lancer le backend:

```bash
npm run dev
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Flux principaux

### Authentification

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Profil

- `GET /api/users/dashboard`
- `PATCH /api/users/me`

### Parties

- `POST /api/games`
- `GET /api/games/:gameId`
- `POST /api/games/:gameId/move`
- `POST /api/games/:gameId/ai-move`
- `POST /api/games/:gameId/resign`

### Socket.io

Evenements principaux:

- `matchmaking:join`
- `matchmaking:leave`
- `matchmaking:matched`
- `game:join`
- `game:move`
- `game:state`
- `game:resign`
- `game:chat`

## Notes importantes

- Le design est tres proche des codes UX de Chess.com, sans copier des assets ou elements proprietaires.
- Le mode IA depend d'une installation locale de Stockfish cote serveur.
- Le matchmaking est volontairement simple en memoire pour un MVP robuste. En production a grande echelle, il faut passer sur Redis ou une file partagee.
- L'analyse de partie et les puzzles ne sont pas encore implementes dans ce lot.

## Extensions recommandees

- Redis pour le matchmaking distribue
- Refresh token et rotation de session
- Analyse post-partie avec Stockfish
- Puzzles, classement global, amis, invitations privees
- Observers, rematch, moderation chat, anti-cheat
