import { Server } from "socket.io";
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";
import { CLIENT_ORIGIN, REDIS_URL } from "../config.js";

export async function createIo(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: CLIENT_ORIGIN,
      methods: ["GET", "POST"]
    }
  });

  if (REDIS_URL) {
    const pub = createClient({ url: REDIS_URL });
    const sub = pub.duplicate();
    await pub.connect();
    await sub.connect();
    io.adapter(createAdapter(pub, sub));
  }

  return io;
}
