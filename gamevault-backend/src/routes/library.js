import { Router } from "express";
import { supabaseAdmin } from "../supabase.js";
import { authenticate } from "../middleware/auth.js";
import { addGameSchema, syncSchema, updateGameSchema } from "../utils/validation.js";
import { rawg, simplifyRawgGame } from "../services/rawg.js";

const router = Router();
router.use(authenticate);

async function getGame(rawgId) {
  let { data: game, error } = await supabaseAdmin.from("games").select("*").eq("rawg_id", rawgId).maybeSingle();
  if (error) throw error;
  if (!game) {
    const detail = await rawg(`/games/${rawgId}`);
    const payload = simplifyRawgGame(detail);
    const inserted = await supabaseAdmin.from("games").upsert(payload, { onConflict: "rawg_id" }).select().single();
    if (inserted.error) throw inserted.error;
    game = inserted.data;
  }
  return game;
}

async function libraryRows(userId, filters = {}) {
  let query = supabaseAdmin.from("user_games")
    .select("status,rating,play_time_hours,owned_platform,game:games(rawg_id,title,cover_url,platforms,released)")
    .eq("user_id", userId).order("updated_at", { ascending: false });
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.q) query = query.ilike("game.title", `%${filters.q}%`);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map((row) => ({
    ...row.game,
    status: row.status,
    rating: row.rating,
    play_time_hours: Number(row.play_time_hours || 0),
    owned_platform: row.owned_platform
  }));
}

router.get("/", async (req, res, next) => {
  try { res.json(await libraryRows(req.user.id, { status: req.query.status, q: req.query.q })); }
  catch (error) { next(error); }
});

router.post("/", async (req, res, next) => {
  try {
    const parsed = addGameSchema.safeParse(req.body);
    if (!parsed.success) return res.status(422).json({ message: "Dados inválidos.", errors: parsed.error.flatten() });
    const game = await getGame(parsed.data.rawg_id);
    const { data: existing, error: findError } = await supabaseAdmin.from("user_games")
      .select("id").eq("user_id", req.user.id).eq("game_id", game.id).maybeSingle();
    if (findError) throw findError;
    if (existing) return res.status(409).json({ message: "Este jogo já está na sua biblioteca." });

    const { data, error } = await supabaseAdmin.from("user_games").insert({
      user_id: req.user.id, game_id: game.id,
      status: parsed.data.status, owned_platform: parsed.data.owned_platform || null
    }).select("status,rating,play_time_hours,owned_platform,game:games(rawg_id,title,cover_url,platforms,released)").single();
    if (error) throw error;
    res.status(201).json({ ...data.game, status: data.status, rating: data.rating, play_time_hours: data.play_time_hours, owned_platform: data.owned_platform });
  } catch (error) { next(error); }
});

router.patch("/:rawg_id", async (req, res, next) => {
  try {
    const rawgId = Number(req.params.rawg_id);
    const parsed = updateGameSchema.safeParse(req.body);
    if (!Number.isInteger(rawgId) || !parsed.success) return res.status(422).json({ message: "Dados inválidos.", errors: parsed.success ? undefined : parsed.error.flatten() });
    const { data: game, error: gameError } = await supabaseAdmin.from("games").select("id").eq("rawg_id", rawgId).single();
    if (gameError || !game) return res.status(404).json({ message: "Jogo não encontrado." });
    const { data, error } = await supabaseAdmin.from("user_games").update(parsed.data)
      .eq("user_id", req.user.id).eq("game_id", game.id)
      .select("status,rating,play_time_hours,owned_platform,game:games(rawg_id,title,cover_url,platforms,released)").maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: "Jogo não está na sua biblioteca." });
    res.json({ ...data.game, status: data.status, rating: data.rating, play_time_hours: data.play_time_hours, owned_platform: data.owned_platform });
  } catch (error) { next(error); }
});

router.delete("/:rawg_id", async (req, res, next) => {
  try {
    const rawgId = Number(req.params.rawg_id);
    const { data: game } = await supabaseAdmin.from("games").select("id").eq("rawg_id", rawgId).maybeSingle();
    if (!game) return res.status(404).json({ message: "Jogo não encontrado." });
    const { data, error } = await supabaseAdmin.from("user_games").delete()
      .eq("user_id", req.user.id).eq("game_id", game.id).select("id");
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ message: "Jogo não está na sua biblioteca." });
    res.status(204).end();
  } catch (error) { next(error); }
});

router.post("/sync", async (req, res, next) => {
  try {
    const parsed = syncSchema.safeParse(req.body);
    if (!parsed.success) return res.status(422).json({ message: "Dados inválidos.", errors: parsed.error.flatten() });
    for (const item of parsed.data.games) {
      const { data: game, error: gameError } = await supabaseAdmin.from("games").upsert({
        rawg_id: item.rawg_id, title: item.title, cover_url: item.cover_url || null, platforms: item.platforms || []
      }, { onConflict: "rawg_id" }).select("id").single();
      if (gameError) throw gameError;
      const { error } = await supabaseAdmin.from("user_games").upsert({
        user_id: req.user.id, game_id: game.id, status: item.status,
        rating: item.rating, play_time_hours: item.play_time_hours,
        owned_platform: item.owned_platform || null
      }, { onConflict: "user_id,game_id" });
      if (error) throw error;
    }
    res.json({ synced: parsed.data.games.length });
  } catch (error) { next(error); }
});

export default router;
