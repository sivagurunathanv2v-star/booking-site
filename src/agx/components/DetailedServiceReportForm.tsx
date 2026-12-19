import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  History,
  MessageSquareWarning,
  Paperclip,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { agxApi, type AgxComplaintRecord } from "../agxApi";

const COMPLAINT_ROUTING: Record<string, string[]> = {
  Farmer: ["Maintenance Person", "Surveyor"],
  Customer: ["Delivery Man", "Package Man"],
  "Bulk Buyer": ["Delivery Man", "Package Man"],
  MSME: ["Delivery Man", "Package Man"],
};

const CATEGORIES_BY_ROLE: Record<string, string[]> = {
  Farmer: [
    "Maintenance Person Not Attending Visit",
    "Surveyor Not Conducting Inspection",
    "Sensor Installation / Malfunction",
    "Incorrect Sensor Readings",
    "Insect Trap / Monitoring Issue",
    "Incorrect Land / Crop Details",
    "Delayed Maintenance Booking",
    "Missing Field Visit Report",
    "Account / Application Issue",
  ],
  Customer: [
    "Delivery Delay",
    "Delivery Personnel Communication",
    "Incorrect Delivery Status",
    "Damaged / Poor Quality Product",
    "Missing / Incorrect Products",
    "Packaging Problem",
    "Payment / Refund Concern",
    "Account / Application Issue",
  ],
  "Bulk Buyer": [
    "Delayed Resource Confirmation",
    "Incorrect Crop Availability / Quantity",
    "Poor Crop Quality",
    "Packaging / Batch Problem",
    "Incorrect Price Calculation",
    "Delivery Delay / Incomplete Order",
    "Payment / Cancellation Concern",
    "Account / Application Issue",
  ],
  MSME: [
    "Resource Request Delay",
    "Incorrect Stock / Quality Confirmation",
    "Quantity Discrepancy",
    "Incorrect Pricing",
    "Packaging & Handling Issue",
    "Incomplete Order / Delivery Delay",
    "Payment / Refund Issue",
    "Account / Application Issue",
  ],
};

const SUPPORT_TYPES = [
  "Field Maintenance Support",
  "Surveyor Support",
  "Technical / Sensor Support",
  "Delivery Support",
  "Packaging Support",
  "Product Quality Support",
  "Payment Support",
  "Account Support",
  "Application Support",
  "General Service Assistance",
];

interface EvidenceUploadItem {
  fileName: string;
  mimeType: string;
  size: number;
  dataBase64: string;
}

interface DetailedServiceReportFormProps {
  defaultName?: string;
  defaultEmail?: string;
  defaultPhone?: string;
  authToken?: string;
  onSubmitted?: (complaint: AgxComplaintRecord) => void;
}

