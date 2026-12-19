import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  agxApi,
  type AgxComplaintAuditLog,
  type AgxComplaintRecord,
  type AgxComplaintStatus,
  type AgxCorrectionRequestRecord,
  type AgxCredentialRequestRecord,
  type AgxDashboardData,
  type AgxPasswordResetRecord,
  type AgxSessionUser,
  type AgxTermsStatus,
  type AgxUserRecord,
} from "../agxApi";
import { CredentialTermsGate } from "./CredentialTermsGate";
import { DetailedServiceReportForm } from "./DetailedServiceReportForm";
import { exportWeeklyReportCsv, exportWeeklyReportPdf } from "../reportExport";

type MaintenanceTab =
  | "dashboard"
  | "requests"
  | "create-credential"
  | "user-management"
  | "complaints"
  | "reset-password"
  | "weekly-report"
  | "profile";

interface AppMaintenancePortalProps {
  token: string;
  user: AgxSessionUser;
  onSignOut: () => void;
  onBackToBooking: () => void;
}

const USER_TYPES = [
  "Maintenance Person",
  "Farmer",
  "Customer",
  "Bulk Buyer",
  "MSME",
  "Delivery Partner",
] as const;

const DELIVERY_SUB_ROLES = ["Supervisor", "Package Man", "Delivery Partner"] as const;

const COMPLAINT_AGAINST_SUGGESTIONS: Record<string, string[]> = {
  Farmer: ["Maintenance Person", "Surveyor"],
  Customer: ["Delivery Man", "Package Man"],
  "Bulk Buyer": ["Delivery Man", "Package Man"],
  MSME: ["Delivery Man", "Package Man"],
  "Maintenance Person": ["Supervisor", "Farmer"],
  "Delivery Partner": ["Supervisor", "Package Man"],
};

const WEEK_OPTIONS = [
  "01 Dec - 07 Dec 2026",
  "08 Dec - 14 Dec 2026",
  "15 Dec - 21 Dec 2026",
];

