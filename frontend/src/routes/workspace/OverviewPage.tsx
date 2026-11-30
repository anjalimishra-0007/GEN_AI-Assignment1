import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  FlaskConical,
  GitBranch,
  MessageSquare,
  Sparkles,
  StickyNote,
} from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { api } from "@/lib/api";
import type { AnalyticsData, Conversation, StudyDocument } from "@/types";

export default function OverviewPage() {
  const { activeWorkspace } = useStudio();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [convs, setConvs] = useState<Conversation[]>([]);

  useEffect(() => {
    if (!activeWorkspace) return;
    let active = true;
    Promise.all([
      api.analytics(activeWorkspace.id),
      api.listDocuments(activeWorkspace.id),
      api.listConversations(activeWorkspace.id),
    ])
      .then(([a, d, c]) => {
        if (!active) return;
        setAnalytics(a);
        setDocs(d);
        setConvs(c);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeWorkspace]);

  const stats = analytics?.overview;

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-sky-400 uppercase tracking-wider">
            {activeWorkspace?.subject || "Study Workspace"}
          </div>
          <h1 className="font-display text-2xl font-bold text-white mt-0.5">
            {activeWorkspace?.name || "Welcome to LUMINA"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {activeWorkspace?.description}
          </p>
        </div>

        <button
          onClick={() => navigate("/workspace/tutor")}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs px-4 py-2.5 transition"
        >
          <Sparkles size={14} />
          <span>Start Tutor Session</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Indexed Documents",
            value: stats?.documents ?? docs.length,
            sub: `${stats?.chunks ?? 0} vector chunks`,
            icon: BookOpen,
            color: "text-sky-400",
          },
          {
            label: "Overall Mastery",
            value: `${stats?.overall_mastery_pct ?? 0}%`,
            sub: `${stats?.concepts ?? 0} tracked concepts`,
            icon: GitBranch,
            color: "text-emerald-400",
          },
          {
            label: "Tutor Sessions",
            value: stats?.conversations ?? convs.length,
            sub: `${stats?.avg_retrieval_ms ?? 0} ms avg RAG`,
            icon: MessageSquare,
            color: "text-amber-400",
          },
          {
            label: "Saved Study Notes",
            value: stats?.notes ?? 0,
            sub: `${stats?.quiz_attempts ?? 0} quiz drills done`,
            icon: StickyNote,
            color: "text-violet-400",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-[#23304F] bg-[#11182C] p-4"
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{card.label}</span>
                <Icon size={15} className={card.color} />
              </div>
              <div className="font-display text-2xl font-bold text-white mt-2">
                {card.value}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-1">
                {card.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions + Documents */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-sm text-white">
              Indexed Study Materials
            </h2>
            <button
              onClick={() => navigate("/workspace/library")}
              className="text-xs text-sky-400 hover:underline"
            >
              Manage Library
            </button>
          </div>

          <div className="space-y-2.5">
            {docs.slice(0, 5).map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded-lg bg-[#0B1020] border border-[#23304F] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">
                    {doc.title}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {doc.topic} · {doc.chunk_count} chunks · {doc.word_count} words
                  </div>
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-400/20">
                  {doc.file_type}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-4">
          <h2 className="font-display font-semibold text-sm text-white">
            Suggested Study Actions
          </h2>
          <div className="space-y-2.5">
            <button
              onClick={() => navigate("/workspace/tutor")}
              className="w-full text-left rounded-lg bg-[#0B1020] hover:bg-[#172038] border border-[#23304F] p-3.5 transition"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                <MessageSquare size={14} />
                <span>Ask AI Tutor with Citations</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Query Transformers, Hybrid RAG, Dynamic Programming, or your own PDFs.
              </p>
            </button>

            <button
              onClick={() => navigate("/workspace/practice")}
              className="w-full text-left rounded-lg bg-[#0B1020] hover:bg-[#172038] border border-[#23304F] p-3.5 transition"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <FlaskConical size={14} />
                <span>Run Adaptive Practice Drill</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Generate grounded MCQs and boost your concept mastery scores.
              </p>
            </button>

            <button
              onClick={() => navigate("/workspace/concepts")}
              className="w-full text-left rounded-lg bg-[#0B1020] hover:bg-[#172038] border border-[#23304F] p-3.5 transition"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <GitBranch size={14} />
                <span>Explore Concept Atlas</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Inspect concept relationships extracted from your indexed notes.
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
