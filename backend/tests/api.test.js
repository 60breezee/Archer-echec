const { clearDb, startDb, stopDb, uniqueUser } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createApp } = require("../app");
const Game = require("../models/Game");
const { stopAllClockTimers } = require("../services/game.service");

const app = createApp();

async function signup(overrides = {}) {
  const payload = { ...uniqueUser(), ...overrides };
  const res = await request(app).post("/api/auth/register").send(payload);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { ...payload, token: res.body.token, user: res.body.user };
}

test.before(startDb);
test.after(async () => {
  stopAllClockTimers();
  await stopDb();
});
test.beforeEach(clearDb);

test("Sécurité HTTP : helmet, CORS refusé = 403, route inconnue = 404", async () => {
  const ok = await request(app).get("/api/health").set("Origin", "http://localhost:5173");
  assert.equal(ok.status, 200);
  assert.equal(ok.headers["access-control-allow-origin"], "http://localhost:5173");
  assert.ok(ok.headers["x-content-type-options"]);
  assert.equal(ok.headers["x-powered-by"], undefined);

  const blocked = await request(app).get("/api/health").set("Origin", "https://pirate.example");
  assert.equal(blocked.status, 403);

  assert.equal((await request(app).get("/api/nope")).status, 404);
});

test("Inscription / connexion : validation, doublon, injection, jeton invalide", async () => {
  const account = await signup();
  assert.equal(account.user.email, account.email);
  assert.equal(account.user.password, undefined);

  const dup = await request(app).post("/api/auth/register").send({ ...uniqueUser(), email: account.email.toUpperCase() });
  assert.equal(dup.status, 409);

  const weak = await request(app).post("/api/auth/register").send({ ...uniqueUser(), password: "court" });
  assert.equal(weak.status, 400);

  const injection = await request(app).post("/api/auth/login").send({ email: { $gt: "" }, password: "x" });
  assert.equal(injection.status, 400);

  const bad = await request(app).post("/api/auth/login").send({ email: account.email, password: "mauvais-mdp" });
  assert.equal(bad.status, 401);

  const good = await request(app).post("/api/auth/login").send({ email: account.email, password: account.password });
  assert.equal(good.status, 200);
  assert.ok(good.body.token);

  const forged = await request(app).get("/api/auth/me").set("Authorization", "Bearer abc.def.ghi");
  assert.equal(forged.status, 401);

  const brokenJson = await request(app)
    .post("/api/auth/login")
    .set("Content-Type", "application/json")
    .send("{oops");
  assert.equal(brokenJson.status, 400);
});

