import dotenv from "dotenv";
import { PORT } from "./config.js";
import { createHttpServer } from "./server.js";
import { createIo } from "./realtime/socket.js";
import { registerChatHandlers } from "./handlers/chatHandlers.js";

dotenv.config();

const { httpServer } = createHttpServer();
const setup = async () => {
  const io = await createIo(httpServer);
  registerChatHandlers(io);
  httpServer.listen(PORT, () => {
    console.log(`chat server listening on http://localhost:${PORT}`);
  });
};
setup();
