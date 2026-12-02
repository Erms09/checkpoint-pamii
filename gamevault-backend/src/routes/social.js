import { Router } from "express";
import { supabaseAdmin } from "../supabase.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
router.use(authenticate);

router.get("/users/search", async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.status(422).json({ message: "Informe ao menos 2 caracteres." });
    const { data: people, error } = await supabaseAdmin.from("profiles").select("id,username")
      .ilike("username", `%${q}%`).neq("id", req.user.id).limit(20);
    if (error) throw error;
    const ids = (people || []).map((p) => p.id);
    const { data: follows, error: fError } = ids.length
      ? await supabaseAdmin.from("follows").select("followed_id").eq("follower_id", req.user.id).in("followed_id", ids)
      : { data: [], error: null };
    if (fError) throw fError;
    const following = new Set((follows || []).map((x) => x.followed_id));
    res.json((people || []).map((p) => ({ username: p.username, is_following: following.has(p.id) })));
  } catch (error) { next(error); }
});

router.get("/users/:username", async (req, res, next) => {
  try {
    const { data: person, error } = await supabaseAdmin.from("profiles").select("id,username")
      .ilike("username", req.params.username).maybeSingle();
    if (error) throw error;
    if (!person) return res.status(404).json({ message: "Usuário não encontrado." });
    const { data: games, error: gError } = await supabaseAdmin.from("user_games")
      .select("status,rating,play_time_hours,game:games(rawg_id,title,cover_url)")
      .eq("user_id", person.id);
    if (gError) throw gError;
    const { count: followers, error: fe } = await supabaseAdmin.from("follows").select("*", { count: "exact", head: true }).eq("followed_id", person.id);
    const { count: following, error: fie } = await supabaseAdmin.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", person.id);
    if (fe || fie) throw fe || fie;
    const { data: followRow } = await supabaseAdmin.from("follows").select("id")
      .eq("follower_id", req.user.id).eq("followed_id", person.id).maybeSingle();
    const rated = (games || []).filter((g) => g.rating > 0);
    const by_status = {};
    for (const g of games || []) by_status[g.status] = (by_status[g.status] || 0) + 1;
    res.json({
      username: person.username, is_me: person.id === req.user.id,
      total_games: (games || []).length,
      total_hours: Number((games || []).reduce((sum, g) => sum + Number(g.play_time_hours || 0), 0).toFixed(1)),
      average_rating: rated.length ? Number((rated.reduce((sum, g) => sum + g.rating, 0) / rated.length).toFixed(1)) : null,
      by_status,
      top_rated: rated.sort((a, b) => b.rating - a.rating).slice(0, 5).map((g) => ({ ...g.game, rating: g.rating })),
      followers: followers || 0, following: following || 0, is_following: !!followRow
    });
  } catch (error) { next(error); }
});

router.post("/follow/:username", async (req, res, next) => {
  try {
    const { data: target, error } = await supabaseAdmin.from("profiles").select("id")
      .ilike("username", req.params.username).maybeSingle();
    if (error) throw error;
    if (!target) return res.status(404).json({ message: "Usuário não encontrado." });
    if (target.id === req.user.id) return res.status(422).json({ message: "Você não pode seguir a si mesmo." });
    const { error: insertError } = await supabaseAdmin.from("follows")
      .upsert({ follower_id: req.user.id, followed_id: target.id }, { onConflict: "follower_id,followed_id", ignoreDuplicates: true });
    if (insertError) throw insertError;
    res.status(204).end();
  } catch (error) { next(error); }
});

router.delete("/follow/:username", async (req, res, next) => {
  try {
    const { data: target, error } = await supabaseAdmin.from("profiles").select("id")
      .ilike("username", req.params.username).maybeSingle();
    if (error) throw error;
    if (!target) return res.status(404).json({ message: "Usuário não encontrado." });
    const { error: deleteError } = await supabaseAdmin.from("follows")
      .delete().eq("follower_id", req.user.id).eq("followed_id", target.id);
    if (deleteError) throw deleteError;
    res.status(204).end();
  } catch (error) { next(error); }
});

router.get("/feed", async (req, res, next) => {
  try {
    const { data: following, error: fError } = await supabaseAdmin.from("follows")
      .select("followed_id").eq("follower_id", req.user.id);
    if (fError) throw fError;
    const ids = (following || []).map((x) => x.followed_id);
    if (!ids.length) return res.json([]);
    const { data, error } = await supabaseAdmin.from("user_games")
      .select("status,rating,updated_at,game:games(title,cover_url),profile:profiles!user_games_user_id_fkey(username)")
      .in("user_id", ids).order("updated_at", { ascending: false }).limit(30);
    if (error) throw error;
    res.json((data || []).map((x) => ({
      username: x.profile?.username, title: x.game?.title, cover_url: x.game?.cover_url,
      status: x.status, rating: x.rating, updated_at: x.updated_at
    })));
  } catch (error) { next(error); }
});

router.get("/compare/:username", async (req, res, next) => {
  try {
    const { data: other, error } = await supabaseAdmin.from("profiles").select("id")
      .ilike("username", req.params.username).maybeSingle();
    if (error) throw error;
    if (!other) return res.status(404).json({ message: "Usuário não encontrado." });
    const load = async (id) => {
      const result = await supabaseAdmin.from("user_games")
        .select("rating,status,game:games(rawg_id,title)").eq("user_id", id);
      if (result.error) throw result.error;
      return new Map((result.data || []).map((x) => [x.game.rawg_id, x]));
    };
    const mine = await load(req.user.id), theirs = await load(other.id);
    const common = [...mine.keys()].filter((id) => theirs.has(id)).map((id) => ({
      rawg_id: id, title: theirs.get(id).game.title,
      my_rating: mine.get(id).rating, their_rating: theirs.get(id).rating
    }));
    const only = [...theirs.entries()].filter(([id]) => !mine.has(id))
      .map(([id, x]) => ({ rawg_id: id, title: x.game.title, status: x.status }));
    res.json({ common_count: common.length, common: common.slice(0, 20), only_theirs: only.slice(0, 10), their_total: theirs.size });
  } catch (error) { next(error); }
});
export default router;
