import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStudio } from "@/context/useStudio";
import { api } from "@/lib/api";
import type { AnalyticsData } from "@/types";

export default function AnalyticsPage() {
  const { activeWorkspace } = useStudio();
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    if (!activeWorkspace) return;
    api.analytics(activeWorkspace.id).then(setData).catch(() => {});
  }, [activeWorkspace]);

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Mastery & RAG Telemetry
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Track topic mastery progression, quiz scores, and hybrid retrieval speed.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-4">
          <h2 className="font-display font-semibold text-sm text-white">
            Topic Mastery (%)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.topic_mastery ?? []}>
                <CartesianGrid stroke="#23304F" strokeDasharray="3 3" />
                <XAxis dataKey="topic" tick={{ fill: "#94A3B8", fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "#0B1020",
                    border: "1px solid #23304F",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="mastery_pct" fill="#38BDF8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#23304F] bg-[#11182C] p-5 space-y-4">
          <h2 className="font-display font-semibold text-sm text-white">
            Practice Quiz Trend (%)
          </h2>
          <div className="h-64">
            {data && data.quiz_trend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.quiz_trend}>
                  <CartesianGrid stroke="#23304F" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fill: "#94A3B8", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#94A3B8", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: "#0B1020",
                      border: "1px solid #23304F",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score_pct"
                    stroke="#34D399"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Complete a quiz in Practice Lab to plot your score trend.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
