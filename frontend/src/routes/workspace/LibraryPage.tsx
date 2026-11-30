import { useCallback, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import { BookOpen, Eye, FileUp, Layers, Trash2 } from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { api } from "@/lib/api";
import type { DocumentChunk, StudyDocument } from "@/types";
import { toast } from "sonner";

export default function LibraryPage() {
  const { activeWorkspace } = useStudio();
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [uploading, setUploading] = useState(false);
  const [topicInput, setTopicInput] = useState("");
  const [selectedDoc, setSelectedDoc] = useState<StudyDocument | null>(null);
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);

  const loadDocs = useCallback(async () => {
    if (!activeWorkspace) return;
    const list = await api.listDocuments(activeWorkspace.id);
    setDocs(list);
  }, [activeWorkspace]);

  useEffect(() => {
    loadDocs().catch(() => {});
  }, [loadDocs]);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (!activeWorkspace || acceptedFiles.length === 0) return;
      setUploading(true);
      try {
        for (const file of acceptedFiles) {
          const uploaded = await api.uploadDocument(
            activeWorkspace.id,
            file,
            topicInput
          );
          toast.success(
            `Indexed "${uploaded.title}" (${uploaded.chunk_count} chunks)`
          );
        }
        await loadDocs();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setUploading(false);
      }
    },
    [activeWorkspace, topicInput, loadDocs]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/markdown": [".md"],
      "text/plain": [".txt"],
      "application/pdf": [".pdf"],
      "application/json": [".json"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
        ".docx",
      ],
    },
  });

  async function handleInspectChunks(doc: StudyDocument) {
    setSelectedDoc(doc);
    try {
      const data = await api.getDocumentChunks(doc.id);
      setChunks(data);
    } catch {
      toast.error("Failed to load chunks");
    }
  }

  async function handleDelete(doc: StudyDocument) {
    try {
      await api.deleteDocument(doc.id);
      toast.success(`Removed "${doc.title}"`);
      if (selectedDoc?.id === doc.id) {
        setSelectedDoc(null);
        setChunks([]);
      }
      await loadDocs();
    } catch {
      toast.error("Failed to delete document");
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Knowledge Library
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Upload PDF, DOCX, Markdown, JSON, or TXT study materials into Qdrant + BM25.
          </p>
        </div>

        <input
          value={topicInput}
          onChange={(e) => setTopicInput(e.target.value)}
          placeholder="Optional topic tag (auto-inferred if blank)"
          className="rounded-lg bg-[#11182C] border border-[#28375A] px-3 py-2 text-xs text-white w-64 focus:outline-none focus:border-sky-400"
        />
      </div>

      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition ${
          isDragActive
            ? "border-sky-400 bg-sky-500/10"
            : "border-[#28375A] bg-[#11182C]/60 hover:border-sky-400/50"
        }`}
      >
        <input {...getInputProps()} />
        <FileUp size={26} className="mx-auto text-sky-400 mb-2" />
        <p className="text-sm font-medium text-white">
          {uploading
            ? "Chunking and indexing into Qdrant..."
            : "Drag & drop study documents here, or click to browse"}
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Supports `.pdf`, `.docx`, `.md`, `.txt`, `.json` (up to 10 MB)
        </p>
      </div>

      {/* Library + Chunk Inspector */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className={`rounded-xl border p-4 transition ${
                selectedDoc?.id === doc.id
                  ? "border-sky-400/50 bg-[#172038]"
                  : "border-[#23304F] bg-[#11182C]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <BookOpen size={14} className="text-sky-400 shrink-0" />
                    <h3 className="font-display font-semibold text-sm text-white truncate">
                      {doc.title}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                    {doc.summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-mono text-slate-400">
                    <span className="px-2 py-0.5 rounded bg-[#0B1020] border border-[#23304F] text-sky-300">
                      {doc.topic}
                    </span>
                    <span>{doc.chunk_count} chunks</span>
                    <span>{doc.word_count} words</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleInspectChunks(doc)}
                    className="p-2 rounded-lg bg-[#0B1020] hover:bg-sky-500/15 text-slate-300 hover:text-sky-300 border border-[#23304F]"
                    title="Inspect chunks"
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    onClick={() => handleDelete(doc)}
                    className="p-2 rounded-lg bg-[#0B1020] hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 border border-[#23304F]"
                    title="Delete document"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#23304F] bg-[#11182C] p-4 space-y-3 h-fit max-h-[600px] overflow-y-auto">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Layers size={14} className="text-amber-400" />
            <span>
              {selectedDoc
                ? `Chunks: ${selectedDoc.title}`
                : "Select a document to inspect chunks"}
            </span>
          </div>
          {chunks.map((c) => (
            <div
              key={c.id}
              className="rounded-lg bg-[#0B1020] border border-[#23304F] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-sky-400">
                  #{c.chunk_index + 1} · {c.section_title}
                </span>
                <span className="text-slate-500">{c.token_count} tok</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                {c.content}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
