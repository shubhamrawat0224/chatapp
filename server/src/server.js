import express from "express";
import http from "http";
import cors from "cors";
import { CLIENT_ORIGIN } from "./config.js";

export function createHttpServer() {
  const app = express();
  app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
  app.get("/healthz", (_req, res) => res.json({ status: "ok" }));
  const httpServer = http.createServer(app);
  return { app, httpServer };
}
