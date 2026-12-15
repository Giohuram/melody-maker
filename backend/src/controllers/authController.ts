import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { config } from "../config/env.js";
import type { AuthRequest } from "../middleware/auth.js";
import { createUser, findUserByEmail, findUserByGoogleId, findUserById, linkGoogleAccount } from "../models/User.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const generateToken = (userId: string): string =>
  jwt.sign({ userId }, config.jwtSecret, { expiresIn: "7d" });

const googleClient = new OAuth2Client(config.googleClientId || undefined);

const publicUser = (user: { id: string; name: string; email: string; avatar: string; verified: boolean }) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  avatar: user.avatar,
  verified: user.verified,
});

const normalizeEmail = (value: unknown): string =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

export const signup = async (req: Request, res: Response): Promise<void> => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!name || !email || !password) {
      res.status(400).json({ error: "Le nom, l'email et le mot de passe sont requis" });
      return;
    }
    if (name.length > 80) {
      res.status(400).json({ error: "Le nom est trop long" });
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      res.status(400).json({ error: "Email invalide" });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: "Le mot de passe doit faire entre 8 et 128 caractères" });
      return;
    }

    if (findUserByEmail(email)) {
      res.status(409).json({ error: "Cet email est déjà utilisé" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = createUser({
      id: uuidv4(),
      name,
      email,
      passwordHash,
      avatar: name.charAt(0).toUpperCase(),
    });

    res.status(201).json({ token: generateToken(user.id), user: publicUser(user) });
  } catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({ error: "Erreur interne" });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      res.status(400).json({ error: "L'email et le mot de passe sont requis" });
      return;
    }

    const user = findUserByEmail(email);
    if (!user?.passwordHash) {
      res.status(401).json({ error: "Email ou mot de passe incorrect" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Email ou mot de passe incorrect" });
      return;
    }

    res.json({ token: generateToken(user.id), user: publicUser(user) });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Erreur interne" });
  }
};

export const googleAuth = async (req: Request, res: Response): Promise<void> => {
  try {
    const googleToken = typeof req.body?.token === "string" ? req.body.token : "";
    if (!googleToken) {
      res.status(400).json({ error: "Jeton Google requis" });
      return;
    }
    if (!config.googleClientId) {
      res.status(503).json({ error: "Connexion Google non configurée" });
      return;
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: googleToken,
      audience: config.googleClientId,
    });

    const payload = ticket.getPayload();
    if (!payload?.email || !payload.sub) {
      res.status(400).json({ error: "Jeton Google invalide" });
      return;
    }

    const email = payload.email.trim().toLowerCase();
    const googleId = payload.sub;
    const name = payload.name?.trim() || email.split("@")[0] || "Artiste";

    let user = findUserByGoogleId(googleId);
    let isNewUser = false;

    if (!user) {
      user = findUserByEmail(email);
      if (!user) {
        isNewUser = true;
        user = createUser({
          id: uuidv4(),
          name,
          email,
          passwordHash: await bcrypt.hash(uuidv4(), 10),
          googleId,
          avatar: name.charAt(0).toUpperCase(),
          verified: true,
        });
      } else if (user.googleId && user.googleId !== googleId) {
        res.status(409).json({ error: "Ce compte est déjà lié à un autre profil Google" });
        return;
      } else if (!user.googleId) {
        linkGoogleAccount(user.id, googleId);
        user = findUserById(user.id) ?? user;
      }
    }

    res.json({
      token: generateToken(user.id),
      user: publicUser(user),
      isNewUser,
    });
  } catch (error) {
    console.error("Google auth error:", error);
    res.status(401).json({ error: "Authentification Google impossible" });
  }
};

export const getMe = (req: AuthRequest, res: Response): void => {
  const user = req.userId ? findUserById(req.userId) : undefined;
  if (!user) {
    res.status(404).json({ error: "Utilisateur introuvable" });
    return;
  }
  res.json({ user: publicUser(user) });
};
