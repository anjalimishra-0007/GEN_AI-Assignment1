import { useEffect, useState } from "react";
import { CheckCircle2, FlaskConical, RefreshCw, XCircle } from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { api } from "@/lib/api";
import type { QuizQuestion } from "@/types";
import { toast } from "sonner";

export default function PracticePage() {
  const { activeWorkspace } = useStudio();
  const [topic, setTopic] = useState("All Topics");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState<{
    score_pct: number;
    correct_count: number;
    total_questions: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<
    Array<{
      id: string;
      topic: string;
      score_pct: number;
      correct_count: number;
      total_questions: number;
      created_at: string;
    }>
  >([]);

  useEffect(() => {
    if (!activeWorkspace) return;
    api.quizHistory(activeWorkspace.id).then(setHistory).catch(() => {});
  }, [activeWorkspace]);

  async function handleGenerate() {
    if (!activeWorkspace) return;
    setLoading(true);
    setSubmitted(null);
    setAnswers({});
    try {
      const qs = await api.generateQuiz(activeWorkspace.id, topic, 4);
      setQuestions(qs);
      if (qs.length === 0) {
        toast.info("Upload study documents first to generate practice questions.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Quiz generation failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit() {
    if (!activeWorkspace || questions.length === 0) return;
    const payload = questions.map((q) => ({
      question_id: q.id,
      concept_name: q.concept_name,
      selected_index: answers[q.id] ?? -1,
      correct_index: q.correct_index,
    }));
    try {
      const res = await api.submitQuiz(activeWorkspace.id, topic, payload);
      setSubmitted(res);
      toast.success(`Scored ${res.score_pct}% (${res.correct_count}/${res.total_questions})`);
      const hist = await api.quizHistory(activeWorkspace.id);
      setHistory(hist);
    } catch {
      toast.error("Failed to submit quiz");
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Adaptive Practice Lab
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Generate grounded multiple-choice drills from your library to reinforce mastery.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="rounded-lg bg-[#11182C] border border-[#28375A] px-3 py-2 text-xs text-white"
          >
            <option>All Topics</option>
            <option>Machine Learning</option>
            <option>RAG & Information Retrieval</option>
            <option>Algorithms</option>
            <option>Thermodynamics</option>
          </select>

          <button
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs px-4 py-2 transition"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>{loading ? "Generating..." : "Generate Quiz"}</span>
          </button>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-2xl border border-[#23304F] bg-[#11182C] p-10 text-center space-y-3">
          <FlaskConical size={28} className="mx-auto text-amber-400" />
          <h2 className="font-display text-base font-semibold text-white">
            Ready to test your understanding?
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click <strong>Generate Quiz</strong> to create a grounded 4-question drill
            sourced directly from your indexed documents and concept nodes.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, qIdx) => {
            const picked = answers[q.id];
            return (
              <div
                key={q.id}
                className="rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-3"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>
                    Question {qIdx + 1} · {q.concept_name}
                  </span>
                  <span className="text-sky-400">{q.source_title}</span>
                </div>
                <p className="text-sm font-medium text-white">{q.prompt}</p>

                <div className="space-y-2">
                  {q.options.map((opt, idx) => {
                    const isPicked = picked === idx;
                    const isCorrect = idx === q.correct_index;
                    let cls =
                      "border-[#28375A] bg-[#0B1020] text-slate-300 hover:border-sky-400/40";
                    if (submitted) {
                      if (isCorrect) {
                        cls = "border-emerald-400/60 bg-emerald-500/15 text-emerald-200";
                      } else if (isPicked) {
                        cls = "border-rose-400/60 bg-rose-500/15 text-rose-200";
                      }
                    } else if (isPicked) {
                      cls = "border-sky-400 bg-sky-500/15 text-white";
                    }

                    return (
                      <button
                        key={idx}
                        disabled={!!submitted}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: idx }))
                        }
                        className={`w-full text-left rounded-lg border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 transition ${cls}`}
                      >
                        <span>{opt}</span>
                        {submitted && isCorrect && (
                          <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                        )}
                        {submitted && isPicked && !isCorrect && (
                          <XCircle size={14} className="text-rose-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <div className="rounded-lg bg-[#0B1020] border border-[#23304F] p-3 text-xs text-slate-300">
                    <strong className="text-amber-300">Explanation: </strong>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {!submitted ? (
            <button
              onClick={handleSubmit}
              className="rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-sm px-6 py-2.5 transition"
            >
              Submit Answers & Update Mastery
            </button>
          ) : (
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 flex items-center justify-between">
              <div>
                <div className="font-display font-bold text-lg text-white">
                  Score: {submitted.score_pct}%
                </div>
                <div className="text-xs text-emerald-200">
                  {submitted.correct_count} of {submitted.total_questions} correct ·
                  Concept mastery updated!
                </div>
              </div>
              <button
                onClick={handleGenerate}
                className="rounded-lg bg-sky-400 text-slate-950 font-semibold text-xs px-4 py-2"
              >
                Next Drill
              </button>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-3">
          <h3 className="font-display font-semibold text-sm text-white">
            Recent Attempts
          </h3>
          <div className="grid sm:grid-cols-3 gap-2.5">
            {history.slice(0, 6).map((h) => (
              <div
                key={h.id}
                className="rounded-lg bg-[#0B1020] border border-[#23304F] p-3 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-medium text-white">{h.topic}</div>
                  <div className="text-[11px] text-slate-400">
                    {h.correct_count}/{h.total_questions} correct
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-sky-400">
                  {h.score_pct}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