test("Profil : avatar https uniquement, e-mail jamais exposé dans le classement", async () => {
  const account = await signup();
  const auth = { Authorization: "Bearer " + account.token };

  const badAvatar = await request(app).patch("/api/users/me").set(auth).send({ avatar: "javascript:alert(1)" });
  assert.equal(badAvatar.status, 400);

  const ok = await request(app).patch("/api/users/me").set(auth).send({ country: "Togo", bio: "Joueur", rating: 3000 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.country, "Togo");
  assert.equal(ok.body.user.rating, 1200, "le classement n’est pas modifiable");

  const dash = await request(app).get("/api/users/dashboard").set(auth);
  assert.equal(dash.status, 200);
  assert.ok(dash.body.leaderboard.every((entry) => entry.email === undefined));
});

test("Partie locale anonyme : coups + abandon sans connexion (défaut corrigé)", async () => {
  const created = await request(app).post("/api/games").send({ mode: "local" });
  assert.equal(created.status, 201);
  const id = created.body.game.id;

  assert.equal((await request(app).post("/api/games/" + id + "/move").send({ from: "e2", to: "e4" })).status, 200);
  assert.equal((await request(app).post("/api/games/" + id + "/move").send({ from: "e2", to: "e4" })).status, 400);

  const resign = await request(app).post("/api/games/" + id + "/resign");
  assert.equal(resign.status, 200);
  assert.equal(resign.body.game.result.winner, "white", "les noirs (au trait) abandonnent");
  assert.equal(resign.body.game.result.termination, "resignation");

  assert.equal((await request(app).get("/api/games/pas-un-id")).status, 404);
  assert.equal((await request(app).post("/api/games").send({ mode: "online" })).status, 400);
});

test("Partie locale d’un joueur connecté : un inconnu ne peut pas jouer", async () => {
  const owner = await signup();
  const created = await request(app)
    .post("/api/games")
    .set("Authorization", "Bearer " + owner.token)
    .send({ mode: "local" });
  const id = created.body.game.id;
  assert.equal((await request(app).post("/api/games/" + id + "/move").send({ from: "e2", to: "e4" })).status, 403);
  assert.equal((await request(app).post("/api/games/" + id + "/resign")).status, 403);
});

test("Partie contre l’IA : propriétaire seul, l’IA joue via Stockfish, promotion", async () => {
  assert.equal((await request(app).post("/api/games").send({ mode: "ai" })).status, 401);

  const owner = await signup();
  const intruder = await signup();
  const auth = { Authorization: "Bearer " + owner.token };
  const created = await request(app).post("/api/games").set(auth).send({ mode: "ai", aiLevel: 3, colorPreference: "white" });
  assert.equal(created.status, 201);
  const id = created.body.game.id;
  assert.equal(created.body.game.aiLevel, 3);

  assert.equal(
    (await request(app).post("/api/games/" + id + "/move").send({ from: "e2", to: "e4" })).status,
    403,
    "un anonyme ne joue pas à la place du propriétaire"
  );
  assert.equal(
    (await request(app).post("/api/games/" + id + "/move").set("Authorization", "Bearer " + intruder.token).send({ from: "e2", to: "e4" })).status,
    403
  );

  const move = await request(app).post("/api/games/" + id + "/move").set(auth).send({ from: "e2", to: "e4" });
  assert.equal(move.status, 200);

  const humanPlaysEngine = await request(app).post("/api/games/" + id + "/move").set(auth).send({ from: "e7", to: "e5" });
  assert.equal(humanPlaysEngine.status, 409, "le joueur ne peut pas jouer les coups de l’IA");

  const ai = await request(app).post("/api/games/" + id + "/ai-move").set(auth);
  assert.equal(ai.status, 200, JSON.stringify(ai.body));
  assert.equal(ai.body.game.moves.length, 2);
  assert.equal(ai.body.game.moves[1].color, "b");

  // Promotion : position préparée où les blancs promeuvent en cavalier.
  await Game.updateOne(
    { _id: id },
    { $set: { currentFen: "8/P6k/8/8/8/8/8/K7 w - - 0 1", moves: [] } }
  );
  const promo = await request(app).post("/api/games/" + id + "/move").set(auth).send({ from: "a7", to: "a8", promotion: "n" });
  assert.equal(promo.status, 200, JSON.stringify(promo.body));
  assert.equal(promo.body.game.moves.at(-1).promotion, "n");
});

test("Triple répétition détectée de bout en bout", async () => {
  const id = (await request(app).post("/api/games").send({ mode: "local" })).body.game.id;
  const seq = ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"];
  let last;
  for (const lan of seq) {
    last = await request(app).post("/api/games/" + id + "/move").send({ from: lan.slice(0, 2), to: lan.slice(2, 4) });
    assert.equal(last.status, 200);
  }
  assert.equal(last.body.game.status, "completed");
  assert.equal(last.body.game.result.termination, "threefold_repetition");
});

test("Coups simultanés : un seul est accepté (verrou par partie)", async () => {
  const id = (await request(app).post("/api/games").send({ mode: "local" })).body.game.id;
  const results = await Promise.all([
    request(app).post("/api/games/" + id + "/move").send({ from: "e2", to: "e4" }),
    request(app).post("/api/games/" + id + "/move").send({ from: "d2", to: "d4" })
  ]);
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 400]);
  const game = await Game.findById(id);
  assert.equal(game.moves.length, 1);
});

test("Horloge : un coup joué après la chute du drapeau perd au temps", async () => {
  const id = (await request(app).post("/api/games").send({ mode: "local", timeControl: { initialMinutes: 1 } })).body.game.id;
  await Game.updateOne({ _id: id }, { $set: { "clocks.lastTickAt": new Date(Date.now() - 61000) } });
  const res = await request(app).post("/api/games/" + id + "/move").send({ from: "e2", to: "e4" });
  assert.equal(res.status, 200);
  assert.equal(res.body.game.result.termination, "timeout");
  assert.equal(res.body.game.result.winner, "black");
});
