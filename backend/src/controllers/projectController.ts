import type { Response } from "express";
import { v4 as uuidv4 } from "uuid";
import type { AuthRequest } from "../middleware/auth.js";
import { deleteProjectById, findProjectById, findProjectsByUser, insertProject, updateProjectById } from "../models/Project.js";

const FORMATS = new Set(["tiktok", "youtube", "youtube-full", "instagram", "shorts"]);
const STATUSES = new Set(["draft", "processing", "completed", "failed"]);

const asTrimmed = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
};

const asLyrics = (value: unknown): string[] | null => {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 400) return null;
  const lines: string[] = [];
  for (const line of value) {
    if (typeof line !== "string") return null;
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.length > 240) return null;
    lines.push(trimmed);
  }
  return lines;
};

const asStyle = (value: unknown): Record<string, unknown> | undefined => {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value as Record<string, unknown>;
};

const defaultStyle = {
  template: "neon",
  fontStyle: "montserrat",
  textPosition: "center",
  transition: "fade",
  showProgress: true,
  karaoke: false,
};

export const getProjects = (req: AuthRequest, res: Response): void => {
  res.json({ projects: findProjectsByUser(req.userId!) });
};

export const getProject = (req: AuthRequest, res: Response): void => {
  const project = findProjectById(req.params.id as string);
  if (!project || project.userId !== req.userId) {
    res.status(404).json({ error: "Projet introuvable" });
    return;
  }
  res.json({ project });
};

export const createProject = (req: AuthRequest, res: Response): void => {
  const title = asTrimmed(req.body?.title, 120);
  const artist = asTrimmed(req.body?.artist, 120);
  if (!title || !artist) {
    res.status(400).json({ error: "Le titre et l'artiste sont requis" });
    return;
  }

  const format = typeof req.body?.format === "string" ? req.body.format : "tiktok";
  if (!FORMATS.has(format)) {
    res.status(400).json({ error: "Format vidéo invalide" });
    return;
  }

  const lyrics = asLyrics(req.body?.lyrics);
  if (!lyrics) {
    res.status(400).json({ error: "Paroles invalides" });
    return;
  }

  const style = asStyle(req.body?.style) ?? defaultStyle;
  const duration = typeof req.body?.duration === "string" && req.body.duration.trim().length <= 20
    ? req.body.duration.trim()
    : "0:00";

  const project = insertProject({
    id: uuidv4(),
    userId: req.userId!,
    title,
    artist,
    format,
    duration,
    lyrics,
    style,
  });

  res.status(201).json({ project });
};

export const updateProject = (req: AuthRequest, res: Response): void => {
  const body = req.body ?? {};
  if (body.format !== undefined && (typeof body.format !== "string" || !FORMATS.has(body.format))) {
    res.status(400).json({ error: "Format vidéo invalide" });
    return;
  }
  if (body.status !== undefined && (typeof body.status !== "string" || !STATUSES.has(body.status))) {
    res.status(400).json({ error: "Statut invalide" });
    return;
  }
  if (body.title !== undefined && !asTrimmed(body.title, 120)) {
    res.status(400).json({ error: "Titre invalide" });
    return;
  }
  if (body.artist !== undefined && !asTrimmed(body.artist, 120)) {
    res.status(400).json({ error: "Artiste invalide" });
    return;
  }
  if (body.lyrics !== undefined && !asLyrics(body.lyrics)) {
    res.status(400).json({ error: "Paroles invalides" });
    return;
  }
  if (body.style !== undefined && !asStyle(body.style)) {
    res.status(400).json({ error: "Style invalide" });
    return;
  }

  const updated = updateProjectById(req.params.id as string, req.userId!, body);
  if (!updated) {
    res.status(404).json({ error: "Projet introuvable" });
    return;
  }
  res.json({ project: updated });
};

export const deleteProject = (req: AuthRequest, res: Response): void => {
  const deleted = deleteProjectById(req.params.id as string, req.userId!);
  if (!deleted) {
    res.status(404).json({ error: "Projet introuvable" });
    return;
  }
  res.json({ message: "Projet supprimé" });
};

export const getStats = (req: AuthRequest, res: Response): void => {
  const userProjects = findProjectsByUser(req.userId!);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  res.json({
    stats: {
      totalProjects: userProjects.length,
      completedVideos: userProjects.filter((project) => project.status === "completed").length,
      creditsRemaining: 10,
      thisMonth: userProjects.filter((project) => new Date(project.createdAt) >= monthStart).length,
    },
  });
};
