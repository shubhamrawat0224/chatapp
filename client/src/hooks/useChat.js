import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";

const serverUrl = import.meta.env.VITE_SERVER_URL || "http://localhost:4010";

export default function useChat() {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [myId, setMyId] = useState("");
  const [name, setName] = useState("");
  const [messages, setMessages] = useState([]);
  const [presence, setPresence] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [room, setRoom] = useState("lobby");
  const [activeDM, setActiveDM] = useState(null);
  const [dmConversations, setDmConversations] = useState({});
  const typingTimeout = useRef(null);

  useEffect(() => {
    let uid = localStorage.getItem("userId");
    if (!uid) {
      uid = (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `u_${Date.now()}_${Math.random().toString(36).slice(2)}`);
      localStorage.setItem("userId", uid);
    }
    const s = io(serverUrl, { transports: ["websocket", "polling"], auth: { userId: uid } });
    setSocket(s);
    setMyId(uid);
    s.on("connect", () => {
      setConnected(true);
      s.emit("join", { room }, (res) => {
        if (res?.ok) {
          setMessages(res.messages || []);
        }
      });
    });
    s.on("disconnect", () => {
      setConnected(false);
    });
    s.on("message", (msg) => {
      setMessages((prev) => [...prev, msg]);
    });
    s.on("presence", (list) => {
      setPresence(list || []);
    });
    s.on("typing", (list) => {
      setTypingUsers(list || []);
    });
    s.on("dm_message", (msg) => {
      const peerId = msg.fromId === uid ? msg.toId : msg.fromId;
      setDmConversations((prev) => {
        const conv = prev[peerId] ? [...prev[peerId], msg] : [msg];
        return { ...prev, [peerId]: conv };
      });
    });
    return () => {
      s.close();
    };
  }, [room]);

  const formattedPresence = useMemo(() => {
    const unique = new Map();
    for (const p of presence) {
      unique.set(p.userId, { userId: p.userId, name: p.name });
    }
    return Array.from(unique.values());
  }, [presence]);

  const saveName = () => {
    if (!socket || !name.trim()) return;
    socket.emit("set_nickname", { name: name.trim() }, (res) => {});
  };

  const send = (text, toUserId) => {
    if (!socket || !text.trim()) return;
    const clientMessageId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2);
    if (toUserId) {
      socket.emit("send_dm", { toUserId, text, clientMessageId }, () => {});
    } else {
      socket.emit("send_message", { text, clientMessageId }, () => {});
    }
  };

  const openDM = (userId) => {
    if (userId === myId) return;
    setActiveDM(userId);
    if (!dmConversations[userId] && socket) {
      socket.emit("dm_history", { userId }, (res) => {
        if (res?.ok) {
          setDmConversations((prev) => ({ ...prev, [userId]: res.messages || [] }));
        }
      });
    }
  };

  const backToRoom = () => setActiveDM(null);

  const signalTyping = () => {
    if (!socket || activeDM) return;
    socket.emit("typing", { isTyping: true });
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socket.emit("typing", { isTyping: false });
    }, 1500);
  };

  return {
    socket,
    connected,
    myId,
    name,
    setName,
    saveName,
    messages,
    formattedPresence,
    typingUsers,
    room,
    setRoom,
    send,
    activeDM,
    openDM,
    backToRoom,
    dmConversations,
    signalTyping
  };
}
