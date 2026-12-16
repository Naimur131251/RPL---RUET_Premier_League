import { Db, MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "rpl_db";

/**
 * Native MongoDB driver helper for the Next.js app.
 * Better Auth and the Express server share this same database.
 *
 * ONE MongoClient per serverless container, cached on `globalThis`
 * and shared by Better Auth (lib/auth.ts) and every API route that
 * calls getDb(). On Vercel every route bundle evaluates modules
 * separately, so an uncached client meant a separate connection pool
 * per function; during a deploy, old and new instances together
 * could exhaust the Atlas connection cap.
 *
 * Recovery (2026-12-16 live incident): when a warm instance's FIRST
 * operation happens while Atlas is unreachable (cluster paused,
 * network access list, connection cap), the driver's initial
 * connect fails and that client's topology closes PERMANENTLY —
 * every later operation on it throws MongoTopologyClosedError
 * ("Topology is closed"), poisoning the instance until Vercel
 * recycles it. Dashboard pages died with Better Auth
 * INTERNAL_SERVER_ERROR while public pages stayed fine. So a
 * client whose topology closes is dropped from the cache
 * immediately, and the next caller transparently gets a fresh
 * client: one request may fail during an outage, but the instance
 * heals itself as soon as Atlas is reachable again.
 *
 * If MONGODB_URI is missing, getDb()/getMongoClient() throw a clear,
 * catchable error instead of crashing the app at import time.
 */
declare global {
  var _rplMongoClient: MongoClient | undefined;
  var _rplMongoConnectPromise: Promise<MongoClient> | undefined;
}

function forgetClient(client: MongoClient) {
  if (globalThis._rplMongoClient === client) {
    globalThis._rplMongoClient = undefined;
    globalThis._rplMongoConnectPromise = undefined;
  }
}

function createClient(): MongoClient {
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
    // fail, which is what poisons an instance's client.
    maxPoolSize: 10,
    maxIdleTimeMS: 60_000,
    // 10s, not the 30s default: during an Atlas outage a request
    // should fail fast (and trigger the fresh-client recovery
    // above) instead of hanging a dashboard page for half a minute.
    serverSelectionTimeoutMS: 10_000,
  });
  // The self-healing hook: a closed topology can never serve
  // another operation, so evict this client from the cache the
  // moment it closes. The next caller creates a fresh one.
  client.once("topologyClosed", () => forgetClient(client));
  return client;
}

/**
 * The shared client, created synchronously (it connects lazily on
 * first use — calling this never opens a connection). Better Auth
 * needs a concrete Db at construction time, so lib/auth.ts builds
 * its adapter on top of this; API routes should prefer getDb().
 */
export function getOrCreateMongoClient(): MongoClient {
  if (!globalThis._rplMongoClient) {
    globalThis._rplMongoClient = createClient();
  }
  return globalThis._rplMongoClient;
}

export function getMongoClient(): Promise<MongoClient> {
  if (!globalThis._rplMongoConnectPromise) {
    const client = getOrCreateMongoClient();
    const promise = client.connect();
    globalThis._rplMongoConnectPromise = promise;
    // If the initial connect fails (e.g. Atlas unreachable while
    // this serverless instance is warm), drop the cached client so
    // the next caller retries with a fresh one instead of
    // re-awaiting the same rejected promise — and its closed
    // topology — forever.
    promise.catch(() => forgetClient(client));
  }
  return globalThis._rplMongoConnectPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(dbName);
}

export { dbName };
