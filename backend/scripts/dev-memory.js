// Lance le backend sur une base MongoDB EN MÉMOIRE (jetable) : idéal pour les tests
// de bout en bout, sans jamais toucher la base de production.
// Usage : npm run dev:memory   (PORT, CLIENT_URLS facultatifs)
const crypto = require("crypto");
const { MongoMemoryServer } = require("mongodb-memory-server-core");

async function main() {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("archer-e2e");
  process.env.JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");
  process.env.PORT = process.env.PORT || "5055";
  process.env.CLIENT_URLS =
    process.env.CLIENT_URLS || "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173";

  const stop = async () => {
    await mongo.stop();
  };
  process.on("exit", () => {
    stop().catch(() => {});
  });

  require("../server");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
