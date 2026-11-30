import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Compass,
  FlaskConical,
  GitBranch,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
  StickyNote,
} from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { api } from "@/lib/api";
import { toast } from "sonner";

const NAV_ITEMS = [
  { to: "/workspace", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/workspace/tutor", label: "AI Tutor", icon: MessageSquare, end: false },
  { to: "/workspace/library", label: "Knowledge Library", icon: BookOpen, end: false },
  { to: "/workspace/practice", label: "Practice Lab", icon: FlaskConical, end: false },
  { to: "/workspace/concepts", label: "Concept Atlas", icon: GitBranch, end: false },
  { to: "/workspace/notes", label: "Study Notes", icon: StickyNote, end: false },
  { to: "/workspace/analytics", label: "Mastery & Telemetry", icon: BarChart3, end: false },
  { to: "/workspace/settings", label: "Settings", icon: Settings, end: false },
];

export function AppShell() {
  const {
    user,
    workspaces,
    activeWorkspace,
    setActiveWorkspaceId,
    refreshWorkspaces,
    logout,
  } = useStudio();
  const navigate = useNavigate();
  const [creatingWs, setCreatingWs] = useState(false);
  const [wsName, setWsName] = useState("");
  const [wsSubject, setWsSubject] = useState("");
  const [llmStatus, setLlmStatus] = useState<string>("");

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setLlmStatus(
          h.llm_configured ? `${h.llm_provider}/${h.llm_model}` : "Local Synthesis Preview"
        );
      })
      .catch(() => setLlmStatus("Offline"));
  }, []);

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!wsName.trim()) return;
    try {
      const ws = await api.createWorkspace({
        name: wsName.trim(),
        subject: wsSubject.trim() || "General STEM",
        description: "Custom study workspace",
      });
      await refreshWorkspaces();
      setActiveWorkspaceId(ws.id);
      setWsName("");
      setWsSubject("");
      setCreatingWs(false);
      toast.success(`Created workspace "${ws.name}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create workspace");
    }
  }

  return (
    <div className="min-h-screen flex bg-[#0B1020] text-slate-100">
      {/* Sidebar */}
      <aside className="w-64 border-r border-[#23304F] bg-[#0E1528] flex flex-col shrink-0">
        <div className="px-4 py-4 border-b border-[#23304F] flex items-center justify-between">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-400 to-amber-400 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-sky-500/20">
              <Sparkles size={16} />
            </div>
            <div>
              <div className="font-display font-bold tracking-tight text-sm text-white">
                LUMINA
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-sky-400">
                Study Studio
              </div>
            </div>
          </button>
        </div>

        {/* Workspace Switcher */}
        <div className="p-3 border-b border-[#23304F]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              Active Workspace
            </span>
            <button
              onClick={() => setCreatingWs((v) => !v)}
              className="text-sky-400 hover:text-sky-300 p-0.5 rounded"
              title="New workspace"
            >
              <Plus size={14} />
            </button>
          </div>
          <select
            value={activeWorkspace?.id ?? ""}
            onChange={(e) => setActiveWorkspaceId(e.target.value)}
            className="w-full rounded-lg bg-[#16203A] border border-[#28375A] px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>

          {creatingWs && (
            <form onSubmit={handleCreateWorkspace} className="mt-2 space-y-1.5">
              <input
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                placeholder="Workspace name..."
                className="w-full rounded bg-[#0B1020] border border-[#28375A] px-2 py-1 text-xs text-white"
              />
              <input
                value={wsSubject}
                onChange={(e) => setWsSubject(e.target.value)}
                placeholder="Subject (e.g. Linear Algebra)"
                className="w-full rounded bg-[#0B1020] border border-[#28375A] px-2 py-1 text-xs text-white"
              />
              <button
                type="submit"
                className="w-full rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-medium text-xs py-1"
              >
                Create
              </button>
            </form>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-sky-500/15 text-sky-300 border border-sky-400/25"
                      : "text-slate-400 hover:text-slate-100 hover:bg-[#16203A]/70 border border-transparent"
                  }`
                }
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer Status + User */}
        <div className="p-3 border-t border-[#23304F] space-y-2.5">
          <div className="px-2.5 py-2 rounded-lg bg-[#11182C] border border-[#23304F]">
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
              <Compass size={11} className="text-amber-400" />
              <span>Engine</span>
            </div>
            <div className="text-[11px] font-mono text-slate-200 truncate mt-0.5">
              {llmStatus || "Connecting..."}
            </div>
          </div>

          <div className="flex items-center justify-between px-1">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-100 truncate">
                {user?.name || "Scholar"}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {user?.email}
              </div>
            </div>
            <button
              onClick={() => {
                logout();
                navigate("/");
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
              title="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}
