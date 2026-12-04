import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { config } from "./config.js";
import authRoutes from "./routes/auth.js";
import gamesRoutes from "./routes/games.js";
import libraryRoutes from "./routes/library.js";
import loansRoutes from "./routes/loans.js";
import socialRoutes from "./routes/social.js";
import statsRoutes from "./routes/stats.js";
import pricesRoutes from "./routes/prices.js";
import { authenticate } from "./middleware/auth.js";
import { supabaseAdmin } from "./supabase.js";

const app = express();
app.use(cors({ origin: config.corsOrigin === "*" ? true : config.corsOrigin.split(",").map((x) => x.trim()) }));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: false }));

app.get("/health", (_req, res) => res.json({ ok: true, service: "GameVault API" }));

// Frontend (SavePoint) servido pelo próprio backend: abra http://localhost:3333
// e o app usa a API na mesma origem, sem CORS. Deve vir antes das rotas
// autenticadas montadas em "/" (social).
const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../frontend");
app.use(express.static(frontendDir));

app.use("/auth", authRoutes);
app.get("/me", authenticate, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from("profiles")
      .select("id,username,email,created_at").eq("id", req.user.id).single();
    if (error) throw error;
    res.json(data);
  } catch (error) { next(error); }
});
// Compatibilidade com a rota /me do backend anterior.
app.use("/me", authRoutes);
app.use("/games", gamesRoutes);
app.use("/library", libraryRoutes);
app.use("/loans", loansRoutes);
app.use("/", socialRoutes);
app.use("/stats", statsRoutes);
app.use("/prices", pricesRoutes);

app.use((req, res) => res.status(404).json({ message: "Rota não encontrada." }));
app.use((error, _req, res, _next) => {
  console.error(error);
  const status = Number(error.status || 500);
  res.status(status).json({
    message: status >= 500 && status === 500 ? "Erro interno do servidor." : error.message || "Erro na requisição."
  });
});

export default app;