export function DetailedServiceReportForm({
  defaultName = "",
  defaultEmail = "",
  defaultPhone = "",
  authToken,
  onSubmitted,
}: DetailedServiceReportFormProps) {
  const [subTab, setSubTab] = useState<"submit" | "track">("submit");

  // 17 required fields + 4 essential questions
  const [raisedBy, setRaisedBy] = useState(defaultName);
  const [reporterId, setReporterId] = useState("");
  const [reporterEmail, setReporterEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState(defaultPhone);
  const [userType, setUserType] = useState<string>("Farmer");
  const [againstRole, setAgainstRole] = useState<string>("Maintenance Person");
  const [affectedPersonName, setAffectedPersonName] = useState("");
  const [affectedPersonId, setAffectedPersonId] = useState("");
  const [complaintCategory, setComplaintCategory] = useState(CATEGORIES_BY_ROLE.Farmer[0]);
  const [issueTitle, setIssueTitle] = useState("");
  const [incidentDate, setIncidentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [incidentTime, setIncidentTime] = useState("10:00");
  const [location, setLocation] = useState("");
  const [issueDescription, setIssueDescription] = useState("");

  // 4 Essential Questions
  const [whyNeeded, setWhyNeeded] = useState("");
  const [supportRequired, setSupportRequired] = useState(SUPPORT_TYPES[0]);
  const [howV2vCanHelp, setHowV2vCanHelp] = useState("");
  const [expectedAction, setExpectedAction] = useState("");

  const [impactLevel, setImpactLevel] = useState("Medium");
  const [urgencyLevel, setUrgencyLevel] = useState("Medium");
  const [previousActions, setPreviousActions] = useState("");
  const [expectedResolution, setExpectedResolution] = useState("");
  const [evidenceFiles, setEvidenceFiles] = useState<EvidenceUploadItem[]>([]);
  const [declarationAccepted, setDeclarationAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successComplaint, setSuccessComplaint] = useState<AgxComplaintRecord | null>(null);

  // Track complaint state
  const [trackCode, setTrackCode] = useState("");
  const [trackContact, setTrackContact] = useState(defaultEmail);
  const [tracking, setTracking] = useState(false);
  const [trackError, setTrackError] = useState("");
  const [trackedResult, setTrackedResult] = useState<{
    complaint: AgxComplaintRecord;
    timeline: Array<{ old_status: string; new_status: string; changed_by_role: string; remarks: string; created_at: string }>;
  } | null>(null);
  const [reopenReason, setReopenReason] = useState("");
  const [reopening, setReopening] = useState(false);

  const handleRoleChange = (newRole: string) => {
    setUserType(newRole);
    const targets = COMPLAINT_ROUTING[newRole] || ["Maintenance Person"];
    setAgainstRole(targets[0]);
    const cats = CATEGORIES_BY_ROLE[newRole] || CATEGORIES_BY_ROLE.Farmer;
    setComplaintCategory(cats[0]);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;

    const allowed = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp", "application/pdf"]);
    const next: EvidenceUploadItem[] = [...evidenceFiles];

    for (const file of files) {
      if (next.length >= 5) {
        setError("Maximum 5 supporting files allowed.");
        break;
      }
      if (!allowed.has(file.type.toLowerCase())) {
        setError(`Unsupported file "${file.name}". Only PNG, JPG, WEBP, and PDF are allowed.`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`File "${file.name}" exceeds 5 MB limit.`);
        continue;
      }
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });
      next.push({
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        dataBase64,
      });
    }
    setEvidenceFiles(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!declarationAccepted) {
      setError("Please confirm the Final Reporting Declaration before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        raisedBy,
        reporterId,
        reporterEmail,
        userType,
        againstRole,
        affectedPersonName,
        affectedPersonId,
        complaintCategory,
        issueTitle,
        incidentDate,
        incidentTime,
        location,
        issueDescription,
        whyNeeded,
        supportRequired,
        howV2vCanHelp,
        expectedAction,
        impactLevel,
        urgencyLevel,
        previousActions,
        expectedResolution,
        phone,
        evidenceFiles: evidenceFiles.map((f) => ({
          fileName: f.fileName,
          mimeType: f.mimeType,
          dataBase64: f.dataBase64,
        })),
      };
      const res = authToken
        ? await agxApi.createComplaint(authToken, payload)
        : await agxApi.submitPublicComplaint(payload);

      setSuccessComplaint(res.data);
      setTrackCode(res.data.complaint_code);
      setIssueTitle("");
      setIssueDescription("");
      setWhyNeeded("");
      setHowV2vCanHelp("");
      setExpectedAction("");
      setPreviousActions("");
      setExpectedResolution("");
      setEvidenceFiles([]);
      setDeclarationAccepted(false);
      onSubmitted?.(res.data);
    } catch (err: any) {
      setError(err?.message || "Failed to submit service issue report.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!trackCode.trim()) return;
    setTracking(true);
    setTrackError("");
    try {
      const res = await agxApi.trackPublicComplaint(trackCode.trim(), trackContact.trim());
      setTrackedResult(res.data);
    } catch (err: any) {
      setTrackedResult(null);
      setTrackError(err?.message || "Complaint not found.");
    } finally {
      setTracking(false);
    }
  };

  const handleReopen = async () => {
    if (!trackedResult || !reopenReason.trim()) return;
    setReopening(true);
    setTrackError("");
    try {
      await agxApi.reopenPublicComplaint(trackedResult.complaint.complaint_code, reopenReason.trim());
      setReopenReason("");
      await handleTrack();
    } catch (err: any) {
      setTrackError(err?.message || "Could not reopen complaint.");
    } finally {
      setReopening(false);
    }
  };

  return (
    <div className="rounded-3xl border border-violet-400/35 bg-gradient-to-br from-[#1B1035] via-[#130A26] to-[#0B1912] p-5 text-white shadow-[0_0_35px_rgba(139,92,246,0.2)] sm:p-7">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-400/40 bg-violet-500/20 text-emerald-300">
            <MessageSquareWarning className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-lg font-bold text-white sm:text-xl">
              Detailed Service Issue Reporting
            </h3>
            <p className="text-xs text-violet-200/75">
              V2V Tech · Centralized Complaint &amp; Resolution System (Policy v1.0)
            </p>
          </div>
        </div>

        <div className="flex rounded-xl border border-violet-400/30 bg-[#0D071A] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSubTab("submit")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              subTab === "submit"
                ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow"
                : "text-violet-200 hover:text-white"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Submit Report
          </button>
          <button
            type="button"
            onClick={() => setSubTab("track")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              subTab === "track"
                ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow"
                : "text-violet-200 hover:text-white"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Track &amp; History
          </button>
        </div>
      </div>

      {subTab === "track" ? (
        <div className="mt-5 space-y-5">
          <form onSubmit={handleTrack} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-200">Complaint ID *</label>
              <input
                type="text"
                required
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="e.g. CMP-1030-A1B2"
                className="w-full rounded-xl border border-violet-400/30 bg-[#0D071A] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-200">Email or Reporter ID (Optional)</label>
              <input
                type="text"
                value={trackContact}
                onChange={(e) => setTrackContact(e.target.value)}
                placeholder="Registered email or ID"
                className="w-full rounded-xl border border-violet-400/30 bg-[#0D071A] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={tracking}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-bold text-white shadow hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50"
              >
                <Search className="h-4 w-4" />
                {tracking ? "Searching..." : "Track Complaint"}
              </button>
            </div>
          </form>

          {trackError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{trackError}</span>
            </div>
          )}

          {trackedResult && (
            <div className="space-y-4 rounded-2xl border border-emerald-400/30 bg-[#0D071A]/90 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-emerald-300">
                    {trackedResult.complaint.complaint_code}
                  </span>
                  <h4 className="text-base font-bold text-white">
                    {trackedResult.complaint.issue_title || trackedResult.complaint.complaint_category || "Service Issue"}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {trackedResult.complaint.user_type} vs {trackedResult.complaint.against_role} · Urgency:{" "}
                    <span className="text-violet-200">{trackedResult.complaint.urgency_level || "Medium"}</span>
                  </p>
                </div>
                <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-3 py-1 text-xs font-bold text-violet-200">
                  {trackedResult.complaint.status}
                </span>
              </div>

              <p className="text-sm text-slate-300">{trackedResult.complaint.issue_description}</p>

              {trackedResult.complaint.resolution_note && (
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <p className="font-bold text-emerald-300">Resolution Details:</p>
                  <p className="mt-1">{trackedResult.complaint.resolution_note}</p>
                </div>
              )}

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-violet-300">Status Audit Timeline</p>
                <div className="space-y-2">
                  {trackedResult.timeline.map((t, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs">
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <div>
                        <p className="font-semibold text-white">
                          {t.old_status ? `${t.old_status} → ` : ""}
                          {t.new_status}{" "}
                          <span className="font-normal text-slate-400">by {t.changed_by_role}</span>
                        </p>
                        {t.remarks && <p className="text-slate-300">{t.remarks}</p>}
                        <p className="text-[10px] text-slate-500">{new Date(t.created_at).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {["Resolved", "Closed"].includes(trackedResult.complaint.status) && (
                <div className="border-t border-white/10 pt-3">
                  <p className="mb-2 text-xs font-semibold text-amber-300">Issue still unresolved? Reopen this complaint:</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder="Explain why the issue needs further investigation..."
                      className="flex-1 rounded-xl border border-violet-400/30 bg-[#140B29] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={reopening || !reopenReason.trim()}
                      onClick={handleReopen}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-40"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {reopening ? "Reopening..." : "Reopen"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {successComplaint && (
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-sm text-emerald-100">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                Report Registered: {successComplaint.complaint_code}
              </div>
              <p className="mt-1 text-xs text-emerald-200/90">
                Your complaint has been routed to App Maintenance. Save your Complaint ID{" "}
                <strong className="text-white">{successComplaint.complaint_code}</strong> to track status updates in the
                Track &amp; History tab.
              </p>
            </div>
          )}

          {/* Section 1: Reporter & Routing */}
          <div className="rounded-2xl border border-violet-400/25 bg-[#0E0720]/70 p-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-300">
              1. Reporter &amp; Complaint Routing
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Reporter Name *</label>
                <input
                  type="text"
                  required
                  value={raisedBy}
                  onChange={(e) => setRaisedBy(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Reporter ID</label>
                <input
                  type="text"
                  value={reporterId}
                  onChange={(e) => setReporterId(e.target.value)}
                  placeholder="e.g. SESS-2026-01 / CUST-102"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Registered Email</label>
                <input
                  type="email"
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Contact Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Reporter Role *</label>
                <select
                  value={userType}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                >
                  {Object.keys(COMPLAINT_ROUTING).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Complaint Against Role *</label>
                <select
                  value={againstRole}
                  onChange={(e) => setAgainstRole(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                >
                  {(COMPLAINT_ROUTING[userType] || []).map((target) => (
                    <option key={target} value={target}>
                      {target}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Affected Person & Incident Details */}
          <div className="rounded-2xl border border-violet-400/25 bg-[#0E0720]/70 p-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-300">
              2. Affected Person &amp; Incident Details
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Affected Person Name</label>
                <input
                  type="text"
                  value={affectedPersonName}
                  onChange={(e) => setAffectedPersonName(e.target.value)}
                  placeholder="Name of employee/service person"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Affected Person / Order ID</label>
                <input
                  type="text"
                  value={affectedPersonId}
                  onChange={(e) => setAffectedPersonId(e.target.value)}
                  placeholder="e.g. V2V-DP-003 / ORD-402"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Complaint Category *</label>
                <select
                  value={complaintCategory}
                  onChange={(e) => setComplaintCategory(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                >
                  {(CATEGORIES_BY_ROLE[userType] || []).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-violet-200">Issue Title *</label>
                <input
                  type="text"
                  required
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                  placeholder="Short summary of the issue"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Incident Date *</label>
                <input
                  type="date"
                  required
                  value={incidentDate}
                  onChange={(e) => setIncidentDate(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Approximate Time</label>
                <input
                  type="time"
                  value={incidentTime}
                  onChange={(e) => setIncidentTime(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Location *</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Village / City / Delivery Zone"
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Impact Level</label>
                <select
                  value={impactLevel}
                  onChange={(e) => setImpactLevel(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                >
                  {["Low", "Medium", "High", "Critical"].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Urgency Level</label>
                <select
                  value={urgencyLevel}
                  onChange={(e) => setUrgencyLevel(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                >
                  {["Low", "Medium", "High", "Critical"].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-violet-200">Detailed Issue Description *</label>
                <textarea
                  required
                  rows={3}
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="Describe clearly what happened, affected service/order/sensor, and how it impacted operations..."
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Four Essential Questions */}
          <div className="rounded-2xl border border-emerald-400/30 bg-[#0B1912]/70 p-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-300">
              3. Four Essential Questions
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">
                  Q1. Why We Need This Report *
                </label>
                <textarea
                  required
                  rows={2}
                  value={whyNeeded}
                  onChange={(e) => setWhyNeeded(e.target.value)}
                  placeholder="Explain why assistance is needed and the operational impact..."
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">
                  Q2. What Support Is Required *
                </label>
                <select
                  value={supportRequired}
                  onChange={(e) => setSupportRequired(e.target.value)}
                  className="mb-2 w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-xs text-white"
                >
                  {SUPPORT_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400">Select the primary V2V Tech support category needed.</p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">
                  Q3. How V2V Tech Can Help *
                </label>
                <textarea
                  required
                  rows={2}
                  value={howV2vCanHelp}
                  onChange={(e) => setHowV2vCanHelp(e.target.value)}
                  placeholder="Describe what kind of assistance you expect from V2V Tech..."
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">
                  Q4. What Action Is Expected *
                </label>
                <textarea
                  required
                  rows={2}
                  value={expectedAction}
                  onChange={(e) => setExpectedAction(e.target.value)}
                  placeholder="Specific action requested from App Maintenance..."
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Previous Actions, Expected Resolution & Evidence Upload */}
          <div className="rounded-2xl border border-violet-400/25 bg-[#0E0720]/70 p-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-300">
              4. Previous Actions, Resolution &amp; Supporting Evidence
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Previous Actions Taken</label>
                <textarea
                  rows={2}
                  value={previousActions}
                  onChange={(e) => setPreviousActions(e.target.value)}
                  placeholder="Any calls, messages, or prior attempts made..."
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-200">Expected Resolution *</label>
                <textarea
                  required
                  rows={2}
                  value={expectedResolution}
                  onChange={(e) => setExpectedResolution(e.target.value)}
                  placeholder="e.g. Reschedule visit, replace damaged crate, verify payment..."
                  className="w-full rounded-xl border border-violet-400/30 bg-[#150C2B] px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold text-violet-200">
                Supporting Photo / Screenshot / PDF Evidence (Max 5 files, 5 MB each)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-violet-400/45 bg-violet-500/10 px-4 py-3 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20">
                <Upload className="h-4 w-4 text-emerald-400" />
                <span>Click to attach PNG, JPG, WEBP, or PDF evidence</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>

              {evidenceFiles.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {evidenceFiles.map((f, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-200"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="max-w-[160px] truncate">{f.fileName}</span>
                      <span className="text-[10px] text-slate-400">
                        ({Math.round(f.size / 1024)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => setEvidenceFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-300 hover:text-red-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Declaration */}
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3.5 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={declarationAccepted}
              onChange={(e) => setDeclarationAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-violet-400 text-violet-600"
            />
            <span>
              <strong className="text-white">Final Reporting Declaration:</strong> I confirm that the information provided
              is accurate to the best of my knowledge and is submitted for legitimate V2V Tech service support. I have
              not uploaded passwords, PINs, or unnecessary sensitive identity documents.
            </span>
          </label>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs text-emerald-300/90">
              <ShieldCheck className="h-4 w-4" />
              <span>Unique Complaint ID generated automatically</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_20px_rgba(168,85,247,0.4)] transition hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Submitting Report..." : "Submit Service Issue Report"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
