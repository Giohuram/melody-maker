import dotenv from "dotenv";
dotenv.config();

const normalizeFrontendUrl = (value: string): string => {
  const trimmed = value.trim().replace(/\/$/, "");
  if (!trimmed) return "http://localhost:8080";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

export const config = {
  port: parseInt(process.env.PORT || "3001", 10),
  jwtSecret: process.env.JWT_SECRET || "melody-maker-dev-secret",
  nodeEnv: process.env.NODE_ENV || "development",
  frontendUrl: normalizeFrontendUrl(process.env.FRONTEND_URL || "http://localhost:8080"),
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
};
