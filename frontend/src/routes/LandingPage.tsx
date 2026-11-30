import { lazy, Suspense, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Cpu,
  FlaskConical,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { toast } from "sonner";

const KnowledgeOrb = lazy(() => import("@/components/three/KnowledgeOrb"));

const PIPELINE_STEPS = [
  { num: "01", title: "Ingest", desc: "PDF, DOCX, MD, TXT, JSON" },
  { num: "02", title: "Chunk", desc: "Heading-aware cl100k tokens" },
  { num: "03", title: "Embed", desc: "Dense vectors + Qdrant store" },
  { num: "04", title: "Hybrid", desc: "Cosine + BM25 rank fusion" },
  { num: "05", title: "Tutor", desc: "5 study modes + citations" },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { user, enterDemoSession } = useStudio();
  const [launching, setLaunching] = useState(false);

  async function handleQuickLaunch() {
    if (user) {
      navigate("/workspace/tutor");
      return;
    }
    setLaunching(true);
    try {
      await enterDemoSession();
      navigate("/workspace/tutor");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Backend not reachable");
    } finally {
      setLaunching(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B1020] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#23304F]/80 bg-[#0B1020]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-400 to-amber-400 flex items-center justify-center text-slate-950 font-bold">
              <Sparkles size={16} />
            </div>
            <span className="font-display font-bold tracking-tight text-white">
              LUMINA
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-400/20">
              RAG Study Studio
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/login")}
              className="text-xs font-medium text-slate-300 hover:text-white px-3 py-1.5"
            >
              Sign in
            </button>
            <button
              onClick={handleQuickLaunch}
              disabled={launching}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs px-4 py-2 transition"
            >
              <span>{launching ? "Starting..." : user ? "Open Studio" : "Try Demo Studio"}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-6 pt-12 pb-16 grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#11182C] border border-[#23304F] text-xs text-sky-300 font-mono">
            <Cpu size={13} className="text-amber-400" />
            <span>Hybrid Qdrant + BM25 Retrieval · 5 Pedagogical Modes</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-white">
            Turn Your Course Materials Into an{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300">
              Interactive AI Tutor
            </span>
          </h1>

          <p className="text-base text-slate-300 leading-relaxed max-w-xl">
            Upload lecture PDFs, markdown notes, or papers. LUMINA chunks, indexes,
            and retrieves exact passages with live RAG telemetry—guiding you through
            Socratic questions, Feynman analogies, concept maps, and adaptive quizzes.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={handleQuickLaunch}
              disabled={launching}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 hover:opacity-95 text-slate-950 font-semibold text-sm px-5 py-3 shadow-lg shadow-sky-500/20 transition"
            >
              <span>{launching ? "Initializing Workspace..." : "Launch Study Studio"}</span>
              <ArrowRight size={16} />
            </button>
            <button
              onClick={() => navigate("/register")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#11182C] hover:bg-[#172038] border border-[#23304F] text-slate-200 font-medium text-sm px-5 py-3 transition"
            >
              Create Account
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#23304F]/80 max-w-lg">
            <div>
              <div className="font-display text-xl font-bold text-white">5 Modes</div>
              <div className="text-xs text-slate-400">Socratic to Code Mentor</div>
            </div>
            <div>
              <div className="font-display text-xl font-bold text-sky-400">Hybrid RAG</div>
              <div className="text-xs text-slate-400">Qdrant + BM25 Fusion</div>
            </div>
            <div>
              <div className="font-display text-xl font-bold text-amber-400">100% Cited</div>
              <div className="text-xs text-slate-400">Traceable RAG Inspector</div>
            </div>
          </div>
        </div>

        {/* 3D Interactive Knowledge Constellation */}
        <div className="lg:col-span-5">
          <div className="relative h-[380px] rounded-2xl border border-[#23304F] bg-gradient-to-b from-[#11182C] to-[#0B1020] overflow-hidden shadow-2xl">
            <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-[#0B1020]/80 border border-[#23304F] text-[10px] font-mono text-sky-300">
              3D Knowledge Constellation · Drag to Orbit
            </div>
            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 font-mono">
                  Initializing 3D Constellation...
                </div>
              }
            >
              <KnowledgeOrb />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Pipeline Strip */}
      <section className="max-w-6xl mx-auto px-6 py-10">
        <div className="rounded-2xl border border-[#23304F] bg-[#11182C]/70 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-lg font-semibold text-white">
              Transparent RAG Pipeline
            </h2>
            <span className="text-xs font-mono text-slate-400">
              Inspect every retrieval score in real time
            </span>
          </div>
          <div className="grid sm:grid-cols-5 gap-3">
            {PIPELINE_STEPS.map((s) => (
              <div
                key={s.num}
                className="rounded-xl bg-[#0B1020] border border-[#23304F] p-4"
              >
                <div className="text-xs font-mono text-amber-400 mb-1">{s.num}</div>
                <div className="font-display font-semibold text-sm text-white">
                  {s.title}
                </div>
                <div className="text-xs text-slate-400 mt-1">{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section className="max-w-6xl mx-auto px-6 pb-20 grid md:grid-cols-4 gap-4">
        {[
          {
            icon: BookOpen,
            title: "Multi-Format Library",
            desc: "Drop PDF, DOCX, Markdown, JSON, or TXT study notes and inspect token chunks.",
          },
          {
            icon: Layers,
            title: "Live RAG Inspector",
            desc: "View semantic cosine similarity, BM25 lexical rank, and retrieval latency per reply.",
          },
          {
            icon: FlaskConical,
            title: "Adaptive Practice",
            desc: "Generate grounded multiple-choice drills that update your topic mastery scores.",
          },
          {
            icon: GitBranch,
            title: "Concept Atlas & Notes",
            desc: "Explore extracted concepts and save cited explanations straight to pinned notes.",
          },
        ].map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="rounded-2xl border border-[#23304F] bg-[#11182C]/60 p-5 space-y-2.5"
            >
              <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-400/20 flex items-center justify-center text-sky-400">
                <Icon size={17} />
              </div>
              <h3 className="font-display font-semibold text-sm text-white">
                {f.title}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </section>

      <footer className="border-t border-[#23304F] py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
        <ShieldCheck size={14} className="text-emerald-400" />
        <span>LUMINA Study Studio · Grounded Hybrid RAG Tutor</span>
      </footer>
    </div>
  );
}
