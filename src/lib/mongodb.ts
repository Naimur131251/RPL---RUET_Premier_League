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
      "MONGODB_URI is not set. Copy client/.env.example to client/.env.local and fill it in.",
    );
  }
  const client = new MongoClient(uri, {
    // Serverless guardrails (Vercel): many warm instances share one
    // Atlas cluster, whose free tier caps total connections. A small
    // pool per instance plus closing idle sockets keeps the whole
    // fleet far below that cap — hitting it makes new connections
    // fail, which is what poisons an instance's client for good.
    maxPoolSize: 10,
    maxIdleTimeMS: 60_000,
    serverSelectionTimeoutMS: 30_000,
  });
  return client.connect();
}

export function getMongoClient(): Promise<MongoClient> {
  if (!globalThis._rplMongoClientPromise) {
    const promise = createClientPromise();
    globalThis._rplMongoClientPromise = promise;
    // If the initial connect fails (e.g. a transient outage while this
    // serverless instance is warm), drop the cached promise so the next
    // caller retries with a fresh client instead of re-awaiting the same
    // rejected promise — and its closed topology — forever.
    promise.catch(() => {
      if (globalThis._rplMongoClientPromise === promise) {
        globalThis._rplMongoClientPromise = undefined;
      }
    });
  }
  return globalThis._rplMongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(dbName);
}

export { dbName };
