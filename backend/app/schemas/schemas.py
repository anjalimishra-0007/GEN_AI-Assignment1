from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

TutorMode = Literal["socratic", "breakdown", "feynman", "exam_drill", "code_mentor"]
KnowledgeScope = Literal["grounded_only", "hybrid"]


class UserCreate(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=4, max_length=128)


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    subject: str = Field(default="General STEM", max_length=120)
    description: str = Field(default="", max_length=500)


class WorkspaceOut(BaseModel):
    id: str
    name: str
    subject: str
    description: str
    document_count: int = 0
    conversation_count: int = 0
    created_at: datetime


class DocumentOut(BaseModel):
    id: str
    workspace_id: str
    title: str
    filename: str
    file_type: str
    topic: str
    status: str
    word_count: int
    chunk_count: int
    summary: str
    created_at: datetime


class DocumentChunkOut(BaseModel):
    id: str
    chunk_index: int
    section_title: str
    token_count: int
    content: str


class ConversationCreate(BaseModel):
    workspace_id: str
    title: str = "New Study Session"
    tutor_mode: TutorMode = "socratic"
    knowledge_scope: KnowledgeScope = "hybrid"


class ConversationOut(BaseModel):
    id: str
    workspace_id: str
    title: str
    tutor_mode: str
    knowledge_scope: str
    created_at: datetime
    updated_at: datetime


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    tutor_mode: str
    citations: list[dict[str, Any]] = []
    follow_ups: list[str] = []
    rag_trace: dict[str, Any] = {}
    feedback: Optional[str] = None
    created_at: datetime


class ChatStreamRequest(BaseModel):
    workspace_id: str
    conversation_id: Optional[str] = None
    message: str = Field(min_length=1, max_length=4000)
    tutor_mode: TutorMode = "socratic"
    knowledge_scope: KnowledgeScope = "hybrid"
    document_ids: Optional[list[str]] = None
    top_k: int = Field(default=5, ge=1, le=12)


class QuizGenerateRequest(BaseModel):
    workspace_id: str
    topic: Optional[str] = None
    num_questions: int = Field(default=4, ge=1, le=10)


class QuizQuestion(BaseModel):
    id: str
    prompt: str
    options: list[str]
    correct_index: int
    explanation: str
    source_title: str
    concept_name: str


class QuizSubmitRequest(BaseModel):
    workspace_id: str
    topic: str
    answers: list[dict[str, Any]]


class NoteCreate(BaseModel):
    workspace_id: str
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1)
    tags: list[str] = []
    pinned: bool = False


class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    tags: Optional[list[str]] = None
    pinned: Optional[bool] = None


class NoteOut(BaseModel):
    id: str
    workspace_id: str
    title: str
    content: str
    tags: list[str]
    pinned: bool
    created_at: datetime
    updated_at: datetime


class ConceptOut(BaseModel):
    id: str
    workspace_id: str
    document_id: Optional[str]
    name: str
    category: str
    summary: str
    mastery: float
    related_names: list[str]
