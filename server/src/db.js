import { MongoClient } from "mongodb";
import { nanoid } from "nanoid";

const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017";
const DB_NAME = process.env.MONGO_DB_NAME || "radius_chat";
const DEV_MEMORY_FALLBACK = process.env.MONGO_DEV_FALLBACK !== "false";

let client;
let db;
let usersCol;
let roomsCol;
let messagesCol;
let ready = false;
let useMemory = false;

const mem = {
  users: new Map(),
  rooms: new Map(),
  messages: [] // {id, room, type, senderId, senderName, text, ts, participants?}
};

async function init() {
  if (ready) return;
  try {
    client = new MongoClient(MONGO_URL);
    await client.connect();
    db = client.db(DB_NAME);
    usersCol = db.collection("users");
    roomsCol = db.collection("rooms");
    messagesCol = db.collection("messages");
    await usersCol.createIndex({ _id: 1 });
    await roomsCol.createIndex({ name: 1 }, { unique: true });
    await messagesCol.createIndex({ room: 1, ts: 1 });
    ready = true;
  } catch (e) {
    if (!DEV_MEMORY_FALLBACK) {
      throw e;
    }
    useMemory = true;
    ready = true;
  }
}

function now() {
  return Date.now();
}

export async function upsertUser(id, name) {
  await init();
  if (useMemory) {
    const existing = mem.users.get(id);
    if (existing) {
      const n = name ?? existing.name;
      mem.users.set(id, { id, name: n, updatedAt: now(), lastSeenAt: now() });
      return { id, name: n };
    } else {
      const user = { id, name: name ?? `Guest-${nanoid(6)}` };
      mem.users.set(id, user);
      return user;
    }
  }
  const existing = await usersCol.findOne({ _id: id });
  if (existing) {
    const n = name ?? existing.name;
    await usersCol.updateOne({ _id: id }, { $set: { name: n, updatedAt: now(), lastSeenAt: now() } });
    return { id, name: n };
  } else {
    const n = name ?? `Guest-${nanoid(6)}`;
    await usersCol.insertOne({ _id: id, name: n, createdAt: now(), updatedAt: now(), lastSeenAt: now() });
    return { id, name: n };
  }
}

export async function updateUserName(id, name) {
  await init();
  if (useMemory) {
    const u = mem.users.get(id);
    if (u) mem.users.set(id, { ...u, name, updatedAt: now() });
    return;
  }
  await usersCol.updateOne({ _id: id }, { $set: { name, updatedAt: now() } }, { upsert: true });
}

export async function getUser(id) {
  await init();
  if (useMemory) return mem.users.get(id);
  const u = await usersCol.findOne({ _id: id });
  return u && { id: u._id, name: u.name };
}

export async function upsertRoom(name, type = "group") {
  await init();
  if (useMemory) {
    let r = mem.rooms.get(name);
    if (!r) {
      r = { id: nanoid(12), name, type, createdAt: now() };
      mem.rooms.set(name, r);
    }
    return r;
  }
  const res = await roomsCol.findOneAndUpdate(
    { name },
    { $setOnInsert: { id: nanoid(12), type, createdAt: now() } },
    { upsert: true, returnDocument: "after" }
  );
  return { id: res.value.id, name: res.value.name, type: res.value.type };
}

export async function insertGroupMessage(roomName, senderId, senderName, text) {
  await init();
  const id = nanoid(12);
  const ts = now();
  if (useMemory) {
    mem.messages.push({ id, room: roomName, type: "group", senderId, senderName, text, ts });
  } else {
    await messagesCol.insertOne({ _id: id, room: roomName, type: "group", senderId, senderName, text, ts });
  }
  return { id, room: roomName, type: "group", userId: senderId, name: senderName, text, ts };
}

export async function getGroupMessages(roomName, limit = 50) {
  await init();
  if (useMemory) {
    const rows = mem.messages.filter(m => m.type === "group" && m.room === roomName).sort((a, b) => a.ts - b.ts).slice(-limit);
    return rows.map(r => ({ id: r.id, userId: r.senderId, name: r.senderName, text: r.text, ts: r.ts }));
  }
  const rows = await messagesCol.find({ room: roomName, type: "group" }).sort({ ts: 1 }).limit(limit).toArray();
  return rows.map(r => ({ id: r._id, userId: r.senderId, name: r.senderName, text: r.text, ts: r.ts }));
}

function dmKey(u1, u2) {
  return [u1, u2].sort().join(":");
}

export async function insertDmMessage(fromId, fromName, toId, text) {
  await init();
  const key = dmKey(fromId, toId);
  const id = nanoid(12);
  const ts = now();
  if (useMemory) {
    mem.messages.push({ id, room: key, type: "dm", senderId: fromId, senderName: fromName, text, ts, participants: [fromId, toId] });
  } else {
    await messagesCol.insertOne({ _id: id, room: key, type: "dm", senderId: fromId, senderName: fromName, text, ts, participants: [fromId, toId] });
  }
  return { id, room: key, type: "dm", fromId, toId, userId: fromId, name: fromName, text, ts };
}

export async function getDmMessages(a, b, limit = 50) {
  await init();
  const key = dmKey(a, b);
  if (useMemory) {
    const rows = mem.messages.filter(m => m.type === "dm" && m.room === key).sort((a, b) => a.ts - b.ts).slice(-limit);
    return rows.map(r => ({ id: r.id, userId: r.senderId, name: r.senderName, text: r.text, ts: r.ts, peer: key }));
  }
  const rows = await messagesCol.find({ room: key, type: "dm" }).sort({ ts: 1 }).limit(limit).toArray();
  return rows.map(r => ({ id: r._id, userId: r.senderId, name: r.senderName, text: r.text, ts: r.ts, peer: r.room }));
}
