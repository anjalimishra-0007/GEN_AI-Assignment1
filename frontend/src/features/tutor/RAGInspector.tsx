import { Activity, FileText, Gauge, Layers } from "lucide-react";
import type { Citation, RagTrace } from "@/types";

interface Props {
  trace: RagTrace | null;
  citations: Citation[];
}

export function RAGInspector({ trace, citations }: Props) {
  return (
    <aside className="w-80 border-l border-[#23304F] bg-[#0E1528] flex flex-col shrink-0 hidden xl:flex">
      <div className="px-4 py-3 border-b border-[#23304F] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity size={14} className="text-sky-400" />
          <span className="font-display font-semibold text-xs text-white">
            RAG Trace Inspector
          </span>
        </div>
        <span className="text-[10px] font-mono text-slate-400">LIVE</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!trace && citations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#28375A] p-4 text-center space-y-1.5">
            <Layers size={18} className="mx-auto text-slate-500" />
            <p className="text-xs text-slate-400">
              Ask a question to inspect retrieved Qdrant + BM25 chunks, hybrid scores,
              and latency telemetry.
            </p>
          </div>
        ) : (
          <>
            {/* Telemetry Metrics */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-[#11182C] border border-[#23304F] p-2.5">
                <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                  <Gauge size={11} className="text-sky-400" />
                  <span>Retrieval</span>
                </div>
                <div className="font-mono text-sm font-semibold text-white mt-0.5">
                  {trace?.retrieval_latency_ms ?? 0} ms
                </div>
              </div>
              <div className="rounded-lg bg-[#11182C] border border-[#23304F] p-2.5">
                <div className="text-[10px] font-mono text-slate-400">
                  Generation
                </div>
                <div className="font-mono text-sm font-semibold text-amber-300 mt-0.5">
                  {trace?.generation_latency_ms ?? "…"} ms
                </div>
              </div>
              <div className="rounded-lg bg-[#11182C] border border-[#23304F] p-2.5">
                <div className="text-[10px] font-mono text-slate-400">
                  Alpha (Dense)
                </div>
                <div className="font-mono text-xs text-slate-200 mt-0.5">
                  {trace?.hybrid_alpha ?? 0.65} / {trace?.embedding_provider ?? "local"}
                </div>
              </div>
              <div className="rounded-lg bg-[#11182C] border border-[#23304F] p-2.5">
                <div className="text-[10px] font-mono text-slate-400">
                  Candidates
                </div>
                <div className="font-mono text-xs text-slate-200 mt-0.5">
                  {trace?.returned_count ?? citations.length} / {trace?.candidate_count ?? 0}
                </div>
              </div>
            </div>

            {/* Retrieved Citations */}
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Ranked Passages ({citations.length})
              </div>
              {citations.map((c) => (
                <div
                  key={c.chunk_id}
                  className="rounded-xl bg-[#11182C] border border-[#23304F] p-3 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono text-[10px] shrink-0">
                        [{c.index}]
                      </span>
                      <span className="text-xs font-medium text-white truncate">
                        {c.section_title}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                      {(c.score * 100).toFixed(0)}%
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate">
                    <FileText size={10} />
                    <span className="truncate">{c.document_title}</span>
                  </div>

                  <p className="text-[11px] text-slate-300/90 leading-relaxed line-clamp-3">
                    {c.excerpt}
                  </p>

                  <div className="flex items-center gap-3 pt-1 text-[10px] font-mono text-slate-500">
                    <span>Vec: {c.semantic_score.toFixed(2)}</span>
                    <span>BM25: {c.lexical_score.toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
