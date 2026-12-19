import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bug,
  CheckCircle2,
  Droplets,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Settings,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import { agxApi, type AgxRole, type AgxSessionUser } from "../agxApi";

interface AgxAuthGateProps {
  onLoginSuccess: (token: string, user: AgxSessionUser) => void;
  onBackToBooking: () => void;
}

export function AgxAuthGate({ onLoginSuccess, onBackToBooking }: AgxAuthGateProps) {
  const [step, setStep] = useState<"role-select" | "login" | "forgot">("role-select");
  const [selectedRole, setSelectedRole] = useState<AgxRole>("maintenance");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState("");

  const handleSelectRole = (role: AgxRole) => {
    setSelectedRole(role);
    setError("");
    setForgotSuccess("");
    setEmail(role === "maintenance" ? "operator@v2vtech.com" : "");
    setPassword("");
    setStep("login");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await agxApi.login({
        email: email.trim(),
        password,
        role: selectedRole,
      });
      onLoginSuccess(res.token, res.user);
    } catch (err: any) {
      setError(err?.message || "Sign in failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setForgotSuccess("");
    setLoading(true);
    try {
      const res = await agxApi.requestForgotPassword(email.trim());
      setForgotSuccess(res.message);
    } catch (err: any) {
      setError(err?.message || "Could not submit reset request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#07110C] text-white"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* Background video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        poster="/v2v-bg.jpg"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full object-cover opacity-55"
      >
        <source src="/v2v-bg.mp4" type="video/mp4" />
      </video>
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-br from-[#07110C]/85 via-[#0B1611]/75 to-[#1B1035]/85" />

      {/* Top Header */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-md">
            <img src="/v2v-logo.png" alt="V2V Tech" className="h-full w-full object-contain" />
          </span>
          <div>
            <span
              className="block text-lg font-bold tracking-tight text-white"
              style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
            >
              V2V Tech
            </span>
            <span className="block text-xs text-emerald-300/90">
              Credential &amp; Service Management
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToBooking}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Slot Booking Portal
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1100px] flex-1 items-center justify-center px-5 py-8 sm:px-8">
        {step === "role-select" ? (
          <div className="w-full max-w-3xl text-center">
            <h1
              className="text-3xl font-bold tracking-tight text-white sm:text-4xl"
              style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
            >
              Select Your Role
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Choose your portal to access V2V-AGX Credential &amp; Service Management
            </p>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
              {/* Admin Role Card */}
              <div className="flex flex-col justify-between rounded-3xl border border-violet-400/30 bg-gradient-to-b from-[#2E1065]/80 to-[#0F172A]/90 p-8 text-center shadow-2xl backdrop-blur-xl transition-transform hover:-translate-y-1">
                <div>
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-500/20 text-violet-200 shadow-inner">
                    <ShieldCheck className="h-8 w-8" />
                  </div>
                  <h2
                    className="mt-5 text-2xl font-bold text-white"
                    style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                  >
                    Admin
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Monitor, view reports &amp; overall system supervision only.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectRole("admin")}
                  className="mt-7 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] px-5 py-2.5 text-sm font-bold text-white shadow-[0_0_20px_rgba(124,58,237,0.45)] transition-all hover:opacity-95"
                >
                  Login as Admin
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* App Maintenance Role Card */}
              <div className="flex flex-col justify-between rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-[#064E3B]/70 to-[#0F172A]/90 p-8 text-center shadow-2xl backdrop-blur-xl transition-transform hover:-translate-y-1">
                <div>
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/20 text-emerald-200 shadow-inner">
                    <Settings className="h-8 w-8" />
                  </div>
                  <h2
                    className="mt-5 text-2xl font-bold text-white"
                    style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                  >
                    App Maintenance
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Create credentials, manage users, handle complaints &amp; operational tasks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectRole("maintenance")}
                  className="mt-7 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 py-2.5 text-sm font-bold text-white shadow-[0_0_20px_rgba(16,185,129,0.45)] transition-all hover:opacity-95"
                >
                  Login as App Maintenance
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-white/20 bg-white/95 text-[#132219] shadow-2xl backdrop-blur-xl lg:grid-cols-12">
            {/* Left Info Column */}
            <div className="flex flex-col justify-between bg-gradient-to-br from-[#0B1F16] via-[#123524] to-[#1D1142] p-8 text-white lg:col-span-5 sm:p-10">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white p-1">
                    <img src="/v2v-logo.png" alt="V2V Tech" className="h-full w-full object-contain" />
                  </span>
                  <div>
                    <p className="text-sm font-bold">V2V Tech</p>
                    <p className="text-[10px] text-emerald-300">Vision To Value Technologies</p>
                  </div>
                </div>

                <h2
                  className="mt-6 text-2xl font-bold leading-snug"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  Solar-Powered Smart AgriTech for Sustainable Agriculture
                </h2>

                <ul className="mt-6 space-y-3 text-sm text-emerald-100/90">
                  <li className="flex items-center gap-2.5">
                    <Sprout className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>Smart Irrigation</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Droplets className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>Fertigation</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Bug className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>AI Pest Detection</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <BarChart3 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>M&amp;E Reporting</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep("role-select");
                  setError("");
                  setForgotSuccess("");
                }}
                className="mt-8 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Switch Role ({selectedRole === "admin" ? "Admin" : "App Maintenance"})
              </button>
            </div>

            {/* Right Sign In / Forgot Password Column */}
            <div className="p-8 lg:col-span-7 sm:p-10">
              <div className="flex flex-col items-center text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DDE3D8] bg-[#F7F8F5] p-2 shadow-xs">
                  <img src="/v2v-logo.png" alt="V2V Tech" className="h-full w-full object-contain" />
                </span>
                <h1
                  className="mt-3 text-2xl font-bold text-[#132219]"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  V2V Tech
                </h1>
                <p className="text-xs font-medium text-[#596D60]">
                  {step === "forgot"
                    ? "Reset / Forgot Password Request"
                    : selectedRole === "admin"
                    ? "Admin Monitoring Portal Sign In"
                    : "App Maintenance Portal Sign In"}
                </p>
              </div>

              {step === "forgot" ? (
                <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="agx-forgot-email" className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">
                      Registered Email ID
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A998F]" />
                      <input
                        id="agx-forgot-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your registered Email ID"
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] bg-white pl-10 pr-4 text-sm text-[#132219] focus:border-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {forgotSuccess && (
                    <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{forgotSuccess}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] px-5 py-2.5 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50"
                  >
                    {loading ? "Submitting..." : "Submit Reset Request"}
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setStep("login");
                        setError("");
                      }}
                      className="text-xs font-semibold text-[#7C3AED] hover:underline"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="agx-email" className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">
                      Email ID
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A998F]" />
                      <input
                        id="agx-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={selectedRole === "admin" ? "Enter admin email" : "operator@v2vtech.com"}
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] bg-white pl-10 pr-4 text-sm text-[#132219] focus:border-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="agx-password" className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A998F]" />
                      <input
                        id="agx-password"
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] bg-white pl-10 pr-10 text-sm text-[#132219] focus:border-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A998F] hover:text-[#132219]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {selectedRole === "maintenance" && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-[11px] text-[#15663E]">
                      Default Operator: <strong className="font-mono">operator@v2vtech.com</strong> · Password:{" "}
                      <strong className="font-mono">V2V@Maintenance2026</strong>
                    </div>
                  )}

                  {error && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] px-5 py-2.5 text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95 disabled:opacity-50"
                  >
                    {loading ? "Signing In..." : "Sign In"}
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setStep("forgot");
                        setError("");
                      }}
                      className="text-xs font-semibold text-[#7C3AED] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 py-4 text-center text-xs text-white/60">
        © {new Date().getFullYear()} V2V Tech · V2V-AGX Credential &amp; Service Management
      </footer>
    </div>
  );
}
