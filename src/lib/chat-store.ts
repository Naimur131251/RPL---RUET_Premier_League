import type { ChatGroup, ChatMention, ChatMessage } from "./chat-api";

/**
 * Offline layer for group chat (Modification Round 4) — a tiny
 * IndexedDB wrapper, no dependencies.
 *
 * What it gives the chat UI (Coder's requirement: the web app's
 * messages should work offline):
 *   - the group list and each group's recent messages are cached,
 *     so opening a chat with no network still shows the history;
 *   - a message sent offline lands in the OUTBOX (and in the thread
 *     as "pending") and is flushed by the UI when the network
 *     returns; the entry carries the clientId the server dedupes
 *     on, so a flush retry can never post it twice.
 * Everything degrades quietly: if IndexedDB is unavailable
 * (private mode, old browser) the helpers simply no-op / return
 * empty and the chat behaves as online-only.
 */

const DB_NAME = "rpl-chat";
const DB_VERSION = 1;

export interface OutboxEntry {
  clientId: string;
  groupKey: string;
  text: string;
  senderId: string;
  senderName: string | null;
  senderImage: string | null;
  queuedAt: string;
  /**
   * Pack 15 — a queued message keeps its reply target and mentions
   * so the flush sends them and the pending bubble can render the
   * quote/highlights before the server copy exists. The reply name
   * and excerpt here are only the pending render's stand-ins; the
   * server re-snapshots them from the target on send.
   */
  replyToId?: string | null;
  replyToName?: string | null;
  replyToText?: string | null;
  mentions?: ChatMention[];
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("groups")) {
          db.createObjectStore("groups", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains("messages")) {
          const store = db.createObjectStore("messages", { keyPath: "id" });
          store.createIndex("groupKey", "groupKey", { unique: false });
        }
        if (!db.objectStoreNames.contains("outbox")) {
          db.createObjectStore("outbox", { keyPath: "clientId" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function run<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const request = fn(store);
      tx.oncomplete = () =>
        resolve((request as IDBRequest<T> | undefined)?.result ?? null);
      tx.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

// --- group list cache -----------------------------------------------------------

export async function cacheGroups(
  groups: ChatGroup[],
  ownerId: string | null,
): Promise<void> {
  if (!ownerId) return;
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction("groups", "readwrite");
    const store = tx.objectStore("groups");
    store.clear();
    for (const group of groups) {
      store.put({ ...group, cacheOwnerId: ownerId });
    }
  } catch {
    // cache is best-effort only
  }
}

export async function readCachedGroups(
  ownerId: string | null,
): Promise<ChatGroup[]> {
  if (!ownerId) return [];
  const result = await run<ChatGroup[]>("groups", "readonly", (store) =>
    store.getAll(),
  );
  // The cache is account-scoped: a previous account's groups (or an
  // older build's unowned cache) must never flash in this account's
  // list before the server response replaces it.
  const groups = (result ?? []).filter(
    (group) => group.cacheOwnerId === ownerId,
  );
  groups.sort((a, b) => {
    const at = a.lastMessage?.createdAt
      ? new Date(a.lastMessage.createdAt).getTime()
      : 0;
    const bt = b.lastMessage?.createdAt
      ? new Date(b.lastMessage.createdAt).getTime()
      : 0;
    return bt - at;
  });
  return groups;
}

// --- message history cache --------------------------------------------------------

export async function cacheMessages(messages: ChatMessage[]): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction("messages", "readwrite");
    const store = tx.objectStore("messages");
    for (const message of messages) {
      if (!message.pending) store.put(message);
    }
  } catch {
    // cache is best-effort only
  }
}

export async function readCachedMessages(
  groupKey: string,
): Promise<ChatMessage[]> {
  const result = await run<ChatMessage[]>("messages", "readonly", (store) =>
    store.index("groupKey").getAll(groupKey),
  );
  const messages = result ?? [];
  messages.sort((a, b) =>
    String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")),
  );
  return messages;
}

export async function removeCachedMessage(id: string): Promise<void> {
  await run("messages", "readwrite", (store) => store.delete(id));
}

// --- offline outbox ---------------------------------------------------------------

export async function enqueueOutbox(entry: OutboxEntry): Promise<void> {
  await run("outbox", "readwrite", (store) => store.put(entry));
}

export async function listOutbox(): Promise<OutboxEntry[]> {
  const result = await run<OutboxEntry[]>("outbox", "readonly", (store) =>
    store.getAll(),
  );
  const entries = result ?? [];
  entries.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  return entries;
}

export async function removeOutbox(clientId: string): Promise<void> {
  await run("outbox", "readwrite", (store) => store.delete(clientId));
}
