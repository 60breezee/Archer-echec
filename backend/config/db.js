const mongoose = require("mongoose");
const logger = require("../utils/logger");

async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error("MONGODB_URI is missing.");
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  logger.info("MongoDB connected");
}

module.exports = {
  connectDatabase
};
