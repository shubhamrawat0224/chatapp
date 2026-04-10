const rooms = new Map();

function getOrCreateRoom(name) {
  if (!rooms.has(name)) {
    rooms.set(name, { users: new Map(), typing: new Set() });
  }
  return rooms.get(name);
}

export function joinRoom(roomName, socketId, user) {
  const room = getOrCreateRoom(roomName);
  room.users.set(socketId, user);
  return presenceList(roomName);
}

export function leaveRoom(roomName, socketId, userId) {
  const room = getOrCreateRoom(roomName);
  const u = room.users.get(socketId);
  room.users.delete(socketId);
  if (u) room.typing.delete(u.userId);
  if (userId) room.typing.delete(userId);
  return presenceList(roomName);
}

export function setTyping(roomName, userId, isTyping) {
  const room = getOrCreateRoom(roomName);
  if (isTyping) room.typing.add(userId);
  else room.typing.delete(userId);
  return Array.from(room.typing);
}

export function presenceList(roomName) {
  const room = getOrCreateRoom(roomName);
  const uniq = new Map();
  for (const u of room.users.values()) {
    uniq.set(u.userId, u);
  }
  return Array.from(uniq.values());
}

export function typingNames(roomName, excludeUserId) {
  const room = getOrCreateRoom(roomName);
  const names = Array.from(room.typing)
    .filter(id => id !== excludeUserId)
    .map(id => {
      for (const u of room.users.values()) {
        if (u.userId === id) return u.name;
      }
      return null;
    })
    .filter(Boolean)
    .slice(0, 3);
  return names;
}
