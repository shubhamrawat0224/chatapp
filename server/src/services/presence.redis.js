import { createClient } from "redis";
import { REDIS_URL } from "../config.js";

let client;
async function getClient() {
  if (!client) {
    client = createClient({ url: REDIS_URL });
    client.on("error", () => { });
    await client.connect();
  }
  return client;
}

function keys(room) {
  return {
    members: `room:${room}:members`,
    counts: `room:${room}:counts`,
    typing: `room:${room}:typing`,
    typingTs: `room:${room}:typing:ts`,
    userNames: `users:names`
  };
}

export async function joinRoom(roomName, socketId, user) {
  const c = await getClient();
  const k = keys(roomName);
  const multi = c.multi();
  multi.hIncrBy(k.counts, user.userId, 1);
  multi.hSet(k.userNames, user.userId, user.name);
  multi.sAdd(k.members, user.userId);
  multi.pExpire(k.counts, 24 * 60 * 60 * 1000);
  multi.pExpire(k.members, 24 * 60 * 60 * 1000);
  multi.pExpire(k.userNames, 24 * 60 * 60 * 1000);
  await multi.exec();
  return await presenceList(roomName);
}

export async function leaveRoom(roomName, socketId, userId) {
  const c = await getClient();
  const k = keys(roomName);
  if (userId) {
    const newCount = await c.hIncrBy(k.counts, userId, -1);
    if (newCount <= 0) {
      await c.multi()
        .hDel(k.counts, userId)
        .sRem(k.members, userId)
        .sRem(k.typing, userId)
        .hDel(k.typingTs, userId)
        .exec();
    }
  }
  return await presenceList(roomName);
}

export async function presenceList(roomName) {
  const c = await getClient();
  const k = keys(roomName);
  const ids = await c.sMembers(k.members);
  if (!ids || ids.length === 0) return [];
  const names = await c.hMGet(k.userNames, ids);
  const arr = [];
  for (let i = 0; i < ids.length; i++) {
    const name = names[i] || ids[i];
    arr.push({ userId: ids[i], name });
  }
  return arr;
}

export async function setTyping(roomName, userId, isTyping) {
  const c = await getClient();
  const k = keys(roomName);
  const now = Date.now();
  if (isTyping) {
    await c.multi().sAdd(k.typing, userId).hSet(k.typingTs, userId, now).pExpire(k.typingTs, 10000).pExpire(k.typing, 10000).exec();
  } else {
    await c.multi().sRem(k.typing, userId).hDel(k.typingTs, userId).exec();
  }
  return await typingNames(roomName, userId);
}

export async function typingNames(roomName, excludeUserId) {
  const c = await getClient();
  const k = keys(roomName);
  const ids = await c.sMembers(k.typing);
  if (!ids || ids.length === 0) return [];
  const tsArr = await c.hMGet(k.typingTs, ids);
  const now = Date.now();
  const aliveIds = [];
  for (let i = 0; i < ids.length; i++) {
    const ts = Number(tsArr[i] || 0);
    if (ids[i] !== excludeUserId && now - ts <= 3000) aliveIds.push(ids[i]);
  }
  if (aliveIds.length === 0) return [];
  const names = await c.hMGet(keys(roomName).userNames, aliveIds);
  const out = [];
  for (let i = 0; i < aliveIds.length; i++) {
    out.push(names[i] || aliveIds[i]);
  }
  return out.slice(0, 3);
}
