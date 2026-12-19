import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Info,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  agxApi,
  type AgxAdminAuthorityRecord,
  type AgxComplaintAuditLog,
  type AgxComplaintRecord,
  type AgxCorrectionRequestRecord,
  type AgxDashboardData,
  type AgxSessionUser,
  type AgxTermsAcceptanceRecord,
  type AgxUserRecord,
  type AgxWeeklyReportRecord,
} from "../agxApi";
import { exportWeeklyReportCsv, exportWeeklyReportPdf, parseReportBreakdown } from "../reportExport";

type AdminTab = "dashboard" | "credentials" | "authorities" | "complaints" | "reports" | "activity";

interface AdminMonitoringPortalProps {
  token: string;
  user: AgxSessionUser;
  onSignOut: () => void;
  onBackToBooking: () => void;
}

const WEEK_OPTIONS = [
  "01 Dec - 07 Dec 2026",
  "08 Dec - 14 Dec 2026",
  "15 Dec - 21 Dec 2026",
];

export function AdminMonitoringPortal({
  token,
  user,
  onSignOut,
  onBackToBooking,
}: AdminMonitoringPortalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const [selectedWeek, setSelectedWeek] = useState(WEEK_OPTIONS[0]);
  const [dashboard, setDashboard] = useState<AgxDashboardData | null>(null);
  const [users, setUsers] = useState<AgxUserRecord[]>([]);
  const [authorities, setAuthorities] = useState<AgxAdminAuthorityRecord[]>([]);
  const [complaints, setComplaints] = useState<AgxComplaintRecord[]>([]);
  const [reports, setReports] = useState<AgxWeeklyReportRecord[]>([]);
  const [termsAcceptances, setTermsAcceptances] = useState<AgxTermsAcceptanceRecord[]>([]);
  const [corrections, setCorrections] = useState<AgxCorrectionRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Complaint monitoring (read-only) & Correction Request state
  const [complaintFilter, setComplaintFilter] = useState<"all" | "unresolved" | "escalated">("all");
  const [viewingComplaint, setViewingComplaint] = useState<AgxComplaintRecord | null>(null);
  const [complaintAudit, setComplaintAudit] = useState<AgxComplaintAuditLog[]>([]);
  const [corrTargetType, setCorrTargetType] = useState("complaint");
  const [corrTargetRef, setCorrTargetRef] = useState("");
  const [corrTitle, setCorrTitle] = useState("");
  const [corrMessage, setCorrMessage] = useState("");
  const [sendingCorrection, setSendingCorrection] = useState(false);
  const [correctionFeedback, setCorrectionFeedback] = useState("");

  // Weekly Credentials filters
  const [credSearch, setCredSearch] = useState("");
  const [credRoleFilter, setCredRoleFilter] = useState("All");

  // Higher Authority Admin creation state
  const [authName, setAuthName] = useState("");
  const [authDesignation, setAuthDesignation] = useState("Director / Higher Authority");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [creatingAuth, setCreatingAuth] = useState(false);
  const [authError, setAuthError] = useState("");
  const [createdAuthorityResult, setCreatedAuthorityResult] = useState<{
    email: string;
    password: string;
    name: string;
  } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dashData, usersData, authData, complaintsData, reportsData, termsData, correctionsData] = await Promise.all([
        agxApi.getDashboard(token, selectedWeek),
        agxApi.getUsers(token),
        agxApi.getAdminAuthorities(token),
        agxApi.getComplaints(token),
        agxApi.getWeeklyReports(token),
        agxApi.getTermsAcceptances(token),
        agxApi.getCorrectionRequests(token),
      ]);
      setDashboard(dashData);
      setUsers(usersData);
      setAuthorities(authData);
      setComplaints(complaintsData);
      setReports(reportsData);
      setTermsAcceptances(termsData);
      setCorrections(correctionsData);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [selectedWeek]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (credRoleFilter !== "All") {
        const displayType = u.sub_role || u.user_type;
        if (u.user_type !== credRoleFilter && displayType !== credRoleFilter) return false;
      }
      if (credSearch.trim()) {
        const q = credSearch.trim().toLowerCase();
        return (
          u.full_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.company_id.toLowerCase().includes(q) ||
          (u.house_no || "").toLowerCase().includes(q) ||
          u.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, credRoleFilter, credSearch]);

  const handleExportWeeklyCsv = () => {
    const headers = [
      "S.No",
      "Role",
      "Sub Role",
      "Name",
      "Mail ID",
      "Company/Shop ID",
      "House No",
      "Contact",
      "Address",
      "Location",
      "Status",
      "Created At",
    ];
    const rows = filteredUsers.map((u, idx) => [
      idx + 1,
      u.user_type,
      u.sub_role || "",
      u.full_name,
      u.email,
      u.company_id || "",
      u.house_no || "",
      u.contact_number,
      u.address,
      u.location,
      u.status,
      u.created_at,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `v2v-weekly-credentials-${selectedWeek.replace(/\s+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateAuthority = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAuth(true);
    setAuthError("");
    setCreatedAuthorityResult(null);
    try {
      const res = await agxApi.createAdminAuthority(token, {
        fullName: authName,
        designation: authDesignation,
        email: authEmail,
        password: authPassword || undefined,
      });
      setCreatedAuthorityResult({
        email: res.data.authority.email,
        password: res.data.password,
        name: res.data.authority.full_name,
      });
      setAuthName("");
      setAuthEmail("");
      setAuthPassword("");
      await loadAll();
    } catch (err: any) {
      setAuthError(err?.message || "Failed to create higher authority login.");
    } finally {
      setCreatingAuth(false);
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: any }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "credentials", label: "Weekly Credentials List", icon: Users },
    { id: "authorities", label: "Higher Authority Logins", icon: ShieldCheck },
    { id: "complaints", label: "View Complaints", icon: MessageSquareWarning },
    { id: "reports", label: "Weekly Reports", icon: BarChart3 },
    { id: "activity", label: "App Maintenance Activity", icon: Activity },
  ];

  return (
    <div
      className="flex min-h-screen bg-[#F3F4F8] text-[#132219]"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-gradient-to-b from-[#1E1038] via-[#28154B] to-[#120A24] text-white lg:flex print:hidden">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <img src="/v2v-logo.png" alt="V2V-AGX" className="h-full w-full object-contain" />
          </span>
          <div>
            <p className="text-base font-bold tracking-tight" style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}>
              V2V-AGX
            </p>
            <p className="text-[11px] text-violet-200/80">Admin Portal</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all ${
                  active
                    ? "bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white shadow-md"
                    : "text-violet-100/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2">
          <button
            type="button"
            onClick={onBackToBooking}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-violet-100 hover:bg-white/15"
          >
            Slot Booking Portal
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E4EC] bg-gradient-to-r from-[#1E1038] to-[#2D1854] px-5 py-3.5 text-white shadow-sm print:hidden">
          <div className="flex items-center gap-3 lg:hidden">
            <img src="/v2v-logo.png" alt="V2V" className="h-8 w-8 rounded-lg bg-white p-1" />
            <span className="font-bold">V2V-AGX Admin</span>
          </div>

          <div className="hidden lg:block">
            <p className="text-xs font-medium text-violet-200">
              V2V-AGX · Admin Supervision &amp; Higher Authority Management
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadAll}
              className="rounded-lg border border-white/15 bg-white/10 p-2 text-white hover:bg-white/20"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("activity")}
              className="rounded-lg border border-white/15 bg-white/10 p-2 text-white hover:bg-white/20"
              title="Activity Feed"
            >
              <Bell className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500 font-bold text-white">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="leading-tight">
                <p className="font-semibold">Admin</p>
                <p className="text-[10px] text-violet-200">(Super Admin)</p>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-[#E2E4EC] bg-white px-4 py-2 lg:hidden print:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeTab === item.id ? "bg-[#7C3AED] text-white" : "bg-[#F3F4F8] text-[#4A5D51]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-5 sm:p-8 space-y-6">
          {/* 1. DASHBOARD */}
          {activeTab === "dashboard" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1
                  className="text-2xl font-bold text-[#132219]"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  Admin Dashboard (Monitoring)
                </h1>
                <select
                  value={selectedWeek}
                  onChange={(e) => setSelectedWeek(e.target.value)}
                  className="h-10 rounded-xl border border-[#D4D8E2] bg-white px-3.5 text-xs font-semibold"
                >
                  {WEEK_OPTIONS.map((w) => (
                    <option key={w} value={w}>
                      Week: {w}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                <div className="rounded-2xl bg-gradient-to-br from-[#312E81] to-[#1E1B4B] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.activeUsers ?? 0}</p>
                  <p className="mt-1 text-xs text-indigo-200">Total Users</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.credentialsCreated ?? 0}</p>
                  <p className="mt-1 text-xs text-violet-100">New Credentials</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#D97706] to-[#B45309] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.complaintsReceived ?? 0}</p>
                  <p className="mt-1 text-xs text-amber-100">Total Complaints</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#15803D] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.resolvedComplaints ?? 0}</p>
                  <p className="mt-1 text-xs text-green-100">Resolved</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#EF4444] to-[#B91C1C] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.pendingComplaints ?? 0}</p>
                  <p className="mt-1 text-xs text-red-100">Pending</p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-[#132219]">
                  App Maintenance Activity (This Week)
                </h2>
                <ul className="mt-4 space-y-3 text-sm">
                  {(dashboard?.activities || []).slice(0, 6).map((act) => (
                    <li key={act.id} className="flex items-start gap-2.5 text-[#2A3B31]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{act.description}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] px-5 py-4 text-xs font-medium text-white shadow-md">
                <Info className="h-5 w-5 shrink-0" />
                <span>
                  Note: Admin can view and monitor the weekly full credential list and create Higher Authority admin logins. All user credential creation and complaint resolution are performed by App Maintenance.
                </span>
              </div>
            </>
          )}

          {/* 2. WEEKLY FULL CREDENTIAL LIST */}
          {activeTab === "credentials" && (
            <div className="space-y-4 rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-[#132219]">
                    Weekly Full Credential List ({filteredUsers.length})
                  </h1>
                  <p className="text-xs text-[#596D60]">
                    Complete list of all credentials created by App Maintenance for {selectedWeek}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportWeeklyCsv}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white hover:bg-[#6D28D9]"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export Weekly List (CSV)
                </button>
              </div>

              <div className="flex flex-wrap gap-3">
                <select
                  value={credRoleFilter}
                  onChange={(e) => setCredRoleFilter(e.target.value)}
                  className="h-10 rounded-xl border border-[#D4D8E2] bg-white px-3 text-xs font-semibold"
                >
                  <option value="All">All Roles</option>
                  <option value="Maintenance Person">Maintenance Person</option>
                  <option value="Farmer">Farmer</option>
                  <option value="Customer">Customer</option>
                  <option value="Bulk Buyer">Bulk Buyer</option>
                  <option value="MSME">MSME</option>
                  <option value="Supervisor">Supervisor</option>
                  <option value="Package Man">Package Man</option>
                  <option value="Delivery Partner">Delivery Partner</option>
                </select>
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A998F]" />
                  <input
                    type="text"
                    placeholder="Search by Name, Mail ID, ID, House No, or Location..."
                    value={credSearch}
                    onChange={(e) => setCredSearch(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#D4D8E2] pl-9 pr-3 text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#4C1D95] text-white">
                      <th className="rounded-l-lg px-3 py-3">S.No</th>
                      <th className="px-3 py-3">Role</th>
                      <th className="px-3 py-3">Name</th>
                      <th className="px-3 py-3">Mail ID</th>
                      <th className="px-3 py-3">ID / House No</th>
                      <th className="px-3 py-3">Contact</th>
                      <th className="px-3 py-3">Address &amp; Location</th>
                      <th className="rounded-r-lg px-3 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECF2]">
                    {filteredUsers.map((u, idx) => (
                      <tr key={u.id}>
                        <td className="px-3 py-3 font-mono">{idx + 1}</td>
                        <td className="px-3 py-3 font-semibold">{u.sub_role || u.user_type}</td>
                        <td className="px-3 py-3 font-semibold">{u.full_name}</td>
                        <td className="px-3 py-3">{u.email}</td>
                        <td className="px-3 py-3 font-mono">
                          {u.house_no ? `House: ${u.house_no}` : u.company_id || "—"}
                        </td>
                        <td className="px-3 py-3">{u.contact_number}</td>
                        <td className="px-3 py-3 text-[#4A5D51]">
                          {u.address ? `${u.address}, ` : ""}
                          {u.location}
                        </td>
                        <td className="px-3 py-3">
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            {u.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2b. HIGHER AUTHORITY ADMIN LOGINS */}
          {activeTab === "authorities" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-5">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#132219]">
                  <UserPlus className="h-4 w-4 text-[#7C3AED]" />
                  Create Higher Authority Admin Login
                </h2>
                <p className="mt-1 text-xs text-[#596D60]">
                  Create Admin credentials and hand them over to higher authorities for system supervision.
                </p>

                {createdAuthorityResult && (
                  <div className="mt-4 rounded-xl border border-emerald-400 bg-emerald-50 p-4 text-xs text-emerald-950">
                    <p className="font-bold">Admin Login Created for {createdAuthorityResult.name}</p>
                    <p className="mt-1 font-mono">Email: {createdAuthorityResult.email}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="font-mono font-bold">Password: {createdAuthorityResult.password}</span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(createdAuthorityResult.password)}
                        className="rounded bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white"
                      >
                        <Copy className="inline h-3 w-3 mr-1" />
                        Copy
                      </button>
                    </div>
                  </div>
                )}

                <form onSubmit={handleCreateAuthority} className="mt-4 space-y-3 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold">Authority Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dr. R. Murugan"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#C9D3C3] px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Designation *</label>
                    <input
                      type="text"
                      required
                      placeholder="Director / Higher Authority"
                      value={authDesignation}
                      onChange={(e) => setAuthDesignation(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#C9D3C3] px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Admin Mail ID *</label>
                    <input
                      type="email"
                      required
                      placeholder="authority@v2vtech.com"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#C9D3C3] px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">
                      Password (min 8 chars, leave blank to auto-generate)
                    </label>
                    <input
                      type="text"
                      placeholder="Optional custom password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#C9D3C3] px-3"
                    />
                  </div>

                  {authError && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-800">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={creatingAuth}
                    className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                  >
                    {creatingAuth ? "Creating..." : "Create Higher Authority Login"}
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-7">
                <h2 className="text-base font-bold text-[#132219]">
                  Higher Authority Admin Accounts ({authorities.length})
                </h2>
                <div className="mt-4 space-y-2.5 text-xs">
                  {authorities.length === 0 ? (
                    <p className="text-[#596D60]">No additional higher authority logins created yet.</p>
                  ) : (
                    authorities.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAECF2] bg-[#F9FAFC] p-3.5"
                      >
                        <div>
                          <p className="font-bold text-[#132219]">
                            {a.full_name} · <span className="text-[#6D28D9]">{a.designation}</span>
                          </p>
                          <p className="text-[#596D60]">{a.email}</p>
                        </div>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                          {a.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3. VIEW COMPLAINTS (READ-ONLY) */}
          {activeTab === "complaints" && (
            <div className="space-y-4 rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-[#132219]">View Complaints (Read-Only Monitoring)</h1>
                  <p className="text-xs text-[#596D60]">
                    Monitor unresolved and escalated complaints. Operational resolution remains with App Maintenance.
                  </p>
                </div>
                <div className="flex gap-1.5 text-xs font-semibold">
                  {[
                    { id: "all", label: `All (${complaints.length})` },
                    {
                      id: "unresolved",
                      label: `Unresolved (${complaints.filter((c) => !["Resolved", "Closed"].includes(c.status)).length})`,
                    },
                    {
                      id: "escalated",
                      label: `Escalated (${complaints.filter((c) => c.status === "Escalated").length})`,
                    },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setComplaintFilter(f.id as any)}
                      className={`rounded-lg px-3 py-1.5 ${
                        complaintFilter === f.id
                          ? "bg-[#7C3AED] text-white"
                          : "bg-[#F3F4F8] text-[#4A5D51] hover:text-[#132219]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#4C1D95] text-white">
                      <th className="rounded-l-lg px-3 py-3">Complaint ID</th>
                      <th className="px-3 py-3">Raised By</th>
                      <th className="px-3 py-3">User Type</th>
                      <th className="px-3 py-3">Against</th>
                      <th className="px-3 py-3">Issue / Title</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="rounded-r-lg px-3 py-3">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECF2]">
                    {complaints
                      .filter((c) => {
                        if (complaintFilter === "unresolved") return !["Resolved", "Closed"].includes(c.status);
                        if (complaintFilter === "escalated") return c.status === "Escalated";
                        return true;
                      })
                      .map((c) => (
                        <tr key={c.id} className="hover:bg-[#F9FAFC]">
                          <td className="px-3 py-3 font-mono font-bold text-[#4C1D95]">{c.complaint_code}</td>
                          <td className="px-3 py-3 font-semibold">{c.raised_by}</td>
                          <td className="px-3 py-3">{c.user_type}</td>
                          <td className="px-3 py-3">{c.against_role}</td>
                          <td className="px-3 py-3 max-w-xs truncate">{c.issue_title || c.issue_description}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                c.status === "Resolved" || c.status === "Closed"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : c.status === "Escalated" || c.status === "Reopened"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-violet-100 text-violet-800"
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={async () => {
                                setViewingComplaint(c);
                                try {
                                  const logs = await agxApi.getComplaintAudit(token, c.id);
                                  setComplaintAudit(logs);
                                } catch {
                                  setComplaintAudit([]);
                                }
                              }}
                              className="rounded-lg border border-[#D4D8E2] bg-white px-2.5 py-1 font-semibold text-[#4C1D95] hover:border-[#7C3AED]"
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. WEEKLY REPORTS */}
          {activeTab === "reports" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-[#132219]">Submitted Weekly Reports</h1>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border bg-white px-4 py-2 text-xs font-bold hover:border-[#7C3AED] print:hidden"
                >
                  <Download className="h-4 w-4" />
                  Print Page
                </button>
              </div>
              {reports.map((rep) => {
                const parsed = parseReportBreakdown(rep.breakdown_json);
                return (
                  <div key={rep.id} className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                      <div>
                        <h2 className="text-base font-bold text-[#4C1D95]">Week: {rep.week_label}</h2>
                        <span className="text-xs text-[#596D60]">Submitted by {rep.submitted_by}</span>
                      </div>
                      <div className="flex gap-2 print:hidden">
                        <button
                          type="button"
                          onClick={() => exportWeeklyReportCsv(rep)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D8E2] bg-white px-3 py-1.5 text-xs font-semibold text-[#132219] hover:border-[#7C3AED]"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                          Export CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => exportWeeklyReportPdf(rep)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D8E2] bg-white px-3 py-1.5 text-xs font-semibold text-[#132219] hover:border-[#7C3AED]"
                        >
                          <Download className="h-3.5 w-3.5 text-violet-600" />
                          Export PDF
                        </button>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 lg:grid-cols-7">
                      <div className="rounded-xl bg-[#F5F3FF] p-3">
                        <p className="text-[#596D60]">Credentials</p>
                        <p className="text-xl font-bold text-[#4C1D95]">{rep.credentials_created}</p>
                      </div>
                      <div className="rounded-xl bg-[#FFFBEB] p-3">
                        <p className="text-[#596D60]">Complaints</p>
                        <p className="text-xl font-bold text-[#B45309]">{rep.total_complaints}</p>
                      </div>
                      <div className="rounded-xl bg-[#F0FDF4] p-3">
                        <p className="text-[#596D60]">Resolved</p>
                        <p className="text-xl font-bold text-[#15803D]">{rep.resolved_complaints}</p>
                      </div>
                      <div className="rounded-xl bg-[#FEF2F2] p-3">
                        <p className="text-[#596D60]">Pending</p>
                        <p className="text-xl font-bold text-[#B91C1C]">{rep.pending_complaints}</p>
                      </div>
                      <div className="rounded-xl bg-red-50 p-3">
                        <p className="text-[#596D60]">Escalated</p>
                        <p className="text-xl font-bold text-red-700">{parsed.escalatedComplaints}</p>
                      </div>
                      <div className="rounded-xl bg-amber-50 p-3">
                        <p className="text-[#596D60]">Reopened</p>
                        <p className="text-xl font-bold text-amber-700">{parsed.reopenedComplaints}</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[#596D60]">Avg Resolution</p>
                        <p className="text-xl font-bold text-slate-800">{parsed.averageResolutionHours}h</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 5. APP MAINTENANCE ACTIVITY, TERMS AUDIT & SUPERVISORY CORRECTIONS */}
          {activeTab === "activity" && (
            <div className="space-y-6">
              {/* Request Correction from App Maintenance */}
              <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs">
                <h1 className="text-xl font-bold text-[#132219]">Request Correction from App Maintenance</h1>
                <p className="mt-1 text-xs text-[#596D60]">
                  Identify discrepancies in credentials, complaints, or reports and instruct App Maintenance to review and correct them.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSendingCorrection(true);
                    setCorrectionFeedback("");
                    try {
                      const res = await agxApi.createCorrectionRequest(token, {
                        targetType: corrTargetType,
                        targetRef: corrTargetRef,
                        title: corrTitle,
                        message: corrMessage,
                      });
                      setCorrectionFeedback(res.message);
                      setCorrTargetRef("");
                      setCorrTitle("");
                      setCorrMessage("");
                      await loadAll();
                    } catch (err: any) {
                      setCorrectionFeedback(err?.message || "Failed to send correction request.");
                    } finally {
                      setSendingCorrection(false);
                    }
                  }}
                  className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3"
                >
                  <div>
                    <label className="mb-1 block font-semibold">Target Module</label>
                    <select
                      value={corrTargetType}
                      onChange={(e) => setCorrTargetType(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                    >
                      <option value="complaint">Complaint</option>
                      <option value="credential">Credential / User</option>
                      <option value="report">Weekly Report</option>
                      <option value="general">General Operations</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Reference ID (Optional)</label>
                    <input
                      type="text"
                      value={corrTargetRef}
                      onChange={(e) => setCorrTargetRef(e.target.value)}
                      placeholder="e.g. CMP-1026 or email"
                      className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Summary Title *</label>
                    <input
                      type="text"
                      required
                      value={corrTitle}
                      onChange={(e) => setCorrTitle(e.target.value)}
                      placeholder="e.g. Missing resolution remarks"
                      className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-semibold">Correction Instructions *</label>
                    <textarea
                      rows={2}
                      required
                      value={corrMessage}
                      onChange={(e) => setCorrMessage(e.target.value)}
                      placeholder="Describe the discrepancy and required corrective action..."
                      className="w-full rounded-lg border border-[#C9D3C3] p-2.5"
                    />
                  </div>
                  <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                    {correctionFeedback ? (
                      <span className="font-semibold text-emerald-700">{correctionFeedback}</span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      disabled={sendingCorrection}
                      className="rounded-xl bg-[#7C3AED] px-5 py-2.5 font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                    >
                      {sendingCorrection ? "Sending..." : "Send Correction Request"}
                    </button>
                  </div>
                </form>

                {corrections.length > 0 && (
                  <div className="mt-5 space-y-2 border-t pt-4">
                    <p className="text-xs font-bold text-[#132219]">Submitted Correction Requests</p>
                    {corrections.map((cr) => (
                      <div key={cr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F9FAFC] p-3 text-xs">
                        <div>
                          <p className="font-bold">
                            [{cr.target_type.toUpperCase()}{cr.target_ref ? ` · ${cr.target_ref}` : ""}] {cr.title}
                          </p>
                          <p className="text-[#596D60]">{cr.message}</p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            cr.status === "Resolved" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {cr.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Terms & Conditions Acceptance Audit */}
              <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs">
                <h2 className="mb-3 text-lg font-bold text-[#132219]">Credential Creation Terms Acceptance Audit</h2>
                {termsAcceptances.length === 0 ? (
                  <p className="text-xs text-[#596D60]">No Terms &amp; Conditions acceptance records yet.</p>
                ) : (
                  <div className="divide-y divide-[#EAECF2] text-xs">
                    {termsAcceptances.map((t) => (
                      <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div>
                          <span className="font-bold text-[#132219]">{t.employee_name}</span>{" "}
                          <span className="text-[#596D60]">({t.employee_id} · {t.account_identity})</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                            v{t.document_version}
                          </span>
                          <span className="font-mono text-[#596D60]">{new Date(t.accepted_at).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* App Maintenance Activity Log */}
              <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs">
                <h2 className="mb-4 text-lg font-bold text-[#132219]">App Maintenance Activity Log</h2>
                <div className="divide-y divide-[#EAECF2]">
                  {(dashboard?.activities || []).map((act) => (
                    <div key={act.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <span className="font-semibold text-[#132219]">{act.description}</span>
                      </div>
                      <span className="font-mono text-[#596D60]">{act.created_at}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Read-Only Complaint Inspection Modal */}
          {viewingComplaint && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/55 p-4">
              <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl text-xs">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#132219]">
                      {viewingComplaint.complaint_code} · {viewingComplaint.issue_title || viewingComplaint.raised_by}
                    </h3>
                    <p className="text-[#596D60]">
                      {viewingComplaint.user_type} ({viewingComplaint.raised_by}) vs {viewingComplaint.against_role} · Status:{" "}
                      <strong>{viewingComplaint.status}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingComplaint(null)}
                    className="rounded-lg border px-2.5 py-1 font-semibold"
                  >
                    Close
                  </button>
                </div>
                <div className="mt-4 space-y-2 rounded-xl bg-[#F7F8FC] p-4">
                  <p><strong>Category:</strong> {viewingComplaint.complaint_category || "—"}</p>
                  <p><strong>Location:</strong> {viewingComplaint.location || "—"}</p>
                  <p><strong>Description:</strong> {viewingComplaint.issue_description}</p>
                  {viewingComplaint.why_needed && <p><strong>Why Needed:</strong> {viewingComplaint.why_needed}</p>}
                  {viewingComplaint.support_required && <p><strong>Support Required:</strong> {viewingComplaint.support_required}</p>}
                  {viewingComplaint.expected_resolution && <p><strong>Expected Resolution:</strong> {viewingComplaint.expected_resolution}</p>}
                  {viewingComplaint.resolution_note && (
                    <p className="text-emerald-800"><strong>Resolution Remarks:</strong> {viewingComplaint.resolution_note}</p>
                  )}
                </div>
                {complaintAudit.length > 0 && (
                  <div className="mt-4 rounded-xl border p-3">
                    <p className="mb-2 font-bold">Audit History</p>
                    <div className="max-h-36 space-y-1 overflow-y-auto">
                      {complaintAudit.map((a) => (
                        <p key={a.id} className="text-[11px] text-[#4A5D51]">
                          <strong>{a.old_status ? `${a.old_status} → ` : ""}{a.new_status}</strong> by {a.changed_by_name} ·{" "}
                          {new Date(a.created_at).toLocaleString()} {a.remarks ? `— ${a.remarks}` : ""}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCorrTargetType("complaint");
                      setCorrTargetRef(viewingComplaint.complaint_code);
                      setCorrTitle(`Review ${viewingComplaint.complaint_code}`);
                      setViewingComplaint(null);
                      setActiveTab("activity");
                    }}
                    className="rounded-lg bg-[#7C3AED] px-4 py-2 font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    Request Correction from App Maintenance
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
