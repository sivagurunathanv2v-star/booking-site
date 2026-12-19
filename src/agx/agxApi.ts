export type AgxRole = "admin" | "maintenance";

export type AgxComplaintStatus =
  | "Submitted"
  | "Open"
  | "In Progress"
  | "Awaiting User Information"
  | "Escalated"
  | "Resolved"
  | "Closed"
  | "Reopened";

export interface AgxSessionUser {
  id: number;
  email: string;
  name: string;
  role: AgxRole;
  employeeId?: string;
  userType?: string;
  subRole?: string;
}

export interface AgxTermsAcceptanceRecord {
  id: number;
  employee_id: string;
  user_id: number;
  account_identity: string;
  employee_name: string;
  document_version: string;
  accepted_at: string;
  ip_address?: string;
}

export interface AgxTermsStatus {
  currentVersion: string;
  accepted: boolean;
  latestAcceptance: AgxTermsAcceptanceRecord | null;
}

export interface AgxComplaintEvidence {
  fileName: string;
  mimeType: string;
  size: number;
  storedName: string;
  url: string;
}

export interface AgxComplaintAuditLog {
  id: number;
  complaint_id: number;
  complaint_code: string;
  old_status: string;
  new_status: string;
  changed_by_name: string;
  changed_by_role: string;
  remarks: string;
  created_at: string;
}

export interface AgxCorrectionRequestRecord {
  id: number;
  target_type: string;
  target_ref: string;
  title: string;
  message: string;
  requested_by: string;
  status: "Pending" | "Acknowledged" | "Resolved";
  maintenance_response: string;
  created_at: string;
  resolved_at?: string | null;
}

export interface AgxUserRecord {
  id: number;
  user_type: string;
  sub_role: string;
  full_name: string;
  email: string;
  company_id: string;
  house_no?: string;
  contact_number: string;
  address: string;
  location: string;
  status: "Active" | "Inactive";
  created_at: string;
  updated_at?: string;
}

export interface AgxCredentialRequestRecord {
  id: number;
  request_code: string;
  user_type: string;
  sub_role: string;
  full_name: string;
  email: string;
  company_id: string;
  house_no: string;
  contact_number: string;
  address: string;
  location: string;
  notes: string;
  status: "Pending" | "Created" | "Rejected";
  created_at: string;
  processed_at?: string | null;
}

export interface AgxAdminAuthorityRecord {
  id: number;
  full_name: string;
  designation: string;
  email: string;
  status: string;
  created_by: string;
  created_at: string;
}

export interface AgxComplaintRecord {
  id: number;
  complaint_code: string;
  raised_by: string;
  reporter_id?: string;
  reporter_email?: string;
  user_type: string;
  against_role: string;
  affected_person_name?: string;
  affected_person_id?: string;
  complaint_category?: string;
  issue_title?: string;
  incident_date?: string;
  incident_time?: string;
  location?: string;
  issue_description: string;
  why_needed?: string;
  support_required?: string;
  how_v2v_can_help?: string;
  expected_action?: string;
  impact_level?: string;
  urgency_level?: string;
  previous_actions?: string;
  expected_resolution?: string;
  evidence_files_json?: string;
  assigned_to?: string;
  investigation_notes?: string;
  escalated_reason?: string;
  phone: string;
  status: AgxComplaintStatus;
  resolution_note: string;
  created_at: string;
  updated_at?: string;
  resolved_at?: string | null;
  closed_at?: string | null;
  reopened_count?: number;
}

export interface AgxPasswordResetRecord {
  id: number;
  email: string;
  user_name: string;
  contact_number?: string;
  status: "Pending" | "Resolved";
  requested_at: string;
  resolved_at?: string | null;
}

export interface AgxWeeklyReportRecord {
  id: number;
  week_label: string;
  credentials_created: number;
  total_complaints: number;
  resolved_complaints: number;
  pending_complaints: number;
  breakdown_json: string;
  submitted_by: string;
  created_at: string;
}

export interface AgxActivityLog {
  id: number;
  actor_role: string;
  action_type: string;
  description: string;
  created_at: string;
}

export interface AgxDashboardData {
  weekLabel: string;
  currentTermsVersion?: string;
  termsAccepted?: boolean;
  metrics: {
    credentialsCreated: number;
    activeUsers: number;
    complaintsReceived: number;
    resolvedComplaints: number;
    closedComplaints?: number;
    escalatedComplaints?: number;
    reopenedComplaints?: number;
    pendingComplaints: number;
    inProgressComplaints: number;
    averageResolutionHours?: number;
    pendingResetRequests: number;
    pendingCredentialRequests?: number;
    pendingCorrectionRequests?: number;
  };
  breakdown: Record<string, number>;
  complaintsByUserCategory?: Record<string, number>;
  complaintsByAffectedRole?: Record<string, number>;
  weeklyChart: Array<{ label: string; count: number }>;
  reports: AgxWeeklyReportRecord[];
  activities: AgxActivityLog[];
}

