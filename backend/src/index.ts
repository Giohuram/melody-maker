import cors from "cors";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { config } from "./config/env.js";
import "./config/database.js";
import authRoutes from "./routes/auth.js";
import feedRoutes from "./routes/feed.js";
import lyricsRoutes from "./routes/lyrics.js";
import projectRoutes from "./routes/projects.js";

const app = express();

if (config.nodeEnv === "production" && config.jwtSecret === "melody-maker-dev-secret") {
  console.warn("JWT_SECRET uses the development default. Set a unique secret before exposing this server.");
}

app.use(cors({
  origin: config.frontendUrl,
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/feed", feedRoutes);
app.use("/api/lyrics", lyricsRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Erreur interne" });
});

app.listen(config.port, "0.0.0.0", () => {
  console.log(`Backend server running on http://localhost:${config.port}`);
  console.log(`CORS enabled for: ${config.frontendUrl}`);
  console.log(`Environment: ${config.nodeEnv}`);
});

export default app;
