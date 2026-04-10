import dotenv from "dotenv";
dotenv.config();
export const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
export const PORT = process.env.PORT || 4010;
export const REDIS_URL = process.env.REDIS_URL || "";
export const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017";
export const MONGO_DB_NAME = process.env.MONGO_DB_NAME || "radius_chat";
export const MONGO_DEV_FALLBACK = process.env.MONGO_DEV_FALLBACK !== "false";