const getBase = () => (typeof window !== "undefined" ? window.location.origin : "");

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Unexpected response from server (${res.status}).`);
  }
  if (!res.ok) {
    throw new Error(parsed?.error || `Request failed (${res.status}).`);
  }
  return parsed as T;
}

export const agxApi = {
  // Public Client Home Page endpoints
  async submitPublicCredentialRequest(payload: {
    userType: string;
    subRole?: string;
    fullName: string;
    email: string;
    companyId?: string;
    houseNo?: string;
    contactNumber: string;
    address: string;
    location: string;
    notes?: string;
  }): Promise<{ message: string; data: { id: number; requestCode: string; status: string } }> {
    const res = await fetch(`${getBase()}/api/agx/public/credential-request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async submitPublicForgotPassword(payload: {
    email: string;
    contactNumber?: string;
  }): Promise<{ message: string }> {
    const res = await fetch(`${getBase()}/api/agx/public/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async submitPublicComplaint(payload: {
    raisedBy: string;
    reporterId?: string;
    reporterEmail?: string;
    userType: string;
    againstRole: string;
    affectedPersonName?: string;
    affectedPersonId?: string;
    complaintCategory?: string;
    issueTitle?: string;
    incidentDate?: string;
    incidentTime?: string;
    location?: string;
    issueDescription: string;
    whyNeeded?: string;
    supportRequired?: string;
    howV2vCanHelp?: string;
    expectedAction?: string;
    impactLevel?: string;
    urgencyLevel?: string;
    previousActions?: string;
    expectedResolution?: string;
    phone?: string;
    evidenceFiles?: Array<{ fileName: string; mimeType: string; dataBase64: string }>;
  }): Promise<{ message: string; data: AgxComplaintRecord }> {
    const res = await fetch(`${getBase()}/api/agx/public/complaints`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async trackPublicComplaint(
    code: string,
    contact?: string
  ): Promise<{
    data: {
      complaint: AgxComplaintRecord;
      timeline: Array<{ old_status: string; new_status: string; changed_by_role: string; remarks: string; created_at: string }>;
    };
  }> {
    const qs = new URLSearchParams({ code });
    if (contact) qs.set("contact", contact);
    const res = await fetch(`${getBase()}/api/agx/public/complaints/track?${qs.toString()}`);
    return parseJson(res);
  },

  async reopenPublicComplaint(code: string, reason: string): Promise<{ message: string }> {
    const res = await fetch(`${getBase()}/api/agx/public/complaints/${encodeURIComponent(code)}/reopen`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    return parseJson(res);
  },

  async activateAccount(token: string, password: string): Promise<{ message: string }> {
    const res = await fetch(`${getBase()}/api/agx/auth/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    return parseJson(res);
  },

  async getTermsStatus(token: string): Promise<AgxTermsStatus> {
    const res = await fetch(`${getBase()}/api/agx/terms/status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxTermsStatus }>(res);
    return json.data;
  },

  async acceptTerms(token: string, version: string): Promise<{ message: string; data: AgxTermsAcceptanceRecord }> {
    const res = await fetch(`${getBase()}/api/agx/terms/accept`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ accepted: true, version }),
    });
    return parseJson(res);
  },

  async getTermsAcceptances(token: string): Promise<AgxTermsAcceptanceRecord[]> {
    const res = await fetch(`${getBase()}/api/agx/terms/acceptances`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxTermsAcceptanceRecord[] }>(res);
    return json.data || [];
  },

  async login(payload: {
    email: string;
    password: string;
    role?: AgxRole;
  }): Promise<{ token: string; user: AgxSessionUser }> {
    const res = await fetch(`${getBase()}/api/agx/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJson<{ data: { token: string; user: AgxSessionUser } }>(res);
    return json.data;
  },

  async requestForgotPassword(email: string): Promise<{ message: string }> {
    const res = await fetch(`${getBase()}/api/agx/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    return parseJson<{ message: string }>(res);
  },

  async getDashboard(token: string, week: string): Promise<AgxDashboardData> {
    const res = await fetch(`${getBase()}/api/agx/dashboard?week=${encodeURIComponent(week)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxDashboardData }>(res);
    return json.data;
  },

  async getCredentialRequests(token: string): Promise<AgxCredentialRequestRecord[]> {
    const res = await fetch(`${getBase()}/api/agx/credential-requests`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxCredentialRequestRecord[] }>(res);
    return json.data || [];
  },

  async approveCredentialRequest(
    token: string,
    id: number
  ): Promise<{ message: string; data: { user: AgxUserRecord; activationUrl?: string; temporaryPassword?: string; emailSent: boolean } }> {
    const res = await fetch(`${getBase()}/api/agx/credential-requests/${id}/approve`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJson(res);
  },

  async rejectCredentialRequest(token: string, id: number): Promise<{ message: string }> {
    const res = await fetch(`${getBase()}/api/agx/credential-requests/${id}/reject`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    return parseJson(res);
  },

  async getUsers(token: string): Promise<AgxUserRecord[]> {
    const res = await fetch(`${getBase()}/api/agx/users`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxUserRecord[] }>(res);
    return json.data || [];
  },

  async createUser(
    token: string,
    payload: {
      userType: string;
      subRole: string;
      fullName: string;
      email: string;
      companyId?: string;
      houseNo?: string;
      contactNumber: string;
      address: string;
      location: string;
    }
  ): Promise<{ message: string; data: { user: AgxUserRecord; activationUrl?: string; temporaryPassword?: string; emailSent?: boolean } }> {
    const res = await fetch(`${getBase()}/api/agx/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async updateUser(
    token: string,
    id: number,
    payload: Partial<{
      fullName: string;
      contactNumber: string;
      companyId: string;
      houseNo: string;
      location: string;
      status: "Active" | "Inactive";
    }>
  ): Promise<AgxUserRecord> {
    const res = await fetch(`${getBase()}/api/agx/users/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await parseJson<{ data: AgxUserRecord }>(res);
    return json.data;
  },

  async getAdminAuthorities(token: string): Promise<AgxAdminAuthorityRecord[]> {
    const res = await fetch(`${getBase()}/api/agx/admin/authorities`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxAdminAuthorityRecord[] }>(res);
    return json.data || [];
  },

  async createAdminAuthority(
    token: string,
    payload: { fullName: string; designation: string; email: string; password?: string }
  ): Promise<{ message: string; data: { authority: AgxAdminAuthorityRecord; password: string; emailSent: boolean } }> {
    const res = await fetch(`${getBase()}/api/agx/admin/authorities`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async getPasswordResets(token: string): Promise<AgxPasswordResetRecord[]> {
    const res = await fetch(`${getBase()}/api/agx/password-resets`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxPasswordResetRecord[] }>(res);
    return json.data || [];
  },

  async resetUserPassword(
    token: string,
    payload: { email: string; newPassword?: string }
  ): Promise<{ message: string; data: { email: string; activationUrl?: string; temporaryPassword?: string; emailSent?: boolean } }> {
    const res = await fetch(`${getBase()}/api/agx/users/reset-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async getComplaints(token: string): Promise<AgxComplaintRecord[]> {
    const res = await fetch(`${getBase()}/api/agx/complaints`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxComplaintRecord[] }>(res);
    return json.data || [];
  },

  async createComplaint(
    token: string,
    payload: {
      raisedBy: string;
      reporterId?: string;
      reporterEmail?: string;
      userType: string;
      againstRole: string;
      affectedPersonName?: string;
      affectedPersonId?: string;
      complaintCategory?: string;
      issueTitle?: string;
      incidentDate?: string;
      incidentTime?: string;
      location?: string;
      issueDescription: string;
      whyNeeded?: string;
      supportRequired?: string;
      howV2vCanHelp?: string;
      expectedAction?: string;
      impactLevel?: string;
      urgencyLevel?: string;
      previousActions?: string;
      expectedResolution?: string;
      phone?: string;
      evidenceFiles?: Array<{ fileName: string; mimeType: string; dataBase64: string }>;
    }
  ): Promise<{ message: string; data: AgxComplaintRecord }> {
    const res = await fetch(`${getBase()}/api/agx/complaints`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async getComplaintAudit(token: string, id: number): Promise<AgxComplaintAuditLog[]> {
    const res = await fetch(`${getBase()}/api/agx/complaints/${id}/audit`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxComplaintAuditLog[] }>(res);
    return json.data || [];
  },

  async updateComplaint(
    token: string,
    id: number,
    payload: {
      status?: AgxComplaintStatus;
      resolutionNote?: string;
      investigationNotes?: string;
      assignedTo?: string;
      escalatedReason?: string;
      urgencyLevel?: string;
    }
  ): Promise<{ message: string; data: AgxComplaintRecord }> {
    const res = await fetch(`${getBase()}/api/agx/complaints/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async getCorrectionRequests(token: string): Promise<AgxCorrectionRequestRecord[]> {
    const res = await fetch(`${getBase()}/api/agx/admin/corrections`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxCorrectionRequestRecord[] }>(res);
    return json.data || [];
  },

  async createCorrectionRequest(
    token: string,
    payload: { targetType: string; targetRef?: string; title: string; message: string }
  ): Promise<{ message: string; data: AgxCorrectionRequestRecord }> {
    const res = await fetch(`${getBase()}/api/agx/admin/corrections`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async updateCorrectionRequest(
    token: string,
    id: number,
    payload: { status: "Pending" | "Acknowledged" | "Resolved"; maintenanceResponse?: string }
  ): Promise<{ message: string; data: AgxCorrectionRequestRecord }> {
    const res = await fetch(`${getBase()}/api/agx/admin/corrections/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async getWeeklyReports(token: string): Promise<AgxWeeklyReportRecord[]> {
    const res = await fetch(`${getBase()}/api/agx/weekly-reports`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await parseJson<{ data: AgxWeeklyReportRecord[] }>(res);
    return json.data || [];
  },

  async submitWeeklyReport(
    token: string,
    weekLabel: string
  ): Promise<{ message: string; data: AgxWeeklyReportRecord }> {
    const res = await fetch(`${getBase()}/api/agx/weekly-reports`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ weekLabel }),
    });
    return parseJson(res);
  },
};
