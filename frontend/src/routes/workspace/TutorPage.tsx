import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  BookmarkPlus,
  MessageSquarePlus,
  Send,
  Shield,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { api, streamTutorChat } from "@/lib/api";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { RAGInspector } from "@/features/tutor/RAGInspector";
import {
  TUTOR_MODES,
  type ChatMessage,
  type Citation,
  type Conversation,
  type KnowledgeScope,
  type RagTrace,
  type TutorMode,
} from "@/types";
import { toast } from "sonner";

const STARTER_PROMPTS = [
  "Why does Scaled Dot-Product Attention divide by √d_k?",
  "How does Hybrid RAG combine BM25 and vector similarity?",
  "Walk me through memoization vs tabulation in Dynamic Programming.",
  "Explain Carnot efficiency and Boltzmann entropy using an analogy.",
];

export default function TutorPage() {
  const { activeWorkspace } = useStudio();
  const { conversationId: routeConvId } = useParams();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(
    routeConvId ?? null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tutorMode, setTutorMode] = useState<TutorMode>("socratic");
  const [knowledgeScope, setKnowledgeScope] = useState<KnowledgeScope>("hybrid");
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);

  const [inspectedTrace, setInspectedTrace] = useState<RagTrace | null>(null);
  const [inspectedCitations, setInspectedCitations] = useState<Citation[]>([]);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeWorkspace) return;
    api
      .listConversations(activeWorkspace.id)
      .then(setConversations)
      .catch(() => {});
  }, [activeWorkspace]);

  useEffect(() => {
    setActiveConvId(routeConvId ?? null);
  }, [routeConvId]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      setInspectedTrace(null);
      setInspectedCitations([]);
      return;
    }
    api
      .getMessages(activeConvId)
      .then((msgs) => {
        setMessages(msgs);
        const lastAssistant = [...msgs]
          .reverse()
          .find((m) => m.role === "assistant");
        if (lastAssistant) {
          setInspectedTrace(lastAssistant.rag_trace ?? null);
          setInspectedCitations(lastAssistant.citations ?? []);
        }
      })
      .catch(() => {});
  }, [activeConvId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(promptOverride?: string) {
    if (!activeWorkspace || streaming) return;
    const text = (promptOverride ?? input).trim();
    if (!text) return;

    if (!promptOverride) setInput("");
    setStreaming(true);

    const tempUserId = `tmp-u-${Date.now()}`;
    const tempAiId = `tmp-a-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        conversation_id: activeConvId || "pending",
        role: "user",
        content: text,
        tutor_mode: tutorMode,
        citations: [],
        follow_ups: [],
        rag_trace: {},
        created_at: new Date().toISOString(),
      },
      {
        id: tempAiId,
        conversation_id: activeConvId || "pending",
        role: "assistant",
        content: "",
        tutor_mode: tutorMode,
        citations: [],
        follow_ups: [],
        rag_trace: {},
        created_at: new Date().toISOString(),
        streaming: true,
      },
    ]);

    await streamTutorChat(
      {
        workspace_id: activeWorkspace.id,
        conversation_id: activeConvId,
        message: text,
        tutor_mode: tutorMode,
        knowledge_scope: knowledgeScope,
      },
      {
        onMeta: (meta) => {
          setInspectedCitations(meta.citations);
          setInspectedTrace(meta.rag_trace);
          if (!activeConvId) {
            setActiveConvId(meta.conversation_id);
            navigate(`/workspace/tutor/${meta.conversation_id}`, {
              replace: true,
            });
          }
        },
        onToken: (delta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAiId ? { ...m, content: m.content + delta } : m
            )
          );
        },
        onDone: (done) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAiId
                ? {
                    ...m,
                    id: done.message_id,
                    conversation_id: done.conversation_id,
                    content: done.content,
                    citations: done.citations,
                    follow_ups: done.follow_ups,
                    rag_trace: done.rag_trace,
                    streaming: false,
                  }
                : m
            )
          );
          setInspectedCitations(done.citations);
          setInspectedTrace(done.rag_trace);
          setStreaming(false);
          api.listConversations(activeWorkspace.id).then(setConversations).catch(() => {});
        },
        onError: (errMsg) => {
          toast.error(errMsg);
          setStreaming(false);
          setMessages((prev) => prev.filter((m) => m.id !== tempAiId));
        },
      }
    );
  }

  async function handleSaveNote(msg: ChatMessage) {
    if (!activeWorkspace) return;
    try {
      await api.createNote({
        workspace_id: activeWorkspace.id,
        title: `Tutor Note (${msg.tutor_mode})`,
        content: msg.content,
        tags: [msg.tutor_mode, "Tutor"],
        pinned: false,
      });
      toast.success("Saved explanation to Study Notes");
    } catch {
      toast.error("Could not save note");
    }
  }

  async function handleFeedback(msgId: string, fb: "positive" | "negative") {
    if (msgId.startsWith("tmp-")) return;
    try {
      await api.submitFeedback(msgId, fb);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, feedback: fb } : m))
      );
    } catch {
      // ignore
    }
  }

  async function handleDeleteConv(id: string) {
    try {
      await api.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
        navigate("/workspace/tutor");
      }
    } catch {
      toast.error("Failed to delete conversation");
    }
  }

  return (
    <div className="flex-1 flex h-[calc(100vh)] overflow-hidden">
      {/* Sessions Column */}
      <div className="w-60 border-r border-[#23304F] bg-[#0B1020] hidden md:flex flex-col shrink-0">
        <div className="p-3 border-b border-[#23304F]">
          <button
            onClick={() => {
              setActiveConvId(null);
              navigate("/workspace/tutor");
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-medium py-2 transition"
          >
            <MessageSquarePlus size={14} />
            <span>New Study Session</span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-xs cursor-pointer ${
                c.id === activeConvId
                  ? "bg-[#172038] text-white"
                  : "text-slate-400 hover:bg-[#11182C] hover:text-slate-200"
              }`}
              onClick={() => navigate(`/workspace/tutor/${c.id}`)}
            >
              <span className="truncate flex-1">{c.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteConv(c.id);
                }}
                className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 ml-1"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Pane */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0B1020]">
        {/* Tutor Mode & Grounding Bar */}
        <div className="px-4 py-2.5 border-b border-[#23304F] bg-[#0E1528]/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {TUTOR_MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setTutorMode(m.id)}
                title={m.tagline}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition border ${
                  tutorMode === m.id
                    ? "bg-sky-500/15 text-sky-300 border-sky-400/40"
                    : "bg-[#11182C] text-slate-400 border-[#23304F] hover:text-slate-200"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            onClick={() =>
              setKnowledgeScope((s) =>
                s === "hybrid" ? "grounded_only" : "hybrid"
              )
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border transition ${
              knowledgeScope === "grounded_only"
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/35"
                : "bg-[#11182C] text-slate-300 border-[#23304F]"
            }`}
            title="Toggle between strict source-only grounding or tutor + general intuition"
          >
            <Shield size={12} />
            <span>
              {knowledgeScope === "grounded_only" ? "Strict Grounded" : "Tutor + Library"}
            </span>
          </button>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="max-w-2xl mx-auto pt-10 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 to-amber-400 mx-auto flex items-center justify-center text-slate-950">
                  <Sparkles size={20} />
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  LUMINA AI Tutor
                </h2>
                <p className="text-xs text-slate-400">
                  Choose a pedagogical mode above and ask anything about your{" "}
                  <span className="text-sky-300">{activeWorkspace?.name}</span> library.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {STARTER_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSend(q)}
                    className="text-left rounded-xl bg-[#11182C] hover:bg-[#172038] border border-[#23304F] p-3.5 text-xs text-slate-200 transition"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-3xl mx-auto flex ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {m.role === "user" ? (
                  <div className="rounded-2xl rounded-tr-sm bg-sky-500/15 border border-sky-400/25 px-4 py-2.5 text-sm text-slate-100 max-w-[82%]">
                    {m.content}
                  </div>
                ) : (
                  <div
                    onClick={() => {
                      if (m.rag_trace) setInspectedTrace(m.rag_trace);
                      if (m.citations) setInspectedCitations(m.citations);
                    }}
                    className="w-full rounded-2xl bg-[#11182C] border border-[#23304F] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-sky-400">
                        LUMINA · {m.tutor_mode.replace("_", " ")}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleSaveNote(m)}
                          className="p-1 rounded text-slate-400 hover:text-amber-300"
                          title="Save to Study Notes"
                        >
                          <BookmarkPlus size={14} />
                        </button>
                        <button
                          onClick={() => handleFeedback(m.id, "positive")}
                          className={`p-1 rounded ${
                            m.feedback === "positive"
                              ? "text-emerald-400"
                              : "text-slate-500 hover:text-emerald-300"
                          }`}
                        >
                          <ThumbsUp size={13} />
                        </button>
                        <button
                          onClick={() => handleFeedback(m.id, "negative")}
                          className={`p-1 rounded ${
                            m.feedback === "negative"
                              ? "text-rose-400"
                              : "text-slate-500 hover:text-rose-300"
                          }`}
                        >
                          <ThumbsDown size={13} />
                        </button>
                      </div>
                    </div>

                    {m.content ? (
                      <MarkdownRenderer content={m.content} />
                    ) : (
                      <div className="text-xs font-mono text-slate-400 animate-pulse">
                        Retrieving passages & synthesizing response...
                      </div>
                    )}

                    {/* Inline Citations */}
                    {m.citations && m.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#23304F]">
                        {m.citations.map((c) => (
                          <button
                            key={c.chunk_id}
                            onClick={() => {
                              setInspectedCitations(m.citations);
                              setInspectedTrace(m.rag_trace);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0B1020] border border-[#28375A] text-[11px] text-slate-300 hover:border-sky-400/50"
                          >
                            <span className="font-mono text-sky-400">[{c.index}]</span>
                            <span className="truncate max-w-[160px]">
                              {c.section_title}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Follow-ups */}
                    {m.follow_ups && m.follow_ups.length > 0 && !m.streaming && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.follow_ups.map((fq) => (
                          <button
                            key={fq}
                            onClick={() => handleSend(fq)}
                            className="text-left text-[11px] px-2.5 py-1 rounded-full bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/20 text-sky-200 transition"
                          >
                            {fq}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <div className="p-4 border-t border-[#23304F] bg-[#0E1528]/70">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="max-w-3xl mx-auto flex items-center gap-2 rounded-xl bg-[#11182C] border border-[#28375A] focus-within:border-sky-400 px-3 py-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question, request a derivation, or say 'quiz me'..."
              className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-slate-950 font-semibold text-xs px-3.5 py-2 transition"
            >
              <Send size={13} />
              <span>{streaming ? "Thinking" : "Ask"}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Live RAG Trace Inspector */}
      <RAGInspector trace={inspectedTrace} citations={inspectedCitations} />
    </div>
  );
}
