import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { useStudio } from "@/context/useStudio";
import { toast } from "sonner";

export function LoginPage() {
  const navigate = useNavigate();
  const { loginUser, enterDemoSession } = useStudio();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await loginUser(email, password);
      navigate("/workspace");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemo() {
    setSubmitting(true);
    try {
      await enterDemoSession();
      navigate("/workspace/tutor");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B1020] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#23304F] bg-[#11182C] p-7 space-y-6 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-sky-400 to-amber-400 flex items-center justify-center text-slate-950 font-bold">
            <Sparkles size={17} />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-white">
              Sign in to LUMINA
            </h1>
            <p className="text-xs text-slate-400">
              Resume your RAG study workspaces and notes
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full rounded-lg bg-[#0B1020] border border-[#28375A] px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg bg-[#0B1020] border border-[#28375A] px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-sm py-2.5 transition"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#23304F]" />
          <span className="mx-3 text-[11px] font-mono text-slate-500">OR</span>
          <div className="flex-grow border-t border-[#23304F]" />
        </div>

        <button
          onClick={handleDemo}
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#172038] hover:bg-[#1E2A4A] border border-sky-400/30 text-sky-300 font-medium text-sm py-2.5 transition"
        >
          <span>Continue as Demo Scholar</span>
          <ArrowRight size={15} />
        </button>

        <p className="text-center text-xs text-slate-400">
          New here?{" "}
          <Link to="/register" className="text-sky-400 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { registerUser } = useStudio();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await registerUser(name, email, password);
      navigate("/workspace");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B1020] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#23304F] bg-[#11182C] p-7 space-y-6 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-sky-400 to-amber-400 flex items-center justify-center text-slate-950 font-bold">
            <Sparkles size={17} />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-white">
              Create your Studio
            </h1>
            <p className="text-xs text-slate-400">
              Includes pre-loaded STEM study modules
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Full Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Anjali Mishra"
              className="w-full rounded-lg bg-[#0B1020] border border-[#28375A] px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="anjali@university.edu"
              className="w-full rounded-lg bg-[#0B1020] border border-[#28375A] px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 4 characters"
              className="w-full rounded-lg bg-[#0B1020] border border-[#28375A] px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-sm py-2.5 transition"
          >
            {submitting ? "Creating studio..." : "Create Account"}
          </button>
        </form>

        <p className="text-center text-xs text-slate-400">
          Already registered?{" "}
          <Link to="/login" className="text-sky-400 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
