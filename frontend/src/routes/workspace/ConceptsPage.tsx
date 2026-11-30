import { useEffect, useState } from "react";
import { GitBranch, Sparkles } from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { api } from "@/lib/api";
import type { ConceptNode } from "@/types";
import { toast } from "sonner";

export default function ConceptsPage() {
  const { activeWorkspace } = useStudio();
  const [concepts, setConcepts] = useState<ConceptNode[]>([]);
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState<ConceptNode | null>(null);

  useEffect(() => {
    if (!activeWorkspace) return;
    api
      .listConcepts(activeWorkspace.id)
      .then((list) => {
        setConcepts(list);
        if (list.length > 0) setSelected(list[0]);
      })
      .catch(() => {});
  }, [activeWorkspace]);

  const categories = [
    "All",
    ...Array.from(new Set(concepts.map((c) => c.category))),
  ];
  const visible =
    filter === "All"
      ? concepts
      : concepts.filter((c) => c.category === filter);

  async function handleMasteryBoost(node: ConceptNode, nextVal: number) {
    try {
      const updated = await api.updateConceptMastery(node.id, nextVal);
      setConcepts((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      if (selected?.id === updated.id) setSelected(updated);
      toast.success(`Updated mastery for "${updated.name}"`);
    } catch {
      toast.error("Failed to update mastery");
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Concept Atlas
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Automatically extracted topic nodes and relationships from your knowledge base.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                filter === cat
                  ? "bg-sky-500/15 text-sky-300 border-sky-400/40"
                  : "bg-[#11182C] text-slate-400 border-[#23304F]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-3">
          {visible.map((c) => {
            const pct = Math.round(c.mastery * 100);
            return (
              <button
                key={c.id}
                onClick={() => setSelected(c)}
                className={`text-left rounded-xl border p-4 transition space-y-2.5 ${
                  selected?.id === c.id
                    ? "border-sky-400 bg-[#172038]"
                    : "border-[#23304F] bg-[#11182C] hover:border-[#354975]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-amber-300">
                    {c.category}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-300">
                    {pct}%
                  </span>
                </div>
                <div className="font-display font-semibold text-sm text-white">
                  {c.name}
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#0B1020] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-400 to-emerald-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#23304F] bg-[#11182C] p-5 h-fit space-y-4">
          {selected ? (
            <>
              <div className="flex items-center gap-2 text-xs font-mono text-sky-400">
                <GitBranch size={14} />
                <span>{selected.category}</span>
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                {selected.name}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {selected.summary}
              </p>

              {selected.related_names.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-slate-400">
                    Connected Concepts
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.related_names.map((rn) => (
                      <span
                        key={rn}
                        className="px-2.5 py-1 rounded-md bg-[#0B1020] border border-[#23304F] text-[11px] text-slate-300"
                      >
                        {rn}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#23304F] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Self-assessed confidence</span>
                  <span className="font-mono text-emerald-300">
                    {Math.round(selected.mastery * 100)}%
                  </span>
                </div>
                <div className="flex gap-2">
                  {[0.25, 0.5, 0.75, 1.0].map((v) => (
                    <button
                      key={v}
                      onClick={() => handleMasteryBoost(selected, v)}
                      className="flex-1 rounded-lg bg-[#0B1020] hover:bg-sky-500/15 border border-[#28375A] py-1.5 text-[11px] font-mono text-slate-200"
                    >
                      {Math.round(v * 100)}%
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400 flex items-center gap-2">
              <Sparkles size={14} />
              <span>Select a concept to inspect details.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
