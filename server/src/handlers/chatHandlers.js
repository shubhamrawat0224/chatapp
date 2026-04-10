import { nanoid } from "nanoid";
import { upsertUser, updateUserName, upsertRoom, insertGroupMessage, getGroupMessages, insertDmMessage, getDmMessages } from "../db.js";
import { joinRoom as presenceJoin, leaveRoom as presenceLeave, presenceList, setTyping, typingNames } from "../services/presence.js";

export function registerChatHandlers(io) {
  io.on("connection", async (socket) => {
    const userId = typeof socket.handshake.auth?.userId === "string" && socket.handshake.auth.userId.trim() ? socket.handshake.auth.userId.trim() : nanoid(12);
    const user = await upsertUser(userId);
    socket.data.userId = user.id;
    socket.data.name = user.name;
    socket.data.currentRoom = null;
    socket.data.seenClientIds = new Set();
    socket.join(`user:${socket.data.userId}`);

    socket.on("set_nickname", async (payload, cb) => {
      const name = typeof payload?.name === "string" ? payload.name.trim().slice(0, 32) : null;
      if (!name) {
        if (cb) cb({ ok: false, error: "invalid_name" });
        return;
      }
      socket.data.name = name;
      await updateUserName(socket.data.userId, name);
      const roomName = socket.data.currentRoom;
      if (roomName) {
        presenceJoin(roomName, socket.id, { userId: socket.data.userId, name });
        io.to(roomName).emit("presence", presenceList(roomName));
      }
      if (cb) cb({ ok: true, name });
    });

    socket.on("join", async (payload, cb) => {
      const roomName = typeof payload?.room === "string" ? payload.room.trim().slice(0, 32) : "lobby";
      const previous = socket.data.currentRoom;
      if (previous) {
        presenceLeave(previous, socket.id, socket.data.userId);
        io.to(previous).emit("presence", presenceList(previous));
        socket.leave(previous);
      }
      socket.join(roomName);
      socket.data.currentRoom = roomName;
      presenceJoin(roomName, socket.id, { userId: socket.data.userId, name: socket.data.name });
      io.to(roomName).emit("presence", presenceList(roomName));
      await upsertRoom(roomName, "group");
      const history = await getGroupMessages(roomName, 50);
      if (cb) cb({ ok: true, room: roomName, messages: history });
    });

    socket.on("typing", (payload) => {
      const roomName = socket.data.currentRoom;
      if (!roomName) return;
      const isTyping = !!payload?.isTyping;
      setTyping(roomName, socket.data.userId, isTyping);
      const names = typingNames(roomName, socket.data.userId);
      socket.to(roomName).emit("typing", names);
    });

    socket.on("send_message", async (payload, cb) => {
      const roomName = socket.data.currentRoom;
      if (!roomName) {
        if (cb) cb({ ok: false, error: "no_room" });
        return;
      }
      const text = typeof payload?.text === "string" ? payload.text.slice(0, 1000) : "";
      if (!text.trim()) {
        if (cb) cb({ ok: false, error: "empty" });
        return;
      }
      const clientMessageId = typeof payload?.clientMessageId === "string" ? payload.clientMessageId : null;
      if (clientMessageId && socket.data.seenClientIds.has(clientMessageId)) {
        if (cb) cb({ ok: true, dedup: true });
        return;
      }
      if (clientMessageId) socket.data.seenClientIds.add(clientMessageId);
      if (socket.data.seenClientIds.size > 200) {
        const first = socket.data.seenClientIds.values().next().value;
        socket.data.seenClientIds.delete(first);
      }
      const msg = await insertGroupMessage(roomName, socket.data.userId, socket.data.name, text);
      io.to(roomName).emit("message", msg);
      if (cb) cb({ ok: true, id: msg.id });
    });

    socket.on("dm_history", async (payload, cb) => {
      const otherId = typeof payload?.userId === "string" ? payload.userId.trim() : null;
      if (!otherId) {
        if (cb) cb({ ok: false, error: "invalid_user" });
        return;
      }
      const history = await getDmMessages(socket.data.userId, otherId, 50);
      if (cb) cb({ ok: true, messages: history });
    });

    socket.on("send_dm", async (payload, cb) => {
      const toId = typeof payload?.toUserId === "string" ? payload.toUserId.trim() : null;
      const text = typeof payload?.text === "string" ? payload.text.slice(0, 1000) : "";
      if (!toId || !text.trim()) {
        if (cb) cb({ ok: false, error: "invalid" });
        return;
      }
      const clientMessageId = typeof payload?.clientMessageId === "string" ? payload.clientMessageId : null;
      if (clientMessageId && socket.data.seenClientIds.has(clientMessageId)) {
        if (cb) cb({ ok: true, dedup: true });
        return;
      }
      if (clientMessageId) socket.data.seenClientIds.add(clientMessageId);
      if (socket.data.seenClientIds.size > 200) {
        const first = socket.data.seenClientIds.values().next().value;
        socket.data.seenClientIds.delete(first);
      }
      const msg = await insertDmMessage(socket.data.userId, socket.data.name, toId, text);
      io.to(`user:${socket.data.userId}`).emit("dm_message", msg);
      io.to(`user:${toId}`).emit("dm_message", msg);
      if (cb) cb({ ok: true, id: msg.id });
    });

    socket.on("disconnect", () => {
      const roomName = socket.data.currentRoom;
      if (!roomName) return;
      presenceLeave(roomName, socket.id, socket.data.userId);
      io.to(roomName).emit("presence", presenceList(roomName));
    });
  });
}
