import { REDIS_URL } from "../config.js";
import * as mem from "./presence.memory.js";
import * as red from "./presence.redis.js";

const impl = REDIS_URL ? red : mem;

export const joinRoom = impl.joinRoom;
export const leaveRoom = impl.leaveRoom;
export const setTyping = impl.setTyping;
export const presenceList = impl.presenceList;
export const typingNames = impl.typingNames;
