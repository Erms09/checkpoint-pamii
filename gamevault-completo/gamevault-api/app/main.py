import datetime as dt
import time
import httpx
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from . import schemas as sc
from .core import Base, S, create_token, decode_token, engine, get_db, hash_password, verify_password
from .models import Follow, Game, Loan, User, UserGame

Base.metadata.create_all(engine)  # para produção, migre para Alembic

app = FastAPI(title="GameVault API", version="0.1.0")
app.add_middleware(
    CORSMiddleware, allow_origins=S.cors_origins.split(","),
    allow_methods=["*"], allow_headers=["*"],
)
oauth = OAuth2PasswordBearer(tokenUrl="/auth/login")


def current_user(token: str = Depends(oauth), db: Session = Depends(get_db)) -> User:
    uid = decode_token(token)
    user = db.get(User, uid) if uid else None
    if not user:
        raise HTTPException(401, "Sessão inválida ou expirada", {"WWW-Authenticate": "Bearer"})
    return user


# ---------- RAWG ----------
async def rawg(path: str, **params):
    if not S.rawg_key:
        raise HTTPException(503, "RAWG_KEY não configurada no servidor")
    try:
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(f"https://api.rawg.io/api{path}", params={**params, "key": S.rawg_key})
    except httpx.HTTPError:
        raise HTTPException(502, "RAWG indisponível")
    if r.status_code == 404:
        raise HTTPException(404, "Jogo não encontrado na RAWG")
    if r.status_code != 200:
        raise HTTPException(502, "Erro ao consultar a RAWG")
    return r.json()


def slim(g: dict) -> dict:
    return {
        "rawg_id": g["id"], "title": g["name"], "cover_url": g.get("background_image"),
        "platforms": [p["platform"]["name"] for p in g.get("platforms") or []],
        "released": g.get("released"),
    }


async def cached_game(db: Session, rawg_id: int) -> Game:
    game = db.scalar(select(Game).where(Game.rawg_id == rawg_id))
    if game:
        return game
    data = slim(await rawg(f"/games/{rawg_id}"))  # o servidor busca; não confia no cliente
    game = Game(**data)
    db.add(game)
    db.flush()
    return game


# ---------- Serializers ----------
def lib_out(ug: UserGame) -> dict:
    g = ug.game
    return {
        "rawg_id": g.rawg_id, "title": g.title, "cover_url": g.cover_url, "platforms": g.platforms,
        "status": ug.status, "rating": ug.rating, "play_time_hours": ug.play_time_hours,
        "owned_platform": ug.owned_platform,
    }


def loan_out(l: Loan) -> dict:
    overdue = bool(l.due_date and not l.returned_at and l.due_date < dt.date.today())
    return {
        "id": l.id, "rawg_id": l.game.rawg_id, "title": l.game.title, "cover_url": l.game.cover_url,
        "borrower_name": l.borrower_name, "loan_date": l.loan_date, "due_date": l.due_date,
        "returned_at": l.returned_at, "overdue": overdue,
    }


def get_entry(db: Session, user: User, rawg_id: int) -> UserGame:
    ug = db.scalar(
        select(UserGame).join(Game).where(UserGame.user_id == user.id, Game.rawg_id == rawg_id)
    )
    if not ug:
        raise HTTPException(404, "Jogo não está na sua biblioteca")
    return ug


# ---------- Auth ----------
@app.post("/auth/register", response_model=sc.TokenOut, status_code=201)
def register(body: sc.RegisterIn, db: Session = Depends(get_db)):
    exists = db.scalar(select(User).where(or_(
        func.lower(User.username) == body.username.lower(),
        func.lower(User.email) == body.email.lower())))
    if exists:
        raise HTTPException(409, "Usuário ou e-mail já cadastrado")
    user = User(username=body.username, email=body.email.lower(), hashed_password=hash_password(body.password))
    db.add(user)
    db.commit()
    return sc.TokenOut(access_token=create_token(user.id))


@app.post("/auth/login", response_model=sc.TokenOut)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    ident = form.username.lower()
    user = db.scalar(select(User).where(or_(func.lower(User.username) == ident, User.email == ident)))
    if not user or not verify_password(form.password, user.hashed_password):
        raise HTTPException(401, "Usuário ou senha incorretos")
    return sc.TokenOut(access_token=create_token(user.id))


@app.get("/me", response_model=sc.UserOut)
def me(user: User = Depends(current_user)):
    return user


# ---------- Jogos (RAWG) ----------
@app.get("/games/search")
async def search(q: str = Query(min_length=2), _: User = Depends(current_user)):
    data = await rawg("/games", search=q, page_size=15)
    return [slim(g) for g in data["results"]]


# ---------- Biblioteca ----------
@app.get("/library")
def library(status: sc.Status | None = None, q: str | None = None,
            user: User = Depends(current_user), db: Session = Depends(get_db)):
    stmt = select(UserGame).join(Game).where(UserGame.user_id == user.id).order_by(Game.title)
    if status:
        stmt = stmt.where(UserGame.status == status)
    if q:
        stmt = stmt.where(Game.title.ilike(f"%{q}%"))
    return [lib_out(x) for x in db.scalars(stmt).unique()]


