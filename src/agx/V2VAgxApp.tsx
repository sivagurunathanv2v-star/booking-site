import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { agxApi, type AgxSessionUser } from "./agxApi";
import { AgxAuthGate } from "./components/AgxAuthGate";
import { AppMaintenancePortal } from "./components/AppMaintenancePortal";
import { AdminMonitoringPortal } from "./components/AdminMonitoringPortal";

export default function V2VAgxApp() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activateToken = searchParams.get("activate");

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AgxSessionUser | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [activating, setActivating] = useState(false);
  const [activateError, setActivateError] = useState("");
  const [activateSuccess, setActivateSuccess] = useState("");

  const handleBackToBooking = () => {
    navigate("/");
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
  };

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activateToken) return;
    setActivateError("");
    if (newPassword.length < 8) {
      setActivateError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setActivateError("Passwords do not match.");
      return;
    }
    setActivating(true);
    try {
      const res = await agxApi.activateAccount(activateToken, newPassword);
      setActivateSuccess(res.message);
    } catch (err: any) {
      setActivateError(err?.message || "Activation failed.");
    } finally {
      setActivating(false);
    }
  };

  if (activateToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#0F0720] via-[#1B1035] to-[#07110C] px-4 py-10 text-white">
        <div className="w-full max-w-md rounded-3xl border border-violet-400/35 bg-[#140B29]/95 p-7 shadow-[0_0_40px_rgba(139,92,246,0.25)]">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-500/20 text-emerald-300">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-lg font-bold">V2V Tech Account Activation</h1>
              <p className="text-xs text-violet-200/75">Initialize your secure password</p>
            </div>
          </div>

          {activateSuccess ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-xs text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>{activateSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  searchParams.delete("activate");
                  setSearchParams(searchParams);
                }}
                className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-bold text-white"
              >
                Continue to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleActivateSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">New Strong Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#0D071A] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Confirm Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#0D071A] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              {activateError && (
                <p className="rounded-xl border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                  {activateError}
                </p>
              )}
              <button
                type="submit"
                disabled={activating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" />
                {activating ? "Activating..." : "Activate Account & Save Password"}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <AgxAuthGate
        onLoginSuccess={(newToken, newUser) => {
          setToken(newToken);
          setUser(newUser);
        }}
        onBackToBooking={handleBackToBooking}
      />
    );
  }

  if (user.role === "admin") {
    return (
      <AdminMonitoringPortal
        token={token}
        user={user}
        onSignOut={handleSignOut}
        onBackToBooking={handleBackToBooking}
      />
    );
  }

  return (
    <AppMaintenancePortal
      token={token}
      user={user}
      onSignOut={handleSignOut}
      onBackToBooking={handleBackToBooking}
    />
  );
}
