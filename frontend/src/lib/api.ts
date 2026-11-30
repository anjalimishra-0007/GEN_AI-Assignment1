import type {
  AnalyticsData,
  Citation,
  ConceptNode,
  Conversation,
  DocumentChunk,
  KnowledgeScope,
  QuizQuestion,
  RagTrace,
  StudyDocument,
  StudyNote,
  TutorMode,
  User,
  Workspace,
} from "@/types";

const TOKEN_KEY = "lumina_access_token";
const WS_KEY = "lumina_active_workspace";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getStoredWorkspaceId(): string | null {
  return localStorage.getItem(WS_KEY);
}

export function setStoredWorkspaceId(id: string | null): void {
  if (id) localStorage.setItem(WS_KEY, id);
  else localStorage.removeItem(WS_KEY);
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errJson = (await res.json()) as { detail?: string };
      if (errJson.detail) detail = errJson.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{
      status: string;
      qdrant_ready: boolean;
      indexed_vectors: number;
      llm_provider: string;
      llm_model: string;
      llm_configured: boolean;
    }>("/health"),

  demoAuth: () =>
    request<{ access_token: string; user: User }>("/auth/demo", {
      method: "POST",
    }),

  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (name: string, email: string, password: string) =>
    request<{ access_token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),

  me: () => request<User>("/auth/me"),

  listWorkspaces: () => request<Workspace[]>("/workspaces"),

  createWorkspace: (payload: {
    name: string;
    subject: string;
    description: string;
  }) =>
    request<Workspace>("/workspaces", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listDocuments: (workspaceId: string) =>
    request<StudyDocument[]>(
      `/documents?workspace_id=${encodeURIComponent(workspaceId)}`
    ),

  uploadDocument: (workspaceId: string, file: File, topic = "") => {
    const form = new FormData();
    form.append("workspace_id", workspaceId);
    form.append("topic", topic);
    form.append("file", file);
    return request<StudyDocument>("/documents/upload", {
      method: "POST",
      body: form,
    });
  },

  getDocumentChunks: (documentId: string) =>
    request<DocumentChunk[]>(`/documents/${documentId}/chunks`),

  deleteDocument: (documentId: string) =>
    request<{ deleted: boolean }>(`/documents/${documentId}`, {
      method: "DELETE",
    }),

  listConversations: (workspaceId: string) =>
    request<Conversation[]>(
      `/conversations?workspace_id=${encodeURIComponent(workspaceId)}`
    ),

  getMessages: (conversationId: string) =>
    request<
      Array<{
        id: string;
        conversation_id: string;
        role: "user" | "assistant";
        content: string;
        tutor_mode: TutorMode;
        citations: Citation[];
        follow_ups: string[];
        rag_trace: RagTrace;
        feedback?: "positive" | "negative" | null;
        created_at: string;
      }>
    >(`/conversations/${conversationId}/messages`),

  deleteConversation: (conversationId: string) =>
    request<{ deleted: boolean }>(`/conversations/${conversationId}`, {
      method: "DELETE",
    }),

  submitFeedback: (messageId: string, feedback: "positive" | "negative") =>
    request<{ id: string; feedback: string }>(
      `/chat/messages/${messageId}/feedback`,
      {
        method: "POST",
        body: JSON.stringify({ feedback }),
      }
    ),

  generateQuiz: (
    workspaceId: string,
    topic?: string,
    numQuestions = 4
  ) =>
    request<QuizQuestion[]>("/practice/generate", {
      method: "POST",
      body: JSON.stringify({
        workspace_id: workspaceId,
        topic: topic || null,
        num_questions: numQuestions,
      }),
    }),

  submitQuiz: (
    workspaceId: string,
    topic: string,
    answers: Array<{
      question_id: string;
      concept_name: string;
      selected_index: number;
      correct_index: number;
    }>
  ) =>
    request<{
      attempt_id: string;
      topic: string;
      total_questions: number;
      correct_count: number;
      score_pct: number;
    }>("/practice/submit", {
      method: "POST",
      body: JSON.stringify({ workspace_id: workspaceId, topic, answers }),
    }),

  quizHistory: (workspaceId: string) =>
    request<
      Array<{
        id: string;
        topic: string;
        total_questions: number;
        correct_count: number;
        score_pct: number;
        created_at: string;
      }>
    >(`/practice/history?workspace_id=${encodeURIComponent(workspaceId)}`),

  listConcepts: (workspaceId: string) =>
    request<ConceptNode[]>(
      `/concepts?workspace_id=${encodeURIComponent(workspaceId)}`
    ),

  updateConceptMastery: (conceptId: string, mastery: number) =>
    request<ConceptNode>(`/concepts/${conceptId}/mastery`, {
      method: "PATCH",
      body: JSON.stringify({ mastery }),
    }),

  listNotes: (workspaceId: string) =>
    request<StudyNote[]>(
      `/notes?workspace_id=${encodeURIComponent(workspaceId)}`
    ),

  createNote: (payload: {
    workspace_id: string;
    title: string;
    content: string;
    tags: string[];
    pinned: boolean;
  }) =>
    request<StudyNote>("/notes", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateNote: (
    noteId: string,
    payload: Partial<{
      title: string;
      content: string;
      tags: string[];
      pinned: boolean;
    }>
  ) =>
    request<StudyNote>(`/notes/${noteId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteNote: (noteId: string) =>
    request<{ deleted: boolean }>(`/notes/${noteId}`, {
      method: "DELETE",
    }),

  analytics: (workspaceId: string) =>
    request<AnalyticsData>(
      `/analytics?workspace_id=${encodeURIComponent(workspaceId)}`
    ),

  settings: () =>
    request<{
      user: { id: string; email: string; name: string };
      rag: {
        llm_provider: string;
        llm_model: string;
        llm_key_configured: boolean;
        embedding_provider: string;
        embedding_model: string;
        embedding_dimension: number;
        qdrant_mode: string;
        chunk_size_tokens: number;
        chunk_overlap_tokens: number;
        hybrid_alpha: number;
        default_top_k: number;
      };
    }>("/settings"),
};

export interface StreamCallbacks {
  onMeta: (payload: {
    conversation_id: string;
    citations: Citation[];
    rag_trace: RagTrace;
  }) => void;
  onToken: (delta: string) => void;
  onDone: (payload: {
    message_id: string;
    conversation_id: string;
    content: string;
    citations: Citation[];
    follow_ups: string[];
    rag_trace: RagTrace;
  }) => void;
  onError: (msg: string) => void;
}

export async function streamTutorChat(
  body: {
    workspace_id: string;
    conversation_id?: string | null;
    message: string;
    tutor_mode: TutorMode;
    knowledge_scope: KnowledgeScope;
    document_ids?: string[];
    top_k?: number;
  },
  callbacks: StreamCallbacks
): Promise<void> {
  const token = getStoredToken();
  const res = await fetch("/api/v1/chat/stream", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok || !res.body) {
    callbacks.onError(`Stream failed with status ${res.status}`);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const evt = JSON.parse(line.slice(6)) as {
          type: string;
          conversation_id?: string;
          message_id?: string;
          delta?: string;
          content?: string;
          citations?: Citation[];
          follow_ups?: string[];
          rag_trace?: RagTrace;
          error?: string;
        };
        if (evt.type === "meta" && evt.conversation_id) {
          callbacks.onMeta({
            conversation_id: evt.conversation_id,
            citations: evt.citations ?? [],
            rag_trace: evt.rag_trace ?? {},
          });
        } else if (evt.type === "token" && evt.delta) {
          callbacks.onToken(evt.delta);
        } else if (evt.type === "done" && evt.conversation_id && evt.message_id) {
          callbacks.onDone({
            message_id: evt.message_id,
            conversation_id: evt.conversation_id,
            content: evt.content ?? "",
            citations: evt.citations ?? [],
            follow_ups: evt.follow_ups ?? [],
            rag_trace: evt.rag_trace ?? {},
          });
        } else if (evt.type === "error") {
          callbacks.onError(evt.error || "Unknown stream error");
        }
      } catch {
        // ignore partial chunk
      }
    }
  }
}