@app.post("/library", status_code=201)
async def add_game(body: sc.AddIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    game = await cached_game(db, body.rawg_id)
    dup = db.scalar(select(UserGame).where(UserGame.user_id == user.id, UserGame.game_id == game.id))
    if dup:
        raise HTTPException(409, "Este jogo já está na sua biblioteca")
    ug = UserGame(user_id=user.id, game_id=game.id, status=body.status, owned_platform=body.owned_platform)
    db.add(ug)
    db.commit()
    return lib_out(ug)


@app.patch("/library/{rawg_id}")
def update_game(rawg_id: int, body: sc.UpdateIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    ug = get_entry(db, user, rawg_id)
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(ug, k, v)
    db.commit()
    return lib_out(ug)


@app.delete("/library/{rawg_id}", status_code=204)
def remove_game(rawg_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(get_entry(db, user, rawg_id))
    db.commit()


# ---------- Empréstimos ----------
@app.get("/loans")
def list_loans(active: bool | None = None, user: User = Depends(current_user), db: Session = Depends(get_db)):
    stmt = select(Loan).where(Loan.user_id == user.id).order_by(Loan.loan_date.desc(), Loan.id.desc())
    if active is True:
        stmt = stmt.where(Loan.returned_at.is_(None))
    elif active is False:
        stmt = stmt.where(Loan.returned_at.is_not(None))
    return [loan_out(l) for l in db.scalars(stmt).unique()]


@app.post("/loans", status_code=201)
def lend(body: sc.LoanIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    ug = get_entry(db, user, body.rawg_id)  # só empresta o que está na sua biblioteca
    open_loan = db.scalar(select(Loan).where(
        Loan.user_id == user.id, Loan.game_id == ug.game_id, Loan.returned_at.is_(None)))
    if open_loan:
        raise HTTPException(409, f"Este jogo já está emprestado para {open_loan.borrower_name}")
    if body.due_date and body.due_date < dt.date.today():
        raise HTTPException(422, "A data de devolução não pode estar no passado")
    loan = Loan(user_id=user.id, game_id=ug.game_id, borrower_name=body.borrower_name.strip(), due_date=body.due_date)
    db.add(loan)
    db.commit()
    return loan_out(loan)


@app.post("/loans/{loan_id}/return")
def give_back(loan_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    loan = db.get(Loan, loan_id)
    if not loan or loan.user_id != user.id:
        raise HTTPException(404, "Empréstimo não encontrado")
    if loan.returned_at:
        raise HTTPException(409, "Este empréstimo já foi devolvido")
    loan.returned_at = dt.date.today()
    db.commit()
    return loan_out(loan)


# ---------- Sincronização da biblioteca (só insere/atualiza; remoção é por DELETE) ----------
@app.post("/library/sync")
def sync(body: sc.SyncIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    ids = [x.rawg_id for x in body.games]
    cache = {g.rawg_id: g for g in db.scalars(select(Game).where(Game.rawg_id.in_(ids)))}
    mine = {ug.game.rawg_id: ug for ug in db.scalars(select(UserGame).where(UserGame.user_id == user.id)).unique()}
    for x in body.games:
        game = cache.get(x.rawg_id)
        if not game:
            game = Game(rawg_id=x.rawg_id, title=x.title, cover_url=x.cover_url, platforms=x.platforms)
            db.add(game)
            db.flush()
            cache[x.rawg_id] = game
        new = dict(status=x.status, rating=x.rating, play_time_hours=x.play_time_hours, owned_platform=x.owned_platform)
        ug = mine.get(x.rawg_id)
        if not ug:
            db.add(UserGame(user_id=user.id, game_id=game.id, **new))
        elif any(getattr(ug, k) != v for k, v in new.items()):
            for k, v in new.items():
                setattr(ug, k, v)  # só mexe no updated_at se algo mudou de fato
    db.commit()
    return {"synced": len(body.games)}


# ---------- Social ----------
def _user_or_404(db: Session, username: str) -> User:
    u = db.scalar(select(User).where(func.lower(User.username) == username.lower()))
    if not u:
        raise HTTPException(404, "Usuário não encontrado")
    return u


def _following_ids(db: Session, user: User) -> set[int]:
    return set(db.scalars(select(Follow.followed_id).where(Follow.follower_id == user.id)))


@app.get("/users/search")
def search_users(q: str = Query(min_length=2), user: User = Depends(current_user), db: Session = Depends(get_db)):
    ids = _following_ids(db, user)
    rows = db.scalars(select(User).where(User.username.ilike(f"%{q}%"), User.id != user.id).limit(20))
    return [{"username": u.username, "is_following": u.id in ids} for u in rows]


@app.get("/users/{username}")
def profile(username: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    u = _user_or_404(db, username)
    games = list(db.scalars(select(UserGame).where(UserGame.user_id == u.id)).unique())
    rated = [g for g in games if g.rating > 0]
    n = lambda col: db.scalar(select(func.count()).select_from(Follow).where(col == u.id))
    return {
        "username": u.username, "is_me": u.id == user.id,
        "total_games": len(games), "total_hours": round(sum(g.play_time_hours for g in games), 1),
        "average_rating": round(sum(g.rating for g in rated) / len(rated), 1) if rated else None,
        "by_status": {s: sum(1 for g in games if g.status == s) for s in {g.status for g in games}},
        "top_rated": [{"rawg_id": g.game.rawg_id, "title": g.game.title, "cover_url": g.game.cover_url, "rating": g.rating}
                      for g in sorted(rated, key=lambda g: -g.rating)[:5]],
        "followers": n(Follow.followed_id), "following": n(Follow.follower_id),
        "is_following": u.id in _following_ids(db, user),
    }


@app.post("/follow/{username}", status_code=204)
def follow(username: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    target = _user_or_404(db, username)
    if target.id == user.id:
        raise HTTPException(422, "Você não pode seguir a si mesmo")
    if target.id not in _following_ids(db, user):
        db.add(Follow(follower_id=user.id, followed_id=target.id))
        db.commit()


@app.delete("/follow/{username}", status_code=204)
def unfollow(username: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    target = _user_or_404(db, username)
    f = db.scalar(select(Follow).where(Follow.follower_id == user.id, Follow.followed_id == target.id))
    if f:
        db.delete(f)
        db.commit()


@app.get("/feed")
def feed(user: User = Depends(current_user), db: Session = Depends(get_db)):
    ids = _following_ids(db, user)
    if not ids:
        return []
    rows = db.execute(
        select(UserGame, User.username).join(User, User.id == UserGame.user_id)
        .where(UserGame.user_id.in_(ids)).order_by(UserGame.updated_at.desc()).limit(30)
    ).unique().all()
    return [{"username": name, "title": ug.game.title, "cover_url": ug.game.cover_url,
             "status": ug.status, "rating": ug.rating, "updated_at": ug.updated_at} for ug, name in rows]


@app.get("/compare/{username}")
def compare(username: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    other = _user_or_404(db, username)
    lib = lambda uid: {ug.game.rawg_id: ug for ug in db.scalars(select(UserGame).where(UserGame.user_id == uid)).unique()}
    mine, theirs = lib(user.id), lib(other.id)
    common = [{"rawg_id": k, "title": theirs[k].game.title, "my_rating": mine[k].rating, "their_rating": theirs[k].rating}
              for k in mine.keys() & theirs.keys()]
    only = [{"rawg_id": k, "title": v.game.title, "status": v.status} for k, v in theirs.items() if k not in mine]
    return {"common_count": len(common), "common": common[:20], "only_theirs": only[:10], "their_total": len(theirs)}


# ---------- Preços (Google Shopping Brasil via SerpApi) ----------
_price_cache: dict[str, tuple[float, list]] = {}  # cache de 6h para poupar a cota gratuita


@app.get("/prices")
async def prices(title: str = Query(min_length=2, max_length=120), _: User = Depends(current_user)):
    key = title.lower().strip()
    hit = _price_cache.get(key)
    if hit and time.time() - hit[0] < 6 * 3600:
        return hit[1]
    if not S.serpapi_key:
        raise HTTPException(503, "SERPAPI_KEY não configurada no servidor")
    try:
        async with httpx.AsyncClient(timeout=15) as c:
            r = await c.get("https://serpapi.com/search.json", params={
                "engine": "google_shopping", "q": title, "gl": "br", "hl": "pt-br",
                "google_domain": "google.com.br", "api_key": S.serpapi_key})
    except httpx.HTTPError:
        raise HTTPException(502, "Serviço de preços indisponível")
    if r.status_code != 200:
        raise HTTPException(502, "Erro ao consultar preços")
    out = [{"store": x["source"], "price": x["extracted_price"], "link": x.get("product_link") or x.get("link")}
           for x in r.json().get("shopping_results", []) if x.get("extracted_price") and x.get("source")]
    _price_cache[key] = (time.time(), out)
    return out


# ---------- Estatísticas ----------
@app.get("/stats")
def stats(user: User = Depends(current_user), db: Session = Depends(get_db)):
    by_status = dict(db.execute(
        select(UserGame.status, func.count()).where(UserGame.user_id == user.id).group_by(UserGame.status)).all())
    hours = db.scalar(select(func.coalesce(func.sum(UserGame.play_time_hours), 0)).where(UserGame.user_id == user.id))
    avg = db.scalar(select(func.avg(UserGame.rating)).where(UserGame.user_id == user.id, UserGame.rating > 0))
    loans = list_loans(True, user, db)
    return {
        "total_games": sum(by_status.values()), "by_status": by_status,
        "total_hours": round(hours, 1), "average_rating": round(avg, 1) if avg else None,
        "active_loans": len(loans), "overdue_loans": sum(1 for l in loans if l["overdue"]),
    }


@app.get("/health")
def health():
    return {"ok": True}
