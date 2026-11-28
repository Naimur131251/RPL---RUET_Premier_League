import { Db, MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "rpl_db";

/**
 * Native MongoDB driver helper for the Next.js app.
 * Better Auth and the Express server share this same database.
 *
 * The client is created lazily and cached on `globalThis` so Next.js
 * hot-reloads in development do not open a new connection per reload.
 * If MONGODB_URI is missing, getDb()/getMongoClient() throw a clear,
 * catchable error instead of crashing the app at import time.
 */
declare global {
  var _rplMongoClientPromise: Promise<MongoClient> | undefined;
}

function createClientPromise(): Promise<MongoClient> {
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Copy client/.env.example to client/.env.local and fill it in."
    );
  }
  const client = new MongoClient(uri);
  return client.connect();
}

export function getMongoClient(): Promise<MongoClient> {
  if (!globalThis._rplMongoClientPromise) {
    globalThis._rplMongoClientPromise = createClientPromise();
  }
  return globalThis._rplMongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(dbName);
}

export { dbName };
