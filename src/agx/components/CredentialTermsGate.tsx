import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Lock,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { agxApi, type AgxSessionUser, type AgxTermsAcceptanceRecord } from "../agxApi";

interface CredentialTermsGateProps {
  token: string;
  user: AgxSessionUser;
  currentVersion: string;
  onAccepted: (record: AgxTermsAcceptanceRecord) => void;
}

export function CredentialTermsGate({
  token,
  user,
  currentVersion,
  onAccepted,
}: CredentialTermsGateProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const checkScrollBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
      setHasScrolledToBottom(true);
    }
  };

  useEffect(() => {
    checkScrollBottom();
  }, []);

  const handleAccept = async () => {
    if (!hasScrolledToBottom || !isChecked) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await agxApi.acceptTerms(token, currentVersion);
      onAccepted(res.data);
    } catch (err: any) {
      setError(err?.message || "Failed to record Terms & Conditions acceptance.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="rounded-3xl border border-violet-400/35 bg-gradient-to-br from-[#1B1035] via-[#140B29] to-[#0D1A14] p-6 text-white shadow-[0_0_35px_rgba(139,92,246,0.22)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/40 bg-violet-500/20 text-violet-200 shadow-inner">
              <ShieldCheck className="h-6 w-6 text-emerald-400" />
            </span>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Mandatory Policy Gate · v{currentVersion}
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                V2V Tech – Credential Creation Terms &amp; Conditions
              </h2>
              <p className="text-xs text-violet-200/80">
                Platform: V2V Tech – Solar Smart AgriTech · Module: Central Credential &amp; Service Management
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs">
            <p className="text-violet-200/70">Operator Identity</p>
            <p className="font-semibold text-white">{user.name}</p>
            <p className="text-[11px] text-emerald-300">ID: {user.employeeId || `EMP-${user.id}`}</p>
          </div>
        </div>

        {/* Scroll status bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-400/25 bg-[#0F0820]/80 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-violet-200">
            <ScrollText className="h-4 w-4 text-violet-400" />
            <span>
              {hasScrolledToBottom
                ? "Policy read completely. You may now confirm the acceptance statement below."
                : "Please scroll through the entire policy below to enable acceptance."}
            </span>
          </div>
          {hasScrolledToBottom ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Read Complete
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 font-semibold text-amber-300">
              <Lock className="h-3.5 w-3.5" /> Scroll Required
            </span>
          )}
        </div>

        {/* Scrollable Policy Panel */}
        <div
          ref={scrollRef}
          onScroll={checkScrollBottom}
          className="mt-4 max-h-[400px] space-y-5 overflow-y-auto rounded-2xl border border-violet-400/30 bg-[#0B0618]/90 p-5 text-sm leading-relaxed text-slate-200 shadow-inner"
        >
          <section>
            <h3 className="text-base font-bold text-emerald-300">1. Introduction and Purpose</h3>
            <p className="mt-1.5 text-slate-300">
              V2V Tech – Vision To Value Technologies provides an integrated digital platform to support agricultural
              technology operations, smart irrigation, fertigation, sensor monitoring, crop advisory, field services,
              customer services and agricultural product distribution. The Credential &amp; Service Management module
              provides a centralized, secure and organized process for creating, maintaining, distributing and
              monitoring login credentials for authorized platform users. Before creating any credential, App
              Maintenance personnel must read, understand and accept these Terms and Conditions.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-emerald-300">2. Why Do We Need Credential Management?</h3>
            <p className="mt-1.5 text-slate-300">
              V2V Tech operates multiple user categories with distinct responsibilities: Farmers, Maintenance Personnel,
              Surveyors, Customers, Bulk Buyers, MSMEs, Supervisors, Package Personnel, and Delivery Partners. A
              centralized system helps:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-300">
              <li>Prevent unauthorized account creation and duplicate or incorrectly assigned accounts.</li>
              <li>Maintain accurate user information and role-based access to appropriate application modules.</li>
              <li>Ensure users receive credentials securely through their registered email addresses.</li>
              <li>Maintain complete audit records of credential creation, modifications, and password recovery.</li>
              <li>Enable Admin to monitor all credential-related activities.</li>
            </ul>
          </section>

          <section>
            <h3 className="text-base font-bold text-emerald-300">3. What Does V2V Tech Support?</h3>
            <p className="mt-1.5 text-slate-300">
              New user credential creation, identity verification, role-based configuration, Company/Shop ID entry,
              registered email verification, account activation/deactivation, secure password initialization, password
              reset and recovery, profile correction, credential history tracking, weekly reports, and account-related
              complaint handling.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-emerald-300">4. How Does V2V Tech Help?</h3>
            <p className="mt-1.5 text-slate-300">
              App Maintenance personnel collect details, verify the request, create the account, assign the appropriate
              role, and send a secure, time-limited activation link to the registered email address. If a user
              experiences login problems, App Maintenance assists with email verification, password reset, and account
              activation.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-emerald-300">5. What Does App Maintenance Do?</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-300">
              <li>Receive and verify authorized credential creation requests and confirm mandatory information.</li>
              <li>Check for duplicate accounts (email, Company ID, Shop ID) before creating any account.</li>
              <li>Create the user account, assign the correct role, and send secure activation details.</li>
              <li>Record creation dates, handle password recovery, maintain activity logs, and prepare weekly reports.</li>
              <li>Must NEVER create accounts for personal purposes, unauthorized individuals, or unverified requests.</li>
            </ul>
          </section>

          <section>
            <h3 className="text-base font-bold text-emerald-300">6. What Does Admin Do?</h3>
            <p className="mt-1.5 text-slate-300">
              Admin has overall monitoring and supervisory authority: viewing all created credentials, user categories,
              weekly reports, and App Maintenance performance, and requesting clarifications or corrections. Routine
              credential creation remains exclusively with App Maintenance.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-emerald-300">7. Mandatory Information for Account Creation</h3>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                <p className="font-bold text-violet-200">Maintenance / Delivery Roles</p>
                <p className="mt-1 text-slate-300">
                  Full name, Official V2V email address, Company ID, Address, Contact number, Location.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                <p className="font-bold text-violet-200">Farmers</p>
                <p className="mt-1 text-slate-300">
                  Created following successful completion of V2V Tech consultation/onboarding &amp; verification.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                <p className="font-bold text-violet-200">Customers</p>
                <p className="mt-1 text-slate-300">
                  Full name, Registered email, House number, Address, Contact number, Location.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                <p className="font-bold text-violet-200">Bulk Buyers &amp; MSMEs</p>
                <p className="mt-1 text-slate-300">
                  Full/Representative name, Registered email, Shop ID / Company ID, Business address, Contact, Location.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-base font-bold text-emerald-300">8–12. Accuracy, Email Security, Passwords &amp; Privacy</h3>
            <p className="mt-1.5 text-slate-300">
              All entered information must be accurate and verified. Permanent passwords must NEVER be stored or emailed
              as readable text—only secure, time-limited activation links are sent, and passwords are stored via
              one-way cryptographic hashing. Personal data is strictly confidential and must never be exported to
              personal devices or shared without authorization.
            </p>
          </section>

          <section>
            <h3 className="text-base font-bold text-emerald-300">13–17. Suspension, Complaints, Audit &amp; Reporting</h3>
            <p className="mt-1.5 text-slate-300">
              All credential creations, updates, suspensions, password resets, and role changes are permanently logged
              for audit accountability. Unauthorized creation or misuse results in immediate suspension. App Maintenance
              must submit consolidated weekly reports to Admin.
            </p>
          </section>

          <section className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4">
            <h3 className="text-base font-bold text-emerald-300">18. Acceptance and Declaration</h3>
            <p className="mt-1.5 text-xs text-slate-200">
              &ldquo;I confirm that I have read, understood and agree to follow the V2V Tech Credential Creation Terms
              and Conditions. I understand that I am responsible for creating accurate, authorized and secure user
              accounts. I agree to maintain confidentiality, protect user information and follow all applicable
              operational and security procedures.&rdquo;
            </p>
          </section>
        </div>

        {/* Mandatory Checkbox */}
        <label
          className={`mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
            hasScrolledToBottom
              ? "border-violet-400/40 bg-violet-500/10 hover:bg-violet-500/15"
              : "cursor-not-allowed border-white/10 bg-white/5 opacity-60"
          }`}
        >
          <input
            type="checkbox"
            disabled={!hasScrolledToBottom}
            checked={isChecked}
            onChange={(e) => setIsChecked(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-violet-400 text-violet-600 focus:ring-violet-500"
          />
          <span className="text-xs leading-relaxed text-slate-200">
            <strong className="text-white">Mandatory Acceptance Statement:</strong> I confirm that I have read,
            understood and agree to follow the V2V Tech Credential Creation Terms and Conditions (v{currentVersion}). I
            understand that my Employee ID (<strong>{user.employeeId || `EMP-${user.id}`}</strong>), account identity (
            <strong>{user.email}</strong>), date, time, and document version will be permanently recorded for audit.
          </span>
        </label>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-violet-200/75">
            <FileText className="h-4 w-4 text-emerald-400" />
            <span>Document Version {currentVersion} · Audit Logged</span>
          </div>

          <button
            type="button"
            disabled={!hasScrolledToBottom || !isChecked || submitting}
            onClick={handleAccept}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_20px_rgba(168,85,247,0.4)] transition hover:from-violet-500 hover:to-fuchsia-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {submitting ? "Recording Acceptance..." : "Continue to Create Credential"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
