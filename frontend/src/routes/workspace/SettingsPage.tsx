import { useEffect, useState } from "react";
import { Cpu, Database, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";

export default function SettingsPage() {
  const [info, setInfo] = useState<{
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
  } | null>(null);

  useEffect(() => {
    api.settings().then(setInfo).catch(() => {});
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Studio Configuration
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Active RAG pipeline parameters, vector store status, and provider settings.
        </p>
      </div>

      {info && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
              <Cpu size={15} />
              <span>Generation & Embeddings</span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">LLM Provider</span>
                <span className="font-mono text-white">
                  {info.rag.llm_provider} ({info.rag.llm_model})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">External API Key</span>
                <span className="font-mono text-amber-300">
                  {info.rag.llm_key_configured ? "Configured" : "Local Synthesis Mode"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Embedding Provider</span>
                <span className="font-mono text-white">
                  {info.rag.embedding_provider} ({info.rag.embedding_dimension}d)
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <Database size={15} />
              <span>Qdrant & Chunking</span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Qdrant Mode</span>
                <span className="font-mono text-white">{info.rag.qdrant_mode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Chunk Size / Overlap</span>
                <span className="font-mono text-white">
                  {info.rag.chunk_size_tokens} / {info.rag.chunk_overlap_tokens} tok
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Hybrid Alpha (Dense/BM25)</span>
                <span className="font-mono text-white">
                  {info.rag.hybrid_alpha} / {(1 - info.rag.hybrid_alpha).toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[#23304F] bg-[#11182C] p-5 flex items-start gap-3">
        <ShieldCheck size={18} className="text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 space-y-1">
          <div className="font-semibold text-white">
            Enabling Full Gemini / OpenAI Generation
          </div>
          <p className="text-slate-400">
            Copy <code className="font-mono text-sky-300">.env.example</code> to{" "}
            <code className="font-mono text-sky-300">backend/.env</code> and set{" "}
            <code className="font-mono text-sky-300">GEMINI_API_KEY</code> (or{" "}
            <code className="font-mono text-sky-300">OPENAI_API_KEY</code>), then restart
            the FastAPI server.
          </p>
        </div>
      </div>
    </div>
  );
}
