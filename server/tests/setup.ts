import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll } from "vitest";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET ??= "test-secret-at-least-16-chars";

let memory: MongoMemoryServer | undefined;

beforeAll(async () => {
  // Use MONGO_URL when provided (e.g. a CI service container); otherwise spin up an in-memory server.
  let uri = process.env.MONGO_URL;
  if (!uri) {
    memory = await MongoMemoryServer.create();
    uri = memory.getUri();
  }
  await mongoose.connect(uri, { dbName: `teamspend-test-${process.pid}` });
});

afterEach(async () => {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await memory?.stop();
});
