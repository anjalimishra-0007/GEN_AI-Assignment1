import { useCallback, useEffect, useState } from "react";
import { Pin, Plus, Trash2 } from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { api } from "@/lib/api";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import type { StudyNote } from "@/types";
import { toast } from "sonner";

export default function NotesPage() {
  const { activeWorkspace } = useStudio();
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");

  const loadNotes = useCallback(async () => {
    if (!activeWorkspace) return;
    const rows = await api.listNotes(activeWorkspace.id);
    setNotes(rows);
  }, [activeWorkspace]);

  useEffect(() => {
    loadNotes().catch(() => {});
  }, [loadNotes]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspace || !title.trim() || !content.trim()) return;
    try {
      await api.createNote({
        workspace_id: activeWorkspace.id,
        title: title.trim(),
        content: content.trim(),
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        pinned: false,
      });
      setTitle("");
      setContent("");
      setTags("");
      toast.success("Note saved");
      await loadNotes();
    } catch {
      toast.error("Failed to save note");
    }
  }

  async function handleTogglePin(note: StudyNote) {
    await api.updateNote(note.id, { pinned: !note.pinned });
    await loadNotes();
  }

  async function handleDelete(id: string) {
    await api.deleteNote(id);
    await loadNotes();
  }

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Study Notes
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Capture Markdown & KaTeX equations or pin explanations saved from the AI Tutor.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-3 h-fit"
        >
          <div className="font-display font-semibold text-sm text-white">
            New Note
          </div>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title..."
            className="w-full rounded-lg bg-[#0B1020] border border-[#28375A] px-3 py-2 text-xs text-white"
          />
          <textarea
            required
            rows={6}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write summary or LaTeX like $\Delta S \ge 0$..."
            className="w-full rounded-lg bg-[#0B1020] border border-[#28375A] px-3 py-2 text-xs text-white"
          />
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags (comma separated)"
            className="w-full rounded-lg bg-[#0B1020] border border-[#28375A] px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs py-2.5"
          >
            <Plus size={14} />
            <span>Save Note</span>
          </button>
        </form>

        <div className="lg:col-span-8 grid sm:grid-cols-2 gap-4">
          {notes.map((n) => (
            <div
              key={n.id}
              className="rounded-xl border border-[#23304F] bg-[#11182C] p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-semibold text-sm text-white">
                    {n.title}
                  </h3>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleTogglePin(n)}
                      className={`p-1 rounded ${
                        n.pinned ? "text-amber-400" : "text-slate-500 hover:text-amber-300"
                      }`}
                    >
                      <Pin size={13} />
                    </button>
                    <button
                      onClick={() => handleDelete(n.id)}
                      className="p-1 rounded text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <MarkdownRenderer content={n.content} />
              </div>

              {n.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#23304F]">
                  {n.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#0B1020] text-sky-300 border border-[#23304F]"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
