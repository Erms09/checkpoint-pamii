import { Router } from "express";
import { supabaseAdmin } from "../supabase.js";
import { authenticate } from "../middleware/auth.js";
import { loanSchema } from "../utils/validation.js";

const router = Router();
router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    let query = supabaseAdmin.from("loans")
      .select("id,borrower_name,loan_date,due_date,returned_at,game:games(rawg_id,title,cover_url)")
      .eq("user_id", req.user.id).order("loan_date", { ascending: false });
    if (req.query.active === "true") query = query.is("returned_at", null);
    if (req.query.active === "false") query = query.not("returned_at", "is", null);
    const { data, error } = await query;
    if (error) throw error;
    const today = new Date().toISOString().slice(0, 10);
    res.json((data || []).map((l) => ({
      id: l.id, rawg_id: l.game.rawg_id, title: l.game.title, cover_url: l.game.cover_url,
      borrower_name: l.borrower_name, loan_date: l.loan_date, due_date: l.due_date,
      returned_at: l.returned_at, overdue: !!(l.due_date && !l.returned_at && l.due_date < today)
    })));
  } catch (error) { next(error); }
});

router.post("/", async (req, res, next) => {
  try {
    const parsed = loanSchema.safeParse(req.body);
    if (!parsed.success) return res.status(422).json({ message: "Dados inválidos.", errors: parsed.error.flatten() });

    const { data: game, error: gameError } = await supabaseAdmin.from("games")
      .select("id,rawg_id,title,cover_url").eq("rawg_id", parsed.data.rawg_id).maybeSingle();
    if (gameError) throw gameError;
    if (!game) return res.status(404).json({ message: "Jogo não encontrado." });

    const { data: owned, error: ownedError } = await supabaseAdmin.from("user_games").select("id")
      .eq("user_id", req.user.id).eq("game_id", game.id).maybeSingle();
    if (ownedError) throw ownedError;
    if (!owned) return res.status(422).json({ message: "Só é possível emprestar um jogo que esteja na sua biblioteca." });

    const { data: active, error: activeError } = await supabaseAdmin.from("loans").select("id,borrower_name")
      .eq("user_id", req.user.id).eq("game_id", game.id).is("returned_at", null).maybeSingle();
    if (activeError) throw activeError;
    if (active) return res.status(409).json({ message: `Este jogo já está emprestado para ${active.borrower_name}.` });

    const today = new Date().toISOString().slice(0, 10);
    if (parsed.data.due_date && parsed.data.due_date < today) return res.status(422).json({ message: "A data de devolução não pode estar no passado." });

    const { data, error } = await supabaseAdmin.from("loans").insert({
      user_id: req.user.id, game_id: game.id, borrower_name: parsed.data.borrower_name,
      due_date: parsed.data.due_date || null
    }).select("id,borrower_name,loan_date,due_date,returned_at").single();
    if (error) throw error;
    res.status(201).json({ ...data, rawg_id: game.rawg_id, title: game.title, cover_url: game.cover_url, overdue: false });
  } catch (error) { next(error); }
});

router.post("/:loan_id/return", async (req, res, next) => {
  try {
    const { data: loan, error: findError } = await supabaseAdmin.from("loans")
      .select("id,game_id,returned_at").eq("id", req.params.loan_id).eq("user_id", req.user.id).maybeSingle();
    if (findError) throw findError;
    if (!loan) return res.status(404).json({ message: "Empréstimo não encontrado." });
    if (loan.returned_at) return res.status(409).json({ message: "Este empréstimo já foi devolvido." });
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabaseAdmin.from("loans").update({ returned_at: today })
      .eq("id", loan.id).eq("user_id", req.user.id)
      .select("id,borrower_name,loan_date,due_date,returned_at,game:games(rawg_id,title,cover_url)").single();
    if (error) throw error;
    res.json({ id: data.id, rawg_id: data.game.rawg_id, title: data.game.title, cover_url: data.game.cover_url,
      borrower_name: data.borrower_name, loan_date: data.loan_date, due_date: data.due_date,
      returned_at: data.returned_at, overdue: false });
  } catch (error) { next(error); }
});
export default router;
