import { Router } from "express";
import { generateLyrics } from "../controllers/lyricsController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.post("/generate", authenticate, generateLyrics);

export default router;
