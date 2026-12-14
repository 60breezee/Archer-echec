process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET_TEST || "test-secret-test-secret-test-secret-123";
process.env.CLIENT_URLS = "http://localhost:5173";

const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server-core");

let mongo = null;

async function startDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}

async function stopDb() {
  await mongoose.disconnect();
  if (mongo) {
    await mongo.stop();
  }
}

async function clearDb() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

let counter = 0;
function uniqueUser(prefix = "joueur") {
  counter += 1;
  const id = prefix + counter + Date.now().toString(36).slice(-4);
  return { username: id.slice(0, 20), email: id + "@exemple.test", password: "motdepasse-solide" };
}

module.exports = { clearDb, startDb, stopDb, uniqueUser };
