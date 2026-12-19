import type { AgxWeeklyReportRecord } from "./agxApi";

interface ParsedBreakdown {
  usersByCategory: Record<string, number>;
  complaintsByUserCategory: Record<string, number>;
  complaintsByAffectedRole: Record<string, number>;
  escalatedComplaints: number;
  reopenedComplaints: number;
  averageResolutionHours: number;
  maintenanceActivityCount: number;
}

export function parseReportBreakdown(breakdownJson: string): ParsedBreakdown {
  try {
    const raw = JSON.parse(breakdownJson || "{}");
    if (raw.usersByCategory) {
      return {
        usersByCategory: raw.usersByCategory || {},
        complaintsByUserCategory: raw.complaintsByUserCategory || {},
        complaintsByAffectedRole: raw.complaintsByAffectedRole || {},
        escalatedComplaints: Number(raw.escalatedComplaints || 0),
        reopenedComplaints: Number(raw.reopenedComplaints || 0),
        averageResolutionHours: Number(raw.averageResolutionHours || 0),
        maintenanceActivityCount: Number(raw.maintenanceActivityCount || 0),
      };
    }
    return {
      usersByCategory: raw,
      complaintsByUserCategory: {},
      complaintsByAffectedRole: {},
      escalatedComplaints: 0,
      reopenedComplaints: 0,
      averageResolutionHours: 0,
      maintenanceActivityCount: 0,
    };
  } catch {
    return {
      usersByCategory: {},
      complaintsByUserCategory: {},
      complaintsByAffectedRole: {},
      escalatedComplaints: 0,
      reopenedComplaints: 0,
      averageResolutionHours: 0,
      maintenanceActivityCount: 0,
    };
  }
}

export function exportWeeklyReportCsv(report: AgxWeeklyReportRecord) {
  const b = parseReportBreakdown(report.breakdown_json);
  const rows: Array<[string, string | number]> = [
    ["Platform", "V2V Tech - Solar Smart AgriTech"],
    ["Report Week", report.week_label],
    ["Submitted By", report.submitted_by],
    ["Generated At", new Date(report.created_at).toLocaleString()],
    ["Total Credentials Created", report.credentials_created],
    ["Total Complaints Received", report.total_complaints],
    ["Total Resolved Complaints", report.resolved_complaints],
    ["Total Pending Complaints", report.pending_complaints],
    ["Escalated Complaints", b.escalatedComplaints],
    ["Reopened Complaints", b.reopenedComplaints],
    ["Average Resolution Time (Hours)", b.averageResolutionHours],
    ["App Maintenance Activity Count", b.maintenanceActivityCount],
    ["", ""],
    ["Users by Category", "Count"],
    ...Object.entries(b.usersByCategory),
    ["", ""],
    ["Complaints by User Category", "Count"],
    ...Object.entries(b.complaintsByUserCategory),
    ["", ""],
    ["Complaints by Affected Role", "Count"],
    ...Object.entries(b.complaintsByAffectedRole),
  ];

  const csv = rows
    .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `V2V_Weekly_Report_${report.week_label.replace(/[^a-zA-Z0-9_-]/g, "_")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportWeeklyReportPdf(report: AgxWeeklyReportRecord) {
  const b = parseReportBreakdown(report.breakdown_json);
  const renderRows = (obj: Record<string, number>) => {
    const entries = Object.entries(obj);
    if (entries.length === 0) return `<tr><td colspan="2" style="color:#64748b;">No records</td></tr>`;
    return entries
      .map(
        ([k, v]) =>
          `<tr><td style="padding:6px 10px;border:1px solid #cbd5e1;">${k}</td><td style="padding:6px 10px;border:1px solid #cbd5e1;font-weight:700;">${v}</td></tr>`
      )
      .join("");
  };

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>V2V Tech Weekly Report - ${report.week_label}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; padding: 28px; max-width: 820px; margin: auto; }
    h1 { color: #3b0764; margin-bottom: 4px; }
    .meta { color: #475569; font-size: 13px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 22px; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; }
    .card .lbl { font-size: 11px; color: #64748b; text-transform: uppercase; }
    .card .val { font-size: 20px; font-weight: 700; color: #15663e; margin-top: 4px; }
    h2 { font-size: 15px; color: #15663e; margin-top: 20px; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 14px; }
    th { text-align: left; padding: 6px 10px; background: #f1f5f9; border: 1px solid #cbd5e1; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <h1>V2V Tech – Weekly Operational Report</h1>
  <div class="meta">
    Week: <strong>${report.week_label}</strong> · Submitted By: <strong>${report.submitted_by}</strong> · Generated: ${new Date(report.created_at).toLocaleString()}
  </div>
  <div class="grid">
    <div class="card"><div class="lbl">Credentials Created</div><div class="val">${report.credentials_created}</div></div>
    <div class="card"><div class="lbl">Total Complaints</div><div class="val">${report.total_complaints}</div></div>
    <div class="card"><div class="lbl">Resolved / Closed</div><div class="val">${report.resolved_complaints}</div></div>
    <div class="card"><div class="lbl">Pending</div><div class="val">${report.pending_complaints}</div></div>
    <div class="card"><div class="lbl">Escalated</div><div class="val">${b.escalatedComplaints}</div></div>
    <div class="card"><div class="lbl">Reopened</div><div class="val">${b.reopenedComplaints}</div></div>
    <div class="card"><div class="lbl">Avg Resolution (h)</div><div class="val">${b.averageResolutionHours}h</div></div>
    <div class="card"><div class="lbl">Maintenance Actions</div><div class="val">${b.maintenanceActivityCount}</div></div>
  </div>
  <h2>Users by Category</h2>
  <table><thead><tr><th>Category</th><th>Count</th></tr></thead><tbody>${renderRows(b.usersByCategory)}</tbody></table>
  <h2>Complaints by User Category</h2>
  <table><thead><tr><th>User Category</th><th>Count</th></tr></thead><tbody>${renderRows(b.complaintsByUserCategory)}</tbody></table>
  <h2>Complaints by Affected Employee Role</h2>
  <table><thead><tr><th>Affected Role</th><th>Count</th></tr></thead><tbody>${renderRows(b.complaintsByAffectedRole)}</tbody></table>
</body>
</html>`;

  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}
