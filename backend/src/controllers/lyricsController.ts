import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth.js";
import { composeLyrics, parseLyricsRequest } from "../services/lyricsGenerator.js";

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const hits = new Map<string, number[]>();

const isRateLimited = (userId: string): boolean => {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((timestamp) => now - timestamp < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    hits.set(userId, recent);
    return true;
  }
  recent.push(now);
  hits.set(userId, recent);
  return false;
};

export const generateLyrics = (req: AuthRequest, res: Response): void => {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: "Authentification requise" });
    return;
  }

  if (isRateLimited(userId)) {
    res.status(429).json({ error: "Trop de générations. Réessaie dans une minute." });
    return;
  }

  const parsed = parseLyricsRequest(req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  res.json(composeLyrics(parsed.value));
};
