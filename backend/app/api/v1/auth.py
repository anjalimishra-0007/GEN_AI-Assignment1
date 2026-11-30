from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.models import User, Workspace
from app.rag.seed import seed_workspace_curriculum
from app.schemas.schemas import AuthResponse, UserCreate, UserLogin, UserOut

router = APIRouter(prefix="/auth", tags=["Auth"])


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        name=user.name,
        created_at=user.created_at,
    )


@router.post("/register", response_model=AuthResponse)
async def register(payload: UserCreate, db: AsyncSession = Depends(get_db)):
    email = payload.email.strip().lower()
    existing = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    user = User(
        email=email,
        name=payload.name.strip(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    await db.flush()

    default_ws = Workspace(
        user_id=user.id,
        name="STEM Core Curriculum",
        subject="AI, Algorithms & Physics",
        description="Default study workspace pre-loaded with interactive STEM study modules.",
    )
    db.add(default_ws)
    await db.commit()
    await db.refresh(user)
    await seed_workspace_curriculum(db, default_ws)

    token = create_access_token(user.id)
    return AuthResponse(access_token=token, user=_user_out(user))


@router.post("/login", response_model=AuthResponse)
async def login(payload: UserLogin, db: AsyncSession = Depends(get_db)):
    email = payload.email.strip().lower()
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    token = create_access_token(user.id)
    return AuthResponse(access_token=token, user=_user_out(user))


@router.post("/demo", response_model=AuthResponse)
async def demo_session(db: AsyncSession = Depends(get_db)):
    demo_email = "scholar@lumina.study"
    user = (await db.execute(select(User).where(User.email == demo_email))).scalar_one_or_none()
    if not user:
        user = User(
            email=demo_email,
            name="Demo Scholar",
            password_hash=hash_password("demo-scholar-pass"),
        )
        db.add(user)
        await db.flush()
        ws = Workspace(
            user_id=user.id,
            name="STEM Core Curriculum",
            subject="AI, Algorithms & Physics",
            description="Pre-loaded study workspace with Transformers, Hybrid RAG, Dynamic Programming, and Thermodynamics.",
        )
        db.add(ws)
        await db.commit()
        await db.refresh(user)
        await seed_workspace_curriculum(db, ws)
    else:
        ws = (
            await db.execute(select(Workspace).where(Workspace.user_id == user.id))
        ).scalars().first()
        if ws:
            await seed_workspace_curriculum(db, ws)

    token = create_access_token(user.id)
    return AuthResponse(access_token=token, user=_user_out(user))


@router.get("/me", response_model=UserOut)
async def get_me(user: User = Depends(get_current_user)):
    return _user_out(user)
