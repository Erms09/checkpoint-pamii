import { Router } from "express";
import { supabaseAdmin } from "../supabase.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
router.get("/", authenticate, async (req, res, next) => {
  try {
    const { data: games, error } = await supabaseAdmin.from("user_games")
      .select("status,rating,play_time_hours").eq("user_id", req.user.id);
    if (error) throw error;
    const { data: loans, error: loanError } = await supabaseAdmin.from("loans")
      .select("due_date,returned_at").eq("user_id", req.user.id).is("returned_at", null);
    if (loanError) throw loanError;
    const by_status = {};
    for (const g of games || []) by_status[g.status] = (by_status[g.status] || 0) + 1;
    const rated = (games || []).filter((g) => g.rating > 0);
    const today = new Date().toISOString().slice(0, 10);
    res.json({
      total_games: (games || []).length, by_status,
      total_hours: Number((games || []).reduce((sum, g) => sum + Number(g.play_time_hours || 0), 0).toFixed(1)),
      average_rating: rated.length ? Number((rated.reduce((sum, g) => sum + g.rating, 0) / rated.length).toFixed(1)) : null,
      active_loans: (loans || []).length,
      overdue_loans: (loans || []).filter((l) => l.due_date && l.due_date < today).length
    });
  } catch (error) { next(error); }
});
export default router;
