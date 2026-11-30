export type TutorMode =
  | "socratic"
  | "breakdown"
  | "feynman"
  | "exam_drill"
  | "code_mentor";

export type KnowledgeScope = "hybrid" | "grounded_only";

export const TUTOR_MODES: Array<{
  id: TutorMode;
  label: string;
  tagline: string;
  accent: string;
}> = [
  {
    id: "socratic",
    label: "Socratic Guide",
    tagline: "Step-by-step discovery with probing questions",
    accent: "#38BDF8",
  },
  {
    id: "breakdown",
    label: "Concept Breakdown",
    tagline: "Structured derivation, math, and examples",
    accent: "#34D399",
  },
  {
    id: "feynman",
    label: "Feynman (ELI5)",
    tagline: "Intuitive everyday analogies first",
    accent: "#F59E0B",
  },
  {
    id: "exam_drill",
    label: "Exam Drills",
    tagline: "High-yield takeaways & common traps",
    accent: "#FB7185",
  },
  {
    id: "code_mentor",
    label: "Code & Lab Mentor",
    tagline: "Implementation patterns & complexity",
    accent: "#A78BFA",
  },
];

export interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  subject: string;
  description: string;
  document_count: number;
  conversation_count: number;
  created_at: string;
}

export interface StudyDocument {
  id: string;
  workspace_id: string;
  title: string;
  filename: string;
  file_type: string;
  topic: string;
  status: string;
  word_count: number;
  chunk_count: number;
  summary: string;
  created_at: string;
}

export interface DocumentChunk {
  id: string;
  chunk_index: number;
  section_title: string;
  token_count: number;
  content: string;
}

export interface Citation {
  index: number;
  chunk_id: string;
  document_id: string;
  document_title: string;
  section_title: string;
  excerpt: string;
  semantic_score: number;
  lexical_score: number;
  score: number;
}

export interface RagTrace {
  retrieval_latency_ms?: number;
  generation_latency_ms?: number;
  candidate_count?: number;
  returned_count?: number;
  hybrid_alpha?: number;
  embedding_provider?: string;
  invalid_citations_removed?: number[];
  passages?: Array<{
    citation: number;
    document_title: string;
    section_title: string;
    semantic_score: number;
    lexical_score: number;
    combined_score: number;
    token_count: number;
  }>;
}

export interface ChatMessage {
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
  streaming?: boolean;
}

export interface Conversation {
  id: string;
  workspace_id: string;
  title: string;
  tutor_mode: TutorMode;
  knowledge_scope: KnowledgeScope;
  created_at: string;
  updated_at: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correct_index: number;
  explanation: string;
  source_title: string;
  concept_name: string;
}

export interface StudyNote {
  id: string;
  workspace_id: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface ConceptNode {
  id: string;
  workspace_id: string;
  document_id: string | null;
  name: string;
  category: string;
  summary: string;
  mastery: number;
  related_names: string[];
}

export interface AnalyticsData {
  overview: {
    documents: number;
    chunks: number;
    conversations: number;
    notes: number;
    concepts: number;
    overall_mastery_pct: number;
    quiz_attempts: number;
    avg_retrieval_ms: number;
  };
  topic_mastery: Array<{
    topic: string;
    mastery_pct: number;
    concept_count: number;
  }>;
  quiz_trend: Array<{
    label: string;
    topic: string;
    score_pct: number;
  }>;
}
