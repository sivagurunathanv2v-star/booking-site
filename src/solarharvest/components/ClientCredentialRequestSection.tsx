import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Mail,
  MessageSquareWarning,
  Send,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { agxApi } from "../../agx/agxApi";
import { DetailedServiceReportForm } from "../../agx/components/DetailedServiceReportForm";
import type { GoogleUser } from "./GoogleSignInModal";

const ROLE_OPTIONS = [
  { id: "Customer", label: "Customer" },
  { id: "Bulk Buyer", label: "Bulk Buyer" },
  { id: "MSME", label: "MSME" },
  { id: "Delivery Partner", label: "Delivery Partner" },
  { id: "Maintenance Person", label: "Maintenance Person" },
  { id: "Farmer", label: "Farmer (Post-Session)" },
] as const;

const DELIVERY_SUB_ROLES = ["Supervisor", "Package Man", "Delivery Partner"] as const;

const COMPLAINT_ROUTING: Record<string, string[]> = {
  Farmer: ["Maintenance Person", "Surveyor"],
  Customer: ["Delivery Man", "Package Man"],
  "Bulk Buyer": ["Delivery Man", "Package Man"],
  MSME: ["Delivery Man", "Package Man"],
};

export function ClientCredentialRequestSection({
  user,
  activeMode,
  onModeChange,
}: {
  user: GoogleUser | null;
  activeMode?: "request" | "forgot" | "report";
  onModeChange?: (m: "request" | "forgot" | "report") => void;
}) {
  const [internalMode, setInternalMode] = useState<"request" | "forgot" | "report">("request");
  const mode = activeMode ?? internalMode;
  const setMode = (m: "request" | "forgot" | "report") => {
    setInternalMode(m);
    onModeChange?.(m);
  };
  const [userType, setUserType] = useState<string>("Customer");
  const [subRole, setSubRole] = useState<string>("Supervisor");

  const [fullName, setFullName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [companyId, setCompanyId] = useState("");
  const [houseNo, setHouseNo] = useState("");
  const [contactNumber, setContactNumber] = useState(user?.phone || "");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState("Dindigul, Tamil Nadu");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successInfo, setSuccessInfo] = useState<{ requestCode: string; message: string } | null>(null);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState(user?.email || "");
  const [forgotPhone, setForgotPhone] = useState(user?.phone || "");
  const [forgotMsg, setForgotMsg] = useState("");

  // Service Issue Report state
  const [reportName, setReportName] = useState(user?.name || "");
  const [reportRole, setReportRole] = useState<string>("Farmer");
  const [reportAgainst, setReportAgainst] = useState<string>("Maintenance Person");
  const [reportPhone, setReportPhone] = useState(user?.phone || "");
  const [reportIssue, setReportIssue] = useState("");
  const [reportSuccess, setReportSuccess] = useState<{ code: string; message: string } | null>(null);

  const isV2vMailRole = userType === "Maintenance Person" || userType === "Delivery Partner";
  const needsCompanyId = userType === "MSME" || userType === "Maintenance Person" || userType === "Delivery Partner";
  const needsShopId = userType === "Bulk Buyer";
  const needsHouseNo = userType === "Customer";

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccessInfo(null);
    try {
      const res = await agxApi.submitPublicCredentialRequest({
        userType,
        subRole: userType === "Delivery Partner" ? subRole : "",
        fullName,
        email,
        companyId: needsCompanyId || needsShopId ? companyId : "",
        houseNo: needsHouseNo ? houseNo : "",
        contactNumber,
        address,
        location,
        notes,
      });
      setSuccessInfo({ requestCode: res.data.requestCode, message: res.message });
      setCompanyId("");
      setHouseNo("");
      setAddress("");
      setNotes("");
    } catch (err: any) {
      setError(err?.message || "Could not submit your credential request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setForgotMsg("");
    try {
      const res = await agxApi.submitPublicForgotPassword({
        email: forgotEmail,
        contactNumber: forgotPhone,
      });
      setForgotMsg(res.message);
    } catch (err: any) {
      setError(err?.message || "Could not submit verification request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setReportSuccess(null);
    try {
      const res = await agxApi.submitPublicComplaint({
        raisedBy: reportName,
        userType: reportRole,
        againstRole: reportAgainst,
        phone: reportPhone,
        issueDescription: reportIssue,
      });
      setReportSuccess({ code: res.data.complaint_code, message: res.message });
      setReportIssue("");
    } catch (err: any) {
      setError(err?.message || "Could not submit service issue report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="credential-request" className="bg-transparent py-14 sm:py-16">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="rounded-2xl border border-white/25 bg-white/95 p-7 shadow-2xl backdrop-blur-xl sm:p-10">
          <div className="flex flex-col justify-between gap-4 border-b border-[#EAEEE7] pb-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#15663E]">
                <ShieldCheck className="h-4 w-4" />
                App Credentials · Password Recovery · Service Issue Reporting
              </p>
              <h2
                className="mt-1.5 text-2xl font-semibold tracking-tight text-[#132219] sm:text-3xl"
                style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
              >
                Request Credentials, Recover Password &amp; Report Service Issue
              </h2>
              <p className="mt-2 text-sm text-[#4A5D51]">
                Submit your credential request, verify forgot password, or report any service issue. All submissions go directly to our <strong>App Maintenance</strong> team.
              </p>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#EEF1EB] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("request");
                  setError("");
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  mode === "request" ? "bg-white text-[#132219] shadow-xs" : "text-[#4A5D51] hover:text-[#132219]"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Request Credentials
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("forgot");
                  setError("");
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  mode === "forgot" ? "bg-white text-[#132219] shadow-xs" : "text-[#4A5D51] hover:text-[#132219]"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Forgot Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("report");
                  setError("");
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  mode === "report" ? "bg-white text-[#132219] shadow-xs" : "text-[#4A5D51] hover:text-[#132219]"
                }`}
              >
                <MessageSquareWarning className="h-3.5 w-3.5" />
                Report Service Issue
              </button>
            </div>
          </div>

          {mode === "request" ? (
            <form onSubmit={handleRequestSubmit} className="mt-6 space-y-6">
              {/* Role Selection Pills */}
              <div>
                <p className="mb-2.5 text-xs font-semibold text-[#2A3B31]">Select Your Role *</p>
                <div className="flex flex-wrap gap-2">
                  {ROLE_OPTIONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setUserType(r.id);
                        setError("");
                        setSuccessInfo(null);
                      }}
                      className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-all ${
                        userType === r.id
                          ? "border-[#7C3AED] bg-[#7C3AED] text-white shadow-sm"
                          : "border-[#D5DDD0] bg-[#F7F8F5] text-[#2A3B31] hover:border-[#7C3AED]"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                {userType === "Delivery Partner" && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-violet-200 bg-[#F5F3FF] px-4 py-2.5">
                    <span className="text-xs font-semibold text-[#4C1D95]">Delivery Role:</span>
                    {DELIVERY_SUB_ROLES.map((sr) => (
                      <button
                        key={sr}
                        type="button"
                        onClick={() => setSubRole(sr)}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                          subRole === sr
                            ? "bg-[#7C3AED] text-white"
                            : "bg-white text-[#4C1D95] border border-violet-200"
                        }`}
                      >
                        {sr}
                      </button>
                    ))}
                  </div>
                )}

                {userType === "Farmer" && (
                  <p className="mt-2.5 rounded-lg border border-emerald-200 bg-[#EEF7F2] px-3.5 py-2 text-xs text-[#15663E]">
                    Note: Farmer login credentials are created by our team after a successful online consultation session.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">
                    {isV2vMailRole ? "V2V Mail ID *" : "Mail ID *"}
                  </label>
                  <input
                    type="email"
                    required
                    placeholder={isV2vMailRole ? "name@v2vtech.com" : "name@gmail.com"}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                {needsHouseNo && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">House No *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 42-B"
                      value={houseNo}
                      onChange={(e) => setHouseNo(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                )}

                {needsShopId && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Shop ID *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. SHOP-205"
                      value={companyId}
                      onChange={(e) => setCompanyId(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                )}

                {needsCompanyId && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Company ID *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. V2V-DP-001"
                      value={companyId}
                      onChange={(e) => setCompanyId(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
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
                    className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Address *</label>
                  <input
                    type="text"
                    required
                    placeholder="Street, Area"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Location *</label>
                  <input
                    type="text"
                    required
                    placeholder="City / District, State"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {successInfo && (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-[#EEF7F2] p-4 text-xs text-[#134E30]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15663E]" />
                  <div>
                    <p className="font-bold">Request Submitted · Ref: {successInfo.requestCode}</p>
                    <p className="mt-0.5">{successInfo.message}</p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#10B981] px-7 py-3 text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? "Sending to App Maintenance..." : "Submit Request to App Maintenance"}
              </button>
            </form>
          ) : mode === "forgot" ? (
            <form onSubmit={handleForgotSubmit} className="mt-6 max-w-xl space-y-4">
              <p className="text-xs text-[#4A5D51]">
                Forgot your password? Enter your registered Mail ID and Contact Number. App Maintenance will verify your account and re-send your login credentials to your Mail ID.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Registered Mail ID *</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A998F]" />
                    <input
                      type="email"
                      required
                      placeholder="yourmail@gmail.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white pl-9 pr-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#2A3B31]">Contact Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={forgotPhone}
                    onChange={(e) => setForgotPhone(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[#C9D3C3] bg-white px-3.5 text-sm focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {forgotMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-[#EEF7F2] p-3 text-xs font-semibold text-[#134E30]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15663E]" />
                  <span>{forgotMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-6 py-2.5 text-sm font-bold text-white shadow-md hover:bg-[#6D28D9] disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" />
                {submitting ? "Submitting Verification..." : "Verify & Request Password Re-send"}
              </button>
            </form>
          ) : (
            <div className="mt-6">
              <DetailedServiceReportForm
                defaultName={user?.name || ""}
                defaultEmail={user?.email || ""}
                defaultPhone={user?.phone || ""}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