export function AppMaintenancePortal({
  token,
  user,
  onSignOut,
  onBackToBooking,
}: AppMaintenancePortalProps) {
  const [activeTab, setActiveTab] = useState<MaintenanceTab>("dashboard");
  const [selectedWeek, setSelectedWeek] = useState(WEEK_OPTIONS[0]);
  const [dashboard, setDashboard] = useState<AgxDashboardData | null>(null);
  const [users, setUsers] = useState<AgxUserRecord[]>([]);
  const [requests, setRequests] = useState<AgxCredentialRequestRecord[]>([]);
  const [complaints, setComplaints] = useState<AgxComplaintRecord[]>([]);
  const [resets, setResets] = useState<AgxPasswordResetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Create Credential state
  const [userType, setUserType] = useState<string>("Delivery Partner");
  const [subRole, setSubRole] = useState<string>("Supervisor");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [houseNo, setHouseNo] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState("Dindigul, Tamil Nadu");
  const [creatingUser, setCreatingUser] = useState(false);
  const [createdCredResult, setCreatedCredResult] = useState<{
    email: string;
    activationUrl: string;
    name: string;
  } | null>(null);
  const [termsStatus, setTermsStatus] = useState<AgxTermsStatus | null>(null);
  const [corrections, setCorrections] = useState<AgxCorrectionRequestRecord[]>([]);

  // User Management filters & edit modal
  const [filterUserType, setFilterUserType] = useState("All");
  const [filterUserStatus, setFilterUserStatus] = useState("All");
  const [userSearch, setUserSearch] = useState("");
  const [editingUser, setEditingUser] = useState<AgxUserRecord | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    companyId: "",
    contactNumber: "",
    location: "",
    status: "Active" as "Active" | "Inactive",
  });

  // Complaint Management filters & modals
  const [complaintStatusTab, setComplaintStatusTab] = useState<string>("All");
  const [complaintSearch, setComplaintSearch] = useState("");
  const [showNewComplaintModal, setShowNewComplaintModal] = useState(false);
  const [newComplaint, setNewComplaint] = useState({
    raisedBy: "",
    userType: "Farmer",
    againstRole: "Maintenance Person",
    phone: "",
    issueDescription: "",
  });
  const [viewingComplaint, setViewingComplaint] = useState<AgxComplaintRecord | null>(null);
  const [complaintAuditLogs, setComplaintAuditLogs] = useState<AgxComplaintAuditLog[]>([]);
  const [complaintUpdateStatus, setComplaintUpdateStatus] = useState<AgxComplaintStatus>("Open");
  const [complaintResolutionNote, setComplaintResolutionNote] = useState("");
  const [complaintInvestigationNotes, setComplaintInvestigationNotes] = useState("");
  const [complaintAssignedTo, setComplaintAssignedTo] = useState("");
  const [complaintEscalatedReason, setComplaintEscalatedReason] = useState("");
  const [complaintUrgencyLevel, setComplaintUrgencyLevel] = useState("Medium");

  // Reset Password state
  const [resetEmailInput, setResetEmailInput] = useState("");
  const [resetNewPassInput, setResetNewPassInput] = useState("");
  const [resetResult, setResetResult] = useState<{ email: string; tempPass: string } | null>(null);

  // Weekly Report state
  const [submittingReport, setSubmittingReport] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dashData, usersData, requestsData, complaintsData, resetsData, termsData, correctionsData] = await Promise.all([
        agxApi.getDashboard(token, selectedWeek),
        agxApi.getUsers(token),
        agxApi.getCredentialRequests(token),
        agxApi.getComplaints(token),
        agxApi.getPasswordResets(token),
        agxApi.getTermsStatus(token),
        agxApi.getCorrectionRequests(token),
      ]);
      setDashboard(dashData);
      setUsers(usersData);
      setRequests(requestsData);
      setComplaints(complaintsData);
      setResets(resetsData);
      setTermsStatus(termsData);
      setCorrections(correctionsData);
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to load portal data." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [selectedWeek]);

  const handleCreateCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    setBanner(null);
    setCreatedCredResult(null);
    try {
      const res = await agxApi.createUser(token, {
        userType,
        subRole: userType === "Delivery Partner" ? subRole : "",
        fullName,
        email,
        companyId,
        houseNo: userType === "Customer" ? houseNo : "",
        contactNumber,
        address,
        location,
      });
      setCreatedCredResult({
        email: res.data.user.email,
        activationUrl: res.data.activationUrl || "",
        name: res.data.user.full_name,
      });
      setBanner({ type: "success", text: res.message });
      setFullName("");
      setEmail("");
      setCompanyId("");
      setHouseNo("");
      setContactNumber("");
      setAddress("");
      await loadAll();
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to create credential." });
    } finally {
      setCreatingUser(false);
    }
  };

  const handleApproveRequest = async (reqItem: AgxCredentialRequestRecord) => {
    setBanner(null);
    setCreatedCredResult(null);
    try {
      const res = await agxApi.approveCredentialRequest(token, reqItem.id);
      setCreatedCredResult({
        email: res.data.user.email,
        activationUrl: res.data.activationUrl || "",
        name: res.data.user.full_name,
      });
      setBanner({ type: "success", text: res.message });
      await loadAll();
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to approve request." });
    }
  };

  const handleRejectRequest = async (reqItem: AgxCredentialRequestRecord) => {
    setBanner(null);
    try {
      const res = await agxApi.rejectCredentialRequest(token, reqItem.id);
      setBanner({ type: "success", text: res.message });
      await loadAll();
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to decline request." });
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (filterUserType !== "All") {
        const displayType = u.user_type === "Delivery Partner" && u.sub_role ? u.sub_role : u.user_type;
        if (u.user_type !== filterUserType && displayType !== filterUserType) return false;
      }
      if (filterUserStatus !== "All" && u.status !== filterUserStatus) return false;
      if (userSearch.trim()) {
        const q = userSearch.trim().toLowerCase();
        return (
          u.full_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.company_id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, filterUserType, filterUserStatus, userSearch]);

  const handleExportCsv = () => {
    const headers = ["S.No", "User Type", "Sub Role", "Name", "Email ID", "Company/Shop ID", "Contact", "Location", "Status"];
    const rows = filteredUsers.map((u, idx) => [
      idx + 1,
      u.user_type,
      u.sub_role || "",
      u.full_name,
      u.email,
      u.company_id,
      u.contact_number,
      u.location,
      u.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `v2v-agx-credentials-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await agxApi.updateUser(token, editingUser.id, editForm);
      setBanner({ type: "success", text: `Updated ${editForm.fullName}.` });
      setEditingUser(null);
      await loadAll();
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to update user." });
    }
  };

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (complaintStatusTab === "Pending" && !["Submitted", "Open", "Awaiting User Information", "Reopened"].includes(c.status)) return false;
      if (complaintStatusTab !== "All" && complaintStatusTab !== "Pending" && c.status !== complaintStatusTab) return false;
      if (complaintSearch.trim()) {
        const q = complaintSearch.trim().toLowerCase();
        return (
          c.complaint_code.toLowerCase().includes(q) ||
          c.raised_by.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.issue_title || "").toLowerCase().includes(q) ||
          (c.complaint_category || "").toLowerCase().includes(q) ||
          c.issue_description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [complaints, complaintStatusTab, complaintSearch]);

  const handleRegisterComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await agxApi.createComplaint(token, newComplaint);
      setBanner({ type: "success", text: res.message });
      setShowNewComplaintModal(false);
      setNewComplaint({
        raisedBy: "",
        userType: "Farmer",
        againstRole: "Maintenance Person",
        phone: "",
        issueDescription: "",
      });
      await loadAll();
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to register complaint." });
    }
  };

  const handleOpenComplaint = async (c: AgxComplaintRecord) => {
    setViewingComplaint(c);
    setComplaintUpdateStatus(c.status);
    setComplaintResolutionNote(c.resolution_note || "");
    setComplaintInvestigationNotes(c.investigation_notes || "");
    setComplaintAssignedTo(c.assigned_to || user.name);
    setComplaintEscalatedReason(c.escalated_reason || "");
    setComplaintUrgencyLevel(c.urgency_level || "Medium");
    try {
      const logs = await agxApi.getComplaintAudit(token, c.id);
      setComplaintAuditLogs(logs);
    } catch {
      setComplaintAuditLogs([]);
    }
  };

  const handleUpdateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingComplaint) return;
    try {
      const res = await agxApi.updateComplaint(token, viewingComplaint.id, {
        status: complaintUpdateStatus,
        resolutionNote: complaintResolutionNote,
        investigationNotes: complaintInvestigationNotes,
        assignedTo: complaintAssignedTo,
        escalatedReason: complaintEscalatedReason,
        urgencyLevel: complaintUrgencyLevel,
      });
      setBanner({ type: "success", text: res.message });
      setViewingComplaint(null);
      await loadAll();
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to update complaint." });
    }
  };

  const handleResetPassword = async (targetEmail: string, customPass?: string) => {
    setBanner(null);
    setResetResult(null);
    try {
      const res = await agxApi.resetUserPassword(token, {
        email: targetEmail,
        newPassword: customPass || undefined,
      });
      setResetResult({ email: res.data.email, tempPass: res.data.activationUrl || "" });
      setBanner({ type: "success", text: res.message });
      setResetEmailInput("");
      setResetNewPassInput("");
      await loadAll();
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to reset password." });
    }
  };

  const handleSendWeeklyReport = async () => {
    setSubmittingReport(true);
    setBanner(null);
    try {
      const res = await agxApi.submitWeeklyReport(token, selectedWeek);
      setBanner({ type: "success", text: res.message });
      await loadAll();
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to submit weekly report." });
    } finally {
      setSubmittingReport(false);
    }
  };

  const pendingRequestsCount = requests.filter((r) => r.status === "Pending").length;

  const navItems: Array<{ id: MaintenanceTab; label: string; icon: any; badge?: number }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "requests", label: "Incoming Requests", icon: Send, badge: pendingRequestsCount },
    { id: "create-credential", label: "Create Credential", icon: UserPlus },
    { id: "user-management", label: "User Management", icon: Users },
    { id: "complaints", label: "Complaint Management", icon: MessageSquareWarning },
    { id: "reset-password", label: "Reset / Forgot Password", icon: KeyRound },
    { id: "weekly-report", label: "Weekly Report (Create)", icon: BarChart3 },
    { id: "profile", label: "Profile & Settings", icon: Settings },
  ];

  const resolvedPct = dashboard && dashboard.metrics.complaintsReceived > 0
    ? Math.round((dashboard.metrics.resolvedComplaints / dashboard.metrics.complaintsReceived) * 100)
    : 0;
  const pendingPct = 100 - resolvedPct;

  return (
    <div
      className="flex min-h-screen bg-[#F3F4F8] text-[#132219]"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* Left Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-gradient-to-b from-[#1E1038] via-[#28154B] to-[#120A24] text-white lg:flex print:hidden">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <img src="/v2v-logo.png" alt="V2V-AGX" className="h-full w-full object-contain" />
          </span>
          <div>
            <p className="text-base font-bold tracking-tight" style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}>
              V2V-AGX
            </p>
            <p className="text-[11px] text-violet-200/80">App Maintenance Portal</p>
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
                onClick={() => {
                  setActiveTab(item.id);
                  setBanner(null);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all ${
                  active
                    ? "bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white shadow-md"
                    : "text-violet-100/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-bold text-[#07110C]">
                    {item.badge}
                  </span>
                )}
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

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E4EC] bg-gradient-to-r from-[#1E1038] to-[#2D1854] px-5 py-3.5 text-white shadow-sm print:hidden">
          <div className="flex items-center gap-3 lg:hidden">
            <img src="/v2v-logo.png" alt="V2V" className="h-8 w-8 rounded-lg bg-white p-1" />
            <span className="font-bold">V2V-AGX Maintenance</span>
          </div>

          <div className="hidden lg:block">
            <p className="text-xs font-medium text-violet-200">
              V2V-AGX · Credential &amp; Service Operations
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadAll}
              title="Refresh"
              className="rounded-lg border border-white/15 bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("reset-password")}
              className="relative rounded-lg border border-white/15 bg-white/10 p-2 text-white hover:bg-white/20"
              title="Pending Password Resets"
            >
              <Bell className="h-4 w-4" />
              {(dashboard?.metrics.pendingResetRequests || 0) > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold">
                  {dashboard?.metrics.pendingResetRequests}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500 font-bold text-white">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="leading-tight">
                <p className="font-semibold">App Maintenance</p>
                <p className="text-[10px] text-violet-200">(Operator)</p>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Nav Strip */}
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

        <main className="flex-1 p-5 sm:p-8">
          {banner && (
            <div
              className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold print:hidden ${
                banner.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              <div className="flex items-center gap-2">
                {banner.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{banner.text}</span>
              </div>
              <button type="button" onClick={() => setBanner(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* 1. DASHBOARD */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1
                  className="text-2xl font-bold text-[#132219]"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  App Maintenance Dashboard
                </h1>
                <select
                  value={selectedWeek}
                  onChange={(e) => setSelectedWeek(e.target.value)}
                  className="h-10 rounded-xl border border-[#D4D8E2] bg-white px-3.5 text-xs font-semibold text-[#132219]"
                >
                  {WEEK_OPTIONS.map((w) => (
                    <option key={w} value={w}>
                      Week: {w}
                    </option>
                  ))}
                </select>
              </div>

              {/* 5 KPI Cards */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                <div className="rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.credentialsCreated ?? 0}</p>
                  <p className="mt-1 text-xs font-medium text-violet-100">Credentials Created</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#10B981] to-[#047857] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.activeUsers ?? 0}</p>
                  <p className="mt-1 text-xs font-medium text-emerald-100">Active Users</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#D97706] to-[#B45309] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.complaintsReceived ?? 0}</p>
                  <p className="mt-1 text-xs font-medium text-amber-100">Complaints Received</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#15803D] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.resolvedComplaints ?? 0}</p>
                  <p className="mt-1 text-xs font-medium text-green-100">Resolved</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-br from-[#EF4444] to-[#B91C1C] p-5 text-white shadow-md">
                  <p className="text-3xl font-bold tabular-nums">{dashboard?.metrics.pendingComplaints ?? 0}</p>
                  <p className="mt-1 text-xs font-medium text-red-100">Pending</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Today's Tasks */}
                <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-6">
                  <h2 className="text-base font-bold text-[#132219]">Today&apos;s Tasks</h2>
                  <div className="mt-4 divide-y divide-[#F0F1F6]">
                    {[
                      {
                        label: "Create New Credentials",
                        badge: `${dashboard?.metrics.credentialsCreated ?? 0} Total`,
                        tab: "create-credential" as MaintenanceTab,
                      },
                      {
                        label: "Resolve Complaints",
                        badge: `${dashboard?.metrics.pendingComplaints ?? 0} Pending`,
                        tab: "complaints" as MaintenanceTab,
                      },
                      {
                        label: "Reset User Passwords",
                        badge: `${dashboard?.metrics.pendingResetRequests ?? 0} Requests`,
                        tab: "reset-password" as MaintenanceTab,
                      },
                      {
                        label: "Generate Weekly Report",
                        badge: "Due (Mon)",
                        tab: "weekly-report" as MaintenanceTab,
                      },
                    ].map((task) => (
                      <button
                        key={task.label}
                        type="button"
                        onClick={() => setActiveTab(task.tab)}
                        className="flex w-full items-center justify-between py-3.5 text-left transition-colors hover:bg-[#F9FAFC] px-2 rounded-lg"
                      >
                        <span className="text-sm font-semibold text-[#132219]">{task.label}</span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9]">
                          {task.badge}
                          <ChevronRight className="h-4 w-4" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Credential Creation (This Week) Bar Chart */}
                <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-6">
                  <h2 className="text-base font-bold text-[#132219]">Credential Creation (This Week)</h2>
                  <div className="mt-6 flex h-48 items-end justify-between gap-3 border-b border-[#E2E4EC] pb-2 pt-4">
                    {(dashboard?.weeklyChart || []).map((bar) => {
                      const maxVal = Math.max(...(dashboard?.weeklyChart || []).map((b) => b.count), 1);
                      const heightPct = Math.max(18, Math.round((bar.count / maxVal) * 100));
                      return (
                        <div key={bar.label} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                          <span className="text-[11px] font-bold text-[#6D28D9] tabular-nums">{bar.count}</span>
                          <div
                            className="w-full max-w-[34px] rounded-t-lg bg-gradient-to-t from-[#7C3AED] to-[#A78BFA] transition-all"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex justify-between text-[11px] font-medium text-[#596D60]">
                    {(dashboard?.weeklyChart || []).map((bar) => (
                      <span key={bar.label} className="flex-1 text-center">
                        {bar.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 1b. INCOMING CLIENT CREDENTIAL REQUESTS */}
          {activeTab === "requests" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1
                    className="text-2xl font-bold text-[#132219]"
                    style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                  >
                    Incoming Client Credential Requests
                  </h1>
                  <p className="text-xs text-[#596D60]">
                    Requests submitted by users on the Client Home Page. Approve to create credentials and email them to their registered Mail ID.
                  </p>
                </div>
              </div>

              {!termsStatus?.accepted && (
                <CredentialTermsGate
                  token={token}
                  user={user}
                  currentVersion={termsStatus?.currentVersion || "1.0"}
                  onAccepted={async () => {
                    await loadAll();
                    setBanner({ type: "success", text: "Credential Creation Terms & Conditions accepted. You may now approve requests or create credentials." });
                  }}
                />
              )}

              {createdCredResult && (
                <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-5 text-sm text-emerald-950">
                  <p className="font-bold">
                    Account Created for {createdCredResult.name} ({createdCredResult.email})
                  </p>
                  <p className="mt-1 text-xs text-emerald-800">
                    For security, permanent passwords are never emailed. Share or let the user open their 24-hour activation link:
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <span className="max-w-full truncate rounded-lg border border-emerald-200 bg-white px-3 py-1.5 font-mono text-xs font-bold">
                      {createdCredResult.activationUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(createdCredResult.activationUrl)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy Activation Link
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {requests.length === 0 ? (
                  <div className="rounded-2xl border border-[#E2E4EC] bg-white p-8 text-center text-xs text-[#596D60]">
                    No incoming credential requests yet.
                  </div>
                ) : (
                  requests.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E4EC] bg-white p-5 shadow-xs"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#4C1D95]">{r.request_code}</span>
                          <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-bold text-[#4C1D95]">
                            {r.sub_role ? `${r.user_type} — ${r.sub_role}` : r.user_type}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-bold ${
                              r.status === "Created"
                                ? "bg-emerald-100 text-emerald-800"
                                : r.status === "Rejected"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[#132219]">
                          {r.full_name} · <span className="font-normal text-[#4A5D51]">{r.email}</span>
                        </p>
                        <p className="text-[#596D60]">
                          Contact: <strong>{r.contact_number}</strong>
                          {r.house_no ? ` · House No: ${r.house_no}` : ""}
                          {r.company_id ? ` · ID: ${r.company_id}` : ""}
                          {` · ${r.address}, ${r.location}`}
                        </p>
                      </div>

                      {r.status === "Pending" && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleApproveRequest(r)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white hover:bg-[#6D28D9]"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Create &amp; Send to Mail
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectRequest(r)}
                            className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 2. CREATE USER CREDENTIAL */}
          {activeTab === "create-credential" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1
                  className="text-2xl font-bold text-[#132219]"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  Create User Credential
                </h1>
                {termsStatus?.accepted && termsStatus.latestAcceptance && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Terms v{termsStatus.latestAcceptance.document_version} Accepted ·{" "}
                    {termsStatus.latestAcceptance.employee_id} ·{" "}
                    {new Date(termsStatus.latestAcceptance.accepted_at).toLocaleString()}
                  </span>
                )}
              </div>

              {!termsStatus?.accepted ? (
                <CredentialTermsGate
                  token={token}
                  user={user}
                  currentVersion={termsStatus?.currentVersion || "1.0"}
                  onAccepted={async () => {
                    await loadAll();
                    setBanner({ type: "success", text: "Terms & Conditions accepted. Create Credential is now unlocked." });
                  }}
                />
              ) : (
                <>
                  {createdCredResult && (
                    <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-5 text-sm text-emerald-950">
                      <p className="font-bold">
                        Account Created for {createdCredResult.name} ({createdCredResult.email})
                      </p>
                      <p className="mt-1 text-xs text-emerald-800">
                        For security, permanent passwords are never emailed. Share or open the 24-hour activation link:
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <span className="max-w-full truncate rounded-lg border border-emerald-200 bg-white px-3 py-1.5 font-mono text-xs font-bold">
                          {createdCredResult.activationUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard?.writeText(createdCredResult.activationUrl)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy Activation Link
                        </button>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleCreateCredential} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Select User Type */}
                <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-5">
                  <h2 className="text-base font-bold text-[#132219]">Select User Type *</h2>
                  <div className="mt-4 space-y-2.5">
                    {USER_TYPES.map((type) => {
                      const selected = userType === type;
                      return (
                        <div key={type} className="rounded-xl border border-[#E2E4EC] overflow-hidden">
                          <label
                            className={`flex cursor-pointer items-center gap-3 px-4 py-3 text-sm font-semibold transition-colors ${
                              selected ? "bg-[#7C3AED] text-white" : "bg-white text-[#132219] hover:bg-[#F7F8FC]"
                            }`}
                          >
                            <input
                              type="radio"
                              name="agx-user-type"
                              value={type}
                              checked={selected}
                              onChange={() => setUserType(type)}
                              className="accent-white"
                            />
                            <span>{type}</span>
                          </label>

                          {type === "Delivery Partner" && selected && (
                            <div className="space-y-1.5 bg-[#F5F3FF] px-6 py-3 border-t border-violet-200">
                              {DELIVERY_SUB_ROLES.map((sr) => (
                                <label
                                  key={sr}
                                  className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#4C1D95]"
                                >
                                  <input
                                    type="radio"
                                    name="agx-delivery-subrole"
                                    value={sr}
                                    checked={subRole === sr}
                                    onChange={() => setSubRole(sr)}
                                    className="accent-[#7C3AED]"
                                  />
                                  <span>{sr}</span>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* User Details */}
                <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-7">
                  <h2 className="text-base font-bold text-[#132219]">User Details</h2>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Full Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. R. Karthik"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">
                        {userType === "Maintenance Person" || userType === "Delivery Partner"
                          ? "V2V Mail ID *"
                          : "Mail ID *"}
                      </label>
                      <input
                        type="email"
                        required
                        placeholder={
                          userType === "Maintenance Person" || userType === "Delivery Partner"
                            ? "name@v2vtech.com"
                            : "name@gmail.com"
                        }
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                    {userType === "Customer" ? (
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">House No *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. 42-B"
                          value={houseNo}
                          onChange={(e) => setHouseNo(e.target.value)}
                          className="h-11 w-full rounded-xl border border-[#C9D3C3] px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">
                          {userType === "Bulk Buyer"
                            ? "Shop ID *"
                            : userType === "Farmer"
                            ? "Online Session Ref (Optional)"
                            : "Company ID *"}
                        </label>
                        <input
                          type="text"
                          required={userType !== "Farmer"}
                          placeholder={
                            userType === "Bulk Buyer"
                              ? "SHOP-205"
                              : userType === "Farmer"
                              ? "SESS-2026-01"
                              : "V2V-DP-001"
                          }
                          value={companyId}
                          onChange={(e) => setCompanyId(e.target.value)}
                          className="h-11 w-full rounded-xl border border-[#C9D3C3] px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                        />
                      </div>
                    )}
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Contact Number *</label>
                      <input
                        type="tel"
                        required
                        placeholder="+91 98765 43210"
                        value={contactNumber}
                        onChange={(e) => setContactNumber(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Address *</label>
                      <input
                        type="text"
                        required
                        placeholder="12, East Street, Dindigul"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Location *</label>
                      <select
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                      >
                        <option value="Dindigul, Tamil Nadu">Dindigul, Tamil Nadu</option>
                        <option value="Madurai, Tamil Nadu">Madurai, Tamil Nadu</option>
                        <option value="Trichy, Tamil Nadu">Trichy, Tamil Nadu</option>
                        <option value="Coimbatore, Tamil Nadu">Coimbatore, Tamil Nadu</option>
                        <option value="Chennai, Tamil Nadu">Chennai, Tamil Nadu</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] px-6 py-3 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50"
                  >
                    <Mail className="h-4 w-4" />
                    {creatingUser ? "Creating Credential..." : "Create Credential & Send to Email"}
                  </button>
                </div>
              </form>
              </>
              )}
            </div>
          )}

          {/* 3. USER MANAGEMENT - ALL CREDENTIALS */}
          {activeTab === "user-management" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1
                  className="text-2xl font-bold text-[#132219]"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  User Management – All Credentials
                </h1>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#6D28D9]"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export (CSV)
                </button>
              </div>

              <div className="rounded-2xl border border-[#E2E4EC] bg-white p-5 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <select
                    value={filterUserType}
                    onChange={(e) => setFilterUserType(e.target.value)}
                    className="h-10 rounded-xl border border-[#D4D8E2] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="All">User Type: All</option>
                    <option value="Maintenance Person">Maintenance Person</option>
                    <option value="Farmer">Farmer</option>
                    <option value="Customer">Customer</option>
                    <option value="Bulk Buyer">Bulk Buyer</option>
                    <option value="MSME">MSME</option>
                    <option value="Supervisor">Supervisor</option>
                    <option value="Package Person">Package Person</option>
                    <option value="Delivery Man">Delivery Man</option>
                  </select>

                  <select
                    value={filterUserStatus}
                    onChange={(e) => setFilterUserStatus(e.target.value)}
                    className="h-10 rounded-xl border border-[#D4D8E2] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="All">Status: All</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>

                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A998F]" />
                    <input
                      type="text"
                      placeholder="Search by Name / Email / ID"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#D4D8E2] pl-9 pr-3 text-xs focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#4C1D95] text-white">
                        <th className="rounded-l-lg px-3 py-3 font-semibold">S.No</th>
                        <th className="px-3 py-3 font-semibold">User Type</th>
                        <th className="px-3 py-3 font-semibold">Name</th>
                        <th className="px-3 py-3 font-semibold">Email ID</th>
                        <th className="px-3 py-3 font-semibold">Company / Shop ID</th>
                        <th className="px-3 py-3 font-semibold">Contact</th>
                        <th className="px-3 py-3 font-semibold">Status</th>
                        <th className="rounded-r-lg px-3 py-3 font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECF2]">
                      {filteredUsers.map((u, idx) => (
                        <tr key={u.id} className="hover:bg-[#F9FAFC]">
                          <td className="px-3 py-3 font-mono">{idx + 1}</td>
                          <td className="px-3 py-3 font-semibold">
                            {u.sub_role ? u.sub_role : u.user_type}
                          </td>
                          <td className="px-3 py-3 font-semibold text-[#132219]">{u.full_name}</td>
                          <td className="px-3 py-3 text-[#4A5D51]">{u.email}</td>
                          <td className="px-3 py-3 font-mono">{u.company_id}</td>
                          <td className="px-3 py-3 tabular-nums">{u.contact_number}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                u.status === "Active"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                title="Edit User"
                                onClick={() => {
                                  setEditingUser(u);
                                  setEditForm({
                                    fullName: u.full_name,
                                    companyId: u.company_id,
                                    contactNumber: u.contact_number,
                                    location: u.location,
                                    status: u.status,
                                  });
                                }}
                                className="rounded-lg border border-[#D4D8E2] p-1.5 text-[#4C1D95] hover:bg-violet-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Reset Password"
                                onClick={() => {
                                  setActiveTab("reset-password");
                                  setResetEmailInput(u.email);
                                }}
                                className="rounded-lg border border-[#D4D8E2] p-1.5 text-[#047857] hover:bg-emerald-50"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. COMPLAINT MANAGEMENT */}
          {activeTab === "complaints" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1
                  className="text-2xl font-bold text-[#132219]"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  Complaint Management
                </h1>
                <button
                  type="button"
                  onClick={() => setShowNewComplaintModal(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#6D28D9]"
                >
                  <Plus className="h-4 w-4" />
                  Register Complaint
                </button>
              </div>

              <div className="rounded-2xl border border-[#E2E4EC] bg-white p-5 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "All", label: `All (${complaints.length})` },
                      {
                        id: "Open",
                        label: `Open (${complaints.filter((c) => c.status === "Open").length})`,
                      },
                      {
                        id: "In Progress",
                        label: `In Progress (${complaints.filter((c) => c.status === "In Progress").length})`,
                      },
                      {
                        id: "Escalated",
                        label: `Escalated (${complaints.filter((c) => c.status === "Escalated").length})`,
                      },
                      {
                        id: "Resolved",
                        label: `Resolved (${complaints.filter((c) => c.status === "Resolved").length})`,
                      },
                      {
                        id: "Closed",
                        label: `Closed (${complaints.filter((c) => c.status === "Closed").length})`,
                      },
                      {
                        id: "Reopened",
                        label: `Reopened (${complaints.filter((c) => c.status === "Reopened").length})`,
                      },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setComplaintStatusTab(t.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          complaintStatusTab === t.id
                            ? "bg-[#7C3AED] text-white"
                            : "bg-[#F3F4F8] text-[#4A5D51] hover:text-[#132219]"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative min-w-[230px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A998F]" />
                    <input
                      type="text"
                      placeholder="Search by Complaint ID / Name / Phone"
                      value={complaintSearch}
                      onChange={(e) => setComplaintSearch(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#D4D8E2] pl-9 pr-3 text-xs focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#4C1D95] text-white">
                        <th className="rounded-l-lg px-3 py-3 font-semibold">Complaint ID</th>
                        <th className="px-3 py-3 font-semibold">Raised By</th>
                        <th className="px-3 py-3 font-semibold">User Type</th>
                        <th className="px-3 py-3 font-semibold">Against</th>
                        <th className="px-3 py-3 font-semibold">Issue / Description</th>
                        <th className="px-3 py-3 font-semibold">Status</th>
                        <th className="rounded-r-lg px-3 py-3 font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECF2]">
                      {filteredComplaints.map((c) => (
                        <tr key={c.id} className="hover:bg-[#F9FAFC]">
                          <td className="px-3 py-3 font-mono font-bold text-[#4C1D95]">{c.complaint_code}</td>
                          <td className="px-3 py-3 font-semibold text-[#132219]">{c.raised_by}</td>
                          <td className="px-3 py-3">{c.user_type}</td>
                          <td className="px-3 py-3 font-medium">{c.against_role}</td>
                          <td className="px-3 py-3 max-w-xs truncate">{c.issue_description}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                c.status === "Resolved" || c.status === "Closed"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : c.status === "Escalated" || c.status === "Reopened"
                                  ? "bg-red-100 text-red-800"
                                  : c.status === "In Progress"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-violet-100 text-violet-800"
                              }`}
                            >
                              {c.status}
                            </span>
                            {c.urgency_level && (
                              <span className="ml-1.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                {c.urgency_level}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => handleOpenComplaint(c)}
                              className="rounded-lg border border-[#D4D8E2] bg-white px-3 py-1 text-xs font-semibold text-[#4C1D95] hover:border-[#7C3AED]"
                            >
                              Investigate
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Complaint Routing Rules Box */}
                <div className="mt-5 rounded-xl border border-violet-200 bg-[#F5F3FF] p-4 text-xs text-[#3B0764]">
                  <p className="font-bold">Complaint Routing Rules</p>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <p>• <strong>Farmer</strong> → Maintenance Person or Surveyor</p>
                    <p>• <strong>Customer</strong> → Delivery Man or Package Man</p>
                    <p>• <strong>Bulk Buyer</strong> → Delivery Man or Package Man</p>
                    <p>• <strong>MSME</strong> → Delivery Man or Package Man</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. RESET / FORGOT PASSWORD */}
          {activeTab === "reset-password" && (
            <div className="space-y-6">
              <h1
                className="text-2xl font-bold text-[#132219]"
                style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
              >
                Reset / Forgot Password
              </h1>

              {resetResult && (
                <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-4 text-xs text-emerald-950">
                  <p className="font-bold">Password reset for {resetResult.email}</p>
                  <p className="mt-1 font-mono">New Temporary Password: <strong>{resetResult.tempPass}</strong></p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-5">
                  <h2 className="text-base font-bold text-[#132219]">Manual Password Reset</h2>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleResetPassword(resetEmailInput, resetNewPassInput);
                    }}
                    className="mt-4 space-y-4"
                  >
                    <div>
                      <label className="mb-1 block text-xs font-semibold">User Email ID *</label>
                      <input
                        type="email"
                        required
                        placeholder="user@gmail.com"
                        value={resetEmailInput}
                        onChange={(e) => setResetEmailInput(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] px-3.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        New Password (leave blank to auto-generate)
                      </label>
                      <input
                        type="text"
                        placeholder="Optional custom password (min 6 chars)"
                        value={resetNewPassInput}
                        onChange={(e) => setResetNewPassInput(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#C9D3C3] px-3.5 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#6D28D9]"
                    >
                      <KeyRound className="h-4 w-4" />
                      Reset User Password
                    </button>
                  </form>
                </div>

                <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-7">
                  <h2 className="text-base font-bold text-[#132219]">Password Reset Requests</h2>
                  <div className="mt-4 space-y-2.5">
                    {resets.length === 0 ? (
                      <p className="text-xs text-[#596D60]">No password reset requests.</p>
                    ) : (
                      resets.map((r) => (
                        <div
                          key={r.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAECF2] bg-[#F9FAFC] p-3.5 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#132219]">{r.email}</p>
                            <p className="text-[#596D60]">
                              {r.user_name || "Registered User"}
                              {r.contact_number ? ` · Contact: ${r.contact_number}` : ""}
                              {" · "}Status: <strong>{r.status}</strong>
                            </p>
                          </div>
                          {r.status === "Pending" ? (
                            <button
                              type="button"
                              onClick={() => handleResetPassword(r.email)}
                              className="rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                            >
                              Verify &amp; Send to Mail ID
                            </button>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                              Resolved
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. WEEKLY REPORT (CREATE) */}
          {activeTab === "weekly-report" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1
                  className="text-2xl font-bold text-[#132219]"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  Weekly Report (App Maintenance)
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

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-2xl bg-[#7C3AED] p-5 text-white shadow-sm">
                  <p className="text-xs text-violet-100">Credentials Created</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums">{dashboard?.metrics.credentialsCreated ?? 0}</p>
                </div>
                <div className="rounded-2xl bg-[#D97706] p-5 text-white shadow-sm">
                  <p className="text-xs text-amber-100">Complaints</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums">{dashboard?.metrics.complaintsReceived ?? 0}</p>
                </div>
                <div className="rounded-2xl bg-[#16A34A] p-5 text-white shadow-sm">
                  <p className="text-xs text-green-100">Resolved</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums">{dashboard?.metrics.resolvedComplaints ?? 0}</p>
                </div>
                <div className="rounded-2xl bg-[#EF4444] p-5 text-white shadow-sm">
                  <p className="text-xs text-red-100">Pending</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums">{dashboard?.metrics.pendingComplaints ?? 0}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Credential Summary Table */}
                <div className="rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-5">
                  <h2 className="text-base font-bold text-[#132219]">Credential Summary</h2>
                  <div className="mt-4 space-y-2 text-xs">
                    {Object.entries(dashboard?.breakdown || {}).map(([roleName, count]) => (
                      <div key={roleName} className="flex items-center justify-between border-b border-[#F2F3F7] py-2">
                        <span className="font-medium text-[#4A5D51]">{roleName}</span>
                        <span className="font-bold text-[#132219] tabular-nums">{count}</span>
                      </div>
                    ))}
                    <div className="mt-2 flex items-center justify-between rounded-xl bg-[#4C1D95] px-4 py-2.5 font-bold text-white">
                      <span>Total</span>
                      <span className="tabular-nums">{dashboard?.metrics.credentialsCreated ?? 0}</span>
                    </div>
                  </div>
                </div>

                {/* Complaint Summary Donut */}
                <div className="flex flex-col justify-between rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs lg:col-span-7">
                  <div>
                    <h2 className="text-base font-bold text-[#132219]">Complaint Summary</h2>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-8">
                      <div
                        className="relative flex h-44 w-44 items-center justify-center rounded-full"
                        style={{
                          background: `conic-gradient(#16A34A 0% ${resolvedPct}%, #F59E0B ${resolvedPct}% 100%)`,
                        }}
                      >
                        <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
                          <span className="text-2xl font-bold text-[#132219] tabular-nums">
                            {dashboard?.metrics.complaintsReceived ?? 0}
                          </span>
                          <span className="text-[11px] font-semibold text-[#596D60]">Complaints</span>
                        </div>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="h-3 w-3 rounded-full bg-[#16A34A]" />
                          <span className="font-semibold">
                            Resolved: {dashboard?.metrics.resolvedComplaints ?? 0} ({resolvedPct}%)
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="h-3 w-3 rounded-full bg-[#F59E0B]" />
                          <span className="font-semibold">
                            Pending: {dashboard?.metrics.pendingComplaints ?? 0} ({pendingPct}%)
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 flex flex-wrap gap-3 print:hidden">
                    <button
                      type="button"
                      disabled={submittingReport}
                      onClick={handleSendWeeklyReport}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] px-5 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      {submittingReport ? "Sending..." : "Generate & Send to Admin"}
                    </button>
                    {dashboard?.reports?.[0] && (
                      <>
                        <button
                          type="button"
                          onClick={() => exportWeeklyReportCsv(dashboard.reports[0])}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4D8E2] bg-white px-4 py-2.5 text-xs font-bold text-[#132219] hover:border-[#7C3AED]"
                        >
                          <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                          Export CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => exportWeeklyReportPdf(dashboard.reports[0])}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4D8E2] bg-white px-4 py-2.5 text-xs font-bold text-[#132219] hover:border-[#7C3AED]"
                        >
                          <Download className="h-4 w-4 text-violet-600" />
                          Export PDF
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Admin Correction Requests */}
              {corrections.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs">
                  <h2 className="text-base font-bold text-amber-950">Admin Supervisory Correction Requests</h2>
                  <div className="mt-3 space-y-2.5">
                    {corrections.map((cr) => (
                      <div key={cr.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5 text-xs">
                        <div>
                          <p className="font-bold text-[#132219]">
                            [{cr.target_type.toUpperCase()}{cr.target_ref ? ` · ${cr.target_ref}` : ""}] {cr.title}
                          </p>
                          <p className="mt-0.5 text-[#4A5D51]">{cr.message}</p>
                          <p className="mt-1 text-[11px] text-[#8A998F]">
                            Requested by {cr.requested_by} · Status: <strong>{cr.status}</strong>
                          </p>
                        </div>
                        {cr.status !== "Resolved" && (
                          <button
                            type="button"
                            onClick={async () => {
                              await agxApi.updateCorrectionRequest(token, cr.id, {
                                status: "Resolved",
                                maintenanceResponse: "Reviewed and corrected by App Maintenance.",
                              });
                              await loadAll();
                            }}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 7. PROFILE & SETTINGS */}
          {activeTab === "profile" && (
            <div className="max-w-xl rounded-2xl border border-[#E2E4EC] bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7C3AED] text-lg font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#132219]">{user.name}</h2>
                  <p className="text-xs text-[#596D60]">{user.email} · App Maintenance (Operator)</p>
                </div>
              </div>
              <div className="border-t border-[#EAECF2] pt-4 text-xs text-[#4A5D51] space-y-2">
                <p>Role: <strong>App Maintenance Operator</strong></p>
                <p>Permissions: Create Credentials, User Management, Complaint Handling, Password Resets, Weekly Reporting.</p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={onBackToBooking}
                  className="rounded-xl border border-[#D4D8E2] px-4 py-2 text-xs font-semibold hover:border-[#7C3AED]"
                >
                  Open Slot Booking Portal
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold">Edit User ({editingUser.email})</h3>
              <button type="button" onClick={() => setEditingUser(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUserEdit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Full Name</label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Company / Shop ID</label>
                <input
                  type="text"
                  required
                  value={editForm.companyId}
                  onChange={(e) => setEditForm({ ...editForm, companyId: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Contact Number</label>
                <input
                  type="text"
                  required
                  value={editForm.contactNumber}
                  onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value as "Active" | "Inactive" })}
                  className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-lg border px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#7C3AED] px-4 py-2 font-semibold text-white hover:bg-[#6D28D9]"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Complaint Modal (Full 17-field Detailed Service Report) */}
      {showNewComplaintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
          <div className="my-8 w-full max-w-4xl">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowNewComplaintModal(false)}
                className="inline-flex items-center gap-1 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-900 shadow hover:bg-white"
              >
                <X className="h-4 w-4" /> Close
              </button>
            </div>
            <DetailedServiceReportForm
              authToken={token}
              onSubmitted={async (created) => {
                setBanner({ type: "success", text: `Complaint ${created.complaint_code} registered.` });
                setShowNewComplaintModal(false);
                await loadAll();
              }}
            />
          </div>
        </div>
      )}

      {/* View / Investigate / Update Complaint Modal */}
      {viewingComplaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/55 p-4">
          <div className="my-8 w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-[#132219]">
                  {viewingComplaint.complaint_code} · {viewingComplaint.issue_title || viewingComplaint.raised_by}
                </h3>
                <p className="text-xs text-[#596D60]">
                  {viewingComplaint.user_type} ({viewingComplaint.raised_by}) vs {viewingComplaint.against_role}
                  {viewingComplaint.location ? ` · ${viewingComplaint.location}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => setViewingComplaint(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-[#F7F8FC] p-4 text-xs sm:grid-cols-2">
              <p><strong>Reporter ID:</strong> {viewingComplaint.reporter_id || "—"}</p>
              <p><strong>Reporter Email:</strong> {viewingComplaint.reporter_email || "—"}</p>
              <p><strong>Affected Person:</strong> {viewingComplaint.affected_person_name || "—"} ({viewingComplaint.affected_person_id || "—"})</p>
              <p><strong>Category:</strong> {viewingComplaint.complaint_category || "—"}</p>
              <p><strong>Incident Date/Time:</strong> {viewingComplaint.incident_date || "—"} {viewingComplaint.incident_time || ""}</p>
              <p><strong>Impact / Urgency:</strong> {viewingComplaint.impact_level || "Medium"} / {viewingComplaint.urgency_level || "Medium"}</p>
              <div className="sm:col-span-2">
                <p><strong>Detailed Description:</strong> {viewingComplaint.issue_description}</p>
              </div>
              {viewingComplaint.why_needed && (
                <p className="sm:col-span-2"><strong>Q1. Why Needed:</strong> {viewingComplaint.why_needed}</p>
              )}
              {viewingComplaint.support_required && (
                <p><strong>Q2. Support Required:</strong> {viewingComplaint.support_required}</p>
              )}
              {viewingComplaint.how_v2v_can_help && (
                <p><strong>Q3. How V2V Can Help:</strong> {viewingComplaint.how_v2v_can_help}</p>
              )}
              {viewingComplaint.expected_action && (
                <p className="sm:col-span-2"><strong>Q4. Expected Action:</strong> {viewingComplaint.expected_action}</p>
              )}
              {viewingComplaint.expected_resolution && (
                <p className="sm:col-span-2"><strong>Expected Resolution:</strong> {viewingComplaint.expected_resolution}</p>
              )}
            </div>

            {/* Evidence Attachments */}
            {(() => {
              try {
                const files = JSON.parse(viewingComplaint.evidence_files_json || "[]");
                if (!Array.isArray(files) || files.length === 0) return null;
                return (
                  <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50/50 p-3 text-xs">
                    <p className="font-bold text-[#4C1D95]">Supporting Evidence ({files.length})</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {files.map((f: any, idx: number) => (
                        <a
                          key={idx}
                          href={f.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-violet-200 bg-white px-2.5 py-1 font-semibold text-[#4C1D95] hover:underline"
                        >
                          {f.fileName}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              } catch {
                return null;
              }
            })()}

            <form onSubmit={handleUpdateComplaint} className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Status *</label>
                <select
                  value={complaintUpdateStatus}
                  onChange={(e) => setComplaintUpdateStatus(e.target.value as AgxComplaintStatus)}
                  className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                >
                  {["Submitted", "Open", "In Progress", "Awaiting User Information", "Escalated", "Resolved", "Closed", "Reopened"].map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Assigned Handler</label>
                <input
                  type="text"
                  value={complaintAssignedTo}
                  onChange={(e) => setComplaintAssignedTo(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Verified Urgency Level</label>
                <select
                  value={complaintUrgencyLevel}
                  onChange={(e) => setComplaintUrgencyLevel(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                >
                  {["Low", "Medium", "High", "Critical"].map((lvl) => (
                    <option key={lvl} value={lvl}>{lvl}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Escalation Reason (if Escalated)</label>
                <input
                  type="text"
                  value={complaintEscalatedReason}
                  onChange={(e) => setComplaintEscalatedReason(e.target.value)}
                  placeholder="Reason for escalating to Admin..."
                  className="h-10 w-full rounded-lg border border-[#C9D3C3] px-3"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold">Internal Investigation Notes</label>
                <textarea
                  rows={2}
                  value={complaintInvestigationNotes}
                  onChange={(e) => setComplaintInvestigationNotes(e.target.value)}
                  placeholder="Verification findings, employee contact notes (hidden from public tracker)..."
                  className="w-full rounded-lg border border-[#C9D3C3] p-2.5"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold">Corrective Action / Resolution Remarks *</label>
                <textarea
                  rows={2}
                  value={complaintResolutionNote}
                  onChange={(e) => setComplaintResolutionNote(e.target.value)}
                  placeholder="Required before marking Resolved or Closed..."
                  className="w-full rounded-lg border border-[#C9D3C3] p-2.5"
                />
              </div>

              {/* Audit History */}
              {complaintAuditLogs.length > 0 && (
                <div className="sm:col-span-2 rounded-xl border border-[#EAECF2] bg-[#F9FAFC] p-3">
                  <p className="mb-2 font-bold text-[#132219]">Status Audit History</p>
                  <div className="max-h-32 space-y-1.5 overflow-y-auto">
                    {complaintAuditLogs.map((a) => (
                      <div key={a.id} className="text-[11px] text-[#4A5D51]">
                        <strong>{a.old_status ? `${a.old_status} → ` : ""}{a.new_status}</strong> by {a.changed_by_name} ({a.changed_by_role}) ·{" "}
                        {new Date(a.created_at).toLocaleString()}
                        {a.remarks ? ` — "${a.remarks}"` : ""}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setViewingComplaint(null)}
                  className="rounded-lg border px-4 py-2 font-semibold"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#7C3AED] px-4 py-2 font-semibold text-white hover:bg-[#6D28D9]"
                >
                  Save Investigation &amp; Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
