const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const {
  run,
  get,
  all,
  initAgxDb,
  hashAgxPassword,
  verifyAgxPassword,
} = require('./agxDb.cjs');
const { get: getBookingDb } = require('./bookingDb.cjs');

const SESSION_SECRET =
  process.env.SOLARHARVEST_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAIN_ADMIN_EMAIL = 'arunsekar.v2v@gmail.com';
const CURRENT_TERMS_VERSION = process.env.AGX_TERMS_VERSION || '1.0';
const AGX_DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : __dirname;
const AGX_UPLOAD_DIR = path.resolve(AGX_DATA_DIR, 'uploads', 'agx-complaints');
const ALLOWED_COMPLAINT_STATUSES = [
  'Submitted',
  'Open',
  'In Progress',
  'Awaiting User Information',
  'Escalated',
  'Resolved',
  'Closed',
  'Reopened',
];

const ensureUploadDir = () => {
  if (!fs.existsSync(AGX_UPLOAD_DIR)) {
    fs.mkdirSync(AGX_UPLOAD_DIR, { recursive: true });
  }
};

const ALLOWED_MIME_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const hasValidMagicBytes = (buf, mimeType) => {
  if (!buf || buf.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buf.slice(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return buf.slice(0, 4).toString('ascii') === 'RIFF';
  }
  return false;
};

const saveEvidenceFiles = (files) => {
  if (!Array.isArray(files) || files.length === 0) return [];
  if (files.length > 5) {
    throw new Error('Maximum 5 supporting evidence files are allowed.');
  }
  ensureUploadDir();
  const saved = [];
  for (const f of files) {
    if (!f || typeof f.dataBase64 !== 'string' || typeof f.mimeType !== 'string') {
      throw new Error('Invalid evidence file payload.');
    }
    const mime = f.mimeType.toLowerCase().trim();
    const ext = ALLOWED_MIME_EXT[mime];
    if (!ext) {
      throw new Error(`Unsupported file type (${mime}). Only PNG, JPG, WEBP, and PDF are allowed.`);
    }
    const cleanBase64 = f.dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      throw new Error('Each evidence file must be non-empty and under 5 MB.');
    }
    if (!hasValidMagicBytes(buffer, mime)) {
      throw new Error(`File "${f.fileName || 'attachment'}" failed content signature validation.`);
    }
    const storedName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(AGX_UPLOAD_DIR, storedName), buffer);
    saved.push({
      fileName: String(f.fileName || storedName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100),
      mimeType: mime,
      size: buffer.length,
      storedName,
      url: `/api/agx/complaints/evidence/${storedName}`,
    });
  }
  return saved;
};

const getMailTransporter = () => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

const sendCredentialEmail = async ({ to, fullName, roleLabel, accountRef, activationUrl, isReset = false }) => {
  const transporter = getMailTransporter();
  if (!transporter) return false;
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject: isReset
        ? 'V2V Tech — Secure Password Reset Link'
        : 'V2V Tech — Account Activation & Password Setup',
      html: `
        <div style="font-family: sans-serif; max-width: 540px; margin: auto; padding: 22px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #15663E;">V2V Tech · Central Credential Management</h2>
          <p>Hello <strong>${fullName}</strong>,</p>
          <p>${
            isReset
              ? 'Your password reset request has been verified by our App Maintenance team. Use the secure, time-limited link below to set a new password:'
              : 'Your V2V Tech account has been created by our App Maintenance team. Use the secure, time-limited activation link below to initialize your password:'
          }</p>
          <div style="background: #f8fafc; padding: 14px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>User Category:</strong> ${roleLabel}</p>
            <p style="margin: 4px 0;"><strong>Registered Email:</strong> ${to}</p>
            <p style="margin: 4px 0;"><strong>Account Reference:</strong> ${accountRef || 'V2V-ACC'}</p>
          </div>
          <p style="margin: 18px 0;">
            <a href="${activationUrl}" style="display:inline-block;background:#6d28d9;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">
              ${isReset ? 'Reset My Password' : 'Activate Account & Set Password'}
            </a>
          </p>
          <p style="font-size: 12px; color: #64748b;">
            This link expires in 24 hours. For security, V2V Tech never sends permanent passwords via email.
            If you need assistance, contact Official Support at ${process.env.EMAIL_USER}.
          </p>
        </div>
      `,
    });
    return true;
  } catch (err) {
    console.error('Failed to send credential email:', err.message);
    return false;
  }
};

const timingSafeCompare = (a, b) => {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const verifyScryptHash = (password, storedHash) =>
  new Promise((resolve, reject) => {
    const [salt, keyHex] = String(storedHash || '').split(':');
    if (!salt || !keyHex) return resolve(false);
    const keyBuf = Buffer.from(keyHex, 'hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      if (keyBuf.length !== derivedKey.length) return resolve(false);
      resolve(crypto.timingSafeEqual(keyBuf, derivedKey));
    });
  });

const issueAgxToken = (user) => {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role, // 'admin' | 'maintenance'
      exp: Date.now() + SESSION_TTL_MS,
      jti: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const verifyAgxToken = (token) => {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!timingSafeCompare(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'maintenance') return null;
    return parsed;
  } catch {
    return null;
  }
};

const requireAgxAuth = (allowedRoles = ['admin', 'maintenance']) => (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const session = verifyAgxToken(authHeader.slice(7).trim());
  if (!session || !allowedRoles.includes(session.role)) {
    return res.status(403).json({ error: 'Access denied for your role.' });
  }
  req.agxUser = session;
  return next();
};

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const generateTempPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = 'V2V@';
  for (let i = 0; i < 6; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
};

const logActivity = async (actorRole, actionType, description) => {
  try {
    await run(
      `INSERT INTO agx_activity_logs (actor_role, action_type, description) VALUES (?, ?, ?)`,
      [actorRole, actionType, description]
    );
  } catch {
    // non-fatal
  }
};

const registerAgxRoutes = (app) => {
  const router = express.Router();

  router.use(async (_req, res, next) => {
    try {
      await initAgxDb();
      next();
    } catch (err) {
      console.error('AGX DB init error:', err);
      res.status(500).json({ error: 'V2V-AGX database unavailable.' });
    }
  });

  // ==================== PUBLIC CLIENT ENDPOINTS (HOME PAGE) ====================
  router.post('/public/credential-request', async (req, res) => {
    try {
      const userType = typeof req.body?.userType === 'string' ? req.body.userType.trim() : '';
      const subRole = typeof req.body?.subRole === 'string' ? req.body.subRole.trim() : '';
      const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const companyId = typeof req.body?.companyId === 'string' ? req.body.companyId.trim() : '';
      const houseNo = typeof req.body?.houseNo === 'string' ? req.body.houseNo.trim() : '';
      const contactNumber = typeof req.body?.contactNumber === 'string' ? req.body.contactNumber.trim() : '';
      const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
      const location = typeof req.body?.location === 'string' ? req.body.location.trim() : '';
      const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 400) : '';

      if (!userType || !fullName || !isValidEmail(email) || !contactNumber || !address || !location) {
        return res.status(400).json({
          error: 'Please fill in all required fields (Role, Name, Mail ID, Contact Number, Address, Location).',
        });
      }

      if (userType === 'Customer' && !houseNo) {
        return res.status(400).json({ error: 'House No is required for Customer credential requests.' });
      }
      if (['Bulk Buyer', 'MSME', 'Maintenance Person', 'Delivery Partner'].includes(userType) && !companyId) {
        return res.status(400).json({
          error: userType === 'Bulk Buyer' ? 'Shop ID is required.' : 'Company ID is required.',
        });
      }

      const requestCode = `REQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const inserted = await run(
        `INSERT INTO agx_credential_requests (
          request_code, user_type, sub_role, full_name, email, company_id, house_no,
          contact_number, address, location, notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
        [requestCode, userType, subRole, fullName, email, companyId, houseNo, contactNumber, address, location, notes]
      );

      const roleDisplay = subRole ? `${userType} (${subRole})` : userType;
      await logActivity(
        'Client Portal',
        'credential_request',
        `New ${roleDisplay} credential request (${requestCode}) submitted by ${fullName} (${email})`
      );

      res.status(201).json({
        message: 'Your credential request has been sent to App Maintenance. Once created, your login details will be sent to your registered Mail ID.',
        data: { id: inserted.lastID, requestCode, status: 'Pending' },
      });
    } catch (err) {
      console.error('Public credential request error:', err);
      res.status(500).json({ error: 'Failed to submit credential request.' });
    }
  });

  router.post('/public/forgot-password', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const contactNumber = typeof req.body?.contactNumber === 'string' ? req.body.contactNumber.trim() : '';

      if (!email || !isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter your registered Mail ID.' });
      }

      const user = await get(`SELECT full_name, contact_number FROM agx_users WHERE LOWER(email) = ?`, [email]);
      await run(
        `INSERT INTO agx_password_resets (email, user_name, contact_number, status) VALUES (?, ?, ?, 'Pending')`,
        [email, user?.full_name || '', contactNumber || user?.contact_number || '']
      );

      await logActivity(
        'Client Portal',
        'password_reset_requested',
        `Forgot password verification requested for ${email}`
      );

      res.json({
        message: 'Verification request submitted. App Maintenance will verify your details and re-send your credentials to your registered Mail ID.',
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to submit forgot password request.' });
    }
  });

  router.post('/public/complaints', async (req, res) => {
    try {
      const b = req.body || {};
      const str = (v, max = 1000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

      const raisedBy = str(b.raisedBy, 120);
      const reporterId = str(b.reporterId, 60);
      const reporterEmail = str(b.reporterEmail, 120).toLowerCase();
      const userType = str(b.userType, 60);
      const againstRole = str(b.againstRole, 60);
      const affectedPersonName = str(b.affectedPersonName, 120);
      const affectedPersonId = str(b.affectedPersonId, 60);
      const complaintCategory = str(b.complaintCategory, 120);
      const issueTitle = str(b.issueTitle, 160);
      const incidentDate = str(b.incidentDate, 30);
      const incidentTime = str(b.incidentTime, 30);
      const location = str(b.location, 180);
      const issueDescription = str(b.issueDescription, 2000);
      const whyNeeded = str(b.whyNeeded, 1000);
      const supportRequired = str(b.supportRequired, 300);
      const howV2vCanHelp = str(b.howV2vCanHelp, 1000);
      const expectedAction = str(b.expectedAction, 1000);
      const impactLevel = ['Low', 'Medium', 'High', 'Critical'].includes(str(b.impactLevel, 30))
        ? str(b.impactLevel, 30)
        : 'Medium';
      const urgencyLevel = ['Low', 'Medium', 'High', 'Critical'].includes(str(b.urgencyLevel, 30))
        ? str(b.urgencyLevel, 30)
        : 'Medium';
      const previousActions = str(b.previousActions, 1000);
      const expectedResolution = str(b.expectedResolution, 1000);
      const phone = str(b.phone, 40);

      const ALLOWED_ROUTING = {
        Farmer: ['Maintenance Person', 'Surveyor'],
        Customer: ['Delivery Man', 'Package Man'],
        'Bulk Buyer': ['Delivery Man', 'Package Man'],
        MSME: ['Delivery Man', 'Package Man'],
      };

      if (!raisedBy || !userType || !againstRole || !issueDescription) {
        return res.status(400).json({
          error: 'Please fill in Your Name, Your Role, Complaint Against, and Issue Description.',
        });
      }

      const allowedTargets = ALLOWED_ROUTING[userType];
      if (!allowedTargets || !allowedTargets.includes(againstRole)) {
        return res.status(400).json({
          error: 'Please select a valid complaint target for your role.',
        });
      }

      let evidenceFiles = [];
      try {
        evidenceFiles = saveEvidenceFiles(b.evidenceFiles);
      } catch (fileErr) {
        return res.status(400).json({ error: fileErr.message });
      }

      const latest = await get(`SELECT id FROM agx_complaints ORDER BY id DESC LIMIT 1`);
      const nextNum = 1026 + (latest ? latest.id : 0);
      const complaintCode = `CMP-${nextNum}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const inserted = await run(
        `INSERT INTO agx_complaints (
          complaint_code, raised_by, reporter_id, reporter_email, user_type, against_role,
          affected_person_name, affected_person_id, complaint_category, issue_title,
          incident_date, incident_time, location, issue_description,
          why_needed, support_required, how_v2v_can_help, expected_action,
          impact_level, urgency_level, previous_actions, expected_resolution,
          evidence_files_json, phone, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open')`,
        [
          complaintCode,
          raisedBy,
          reporterId,
          reporterEmail,
          userType,
          againstRole,
          affectedPersonName,
          affectedPersonId,
          complaintCategory || `${userType} Service Issue`,
          issueTitle || issueDescription.slice(0, 80),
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
          JSON.stringify(evidenceFiles),
          phone,
        ]
      );

      await run(
        `INSERT INTO agx_complaint_audit_logs (complaint_id, complaint_code, old_status, new_status, changed_by_name, changed_by_role, remarks)
         VALUES (?, ?, 'Submitted', 'Open', ?, ?, ?)`,
        [inserted.lastID, complaintCode, raisedBy, userType, 'Report submitted and queued for App Maintenance review']
      );

      const created = await get(`SELECT * FROM agx_complaints WHERE id = ?`, [inserted.lastID]);
      await logActivity(
        'Client Portal',
        'complaint_registered',
        `${complaintCode}: ${raisedBy} (${userType}) reported [${urgencyLevel}] ${issueTitle || 'service issue'} against ${againstRole}`
      );

      res.status(201).json({
        message: `Your service issue (${complaintCode}) has been reported to the App Maintenance team.`,
        data: created,
      });
    } catch (err) {
      console.error('Public complaint error:', err);
      res.status(500).json({ error: 'Failed to submit service complaint.' });
    }
  });

  // Public complaint tracking (never exposes internal investigation_notes)
  router.get('/public/complaints/track', async (req, res) => {
    try {
      const code = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';
      const contact = typeof req.query.contact === 'string' ? req.query.contact.trim().toLowerCase() : '';
      if (!code) {
        return res.status(400).json({ error: 'Complaint ID is required.' });
      }
      const row = await get(
        `SELECT id, complaint_code, raised_by, reporter_id, reporter_email, user_type, against_role,
                affected_person_name, complaint_category, issue_title, incident_date, incident_time,
                location, issue_description, support_required, impact_level, urgency_level,
                expected_resolution, evidence_files_json, status, resolution_note,
                created_at, updated_at, resolved_at, closed_at, reopened_count
         FROM agx_complaints WHERE UPPER(complaint_code) = ?`,
        [code]
      );
      if (!row) {
        return res.status(404).json({ error: `No complaint found with ID ${code}.` });
      }
      if (contact) {
        const matchesEmail = (row.reporter_email || '').toLowerCase() === contact;
        const matchesId = (row.reporter_id || '').toLowerCase() === contact;
        if (row.reporter_email && !matchesEmail && !matchesId) {
          return res.status(403).json({ error: 'Verification failed. Email or Reporter ID does not match.' });
        }
      }
      const audit = await all(
        `SELECT old_status, new_status, changed_by_role, remarks, created_at
         FROM agx_complaint_audit_logs WHERE complaint_id = ? ORDER BY id ASC`,
        [row.id]
      );
      res.json({ data: { complaint: row, timeline: audit } });
    } catch (err) {
      res.status(500).json({ error: 'Failed to track complaint.' });
    }
  });

  router.post('/public/complaints/:code/reopen', async (req, res) => {
    try {
      const code = String(req.params.code || '').trim().toUpperCase();
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
      const row = await get(`SELECT * FROM agx_complaints WHERE UPPER(complaint_code) = ?`, [code]);
      if (!row) {
        return res.status(404).json({ error: 'Complaint not found.' });
      }
      if (!['Resolved', 'Closed'].includes(row.status)) {
        return res.status(400).json({ error: 'Only Resolved or Closed complaints can be reopened.' });
      }
      if (!reason) {
        return res.status(400).json({ error: 'Please provide a reason for reopening the complaint.' });
      }
      await run(
        `UPDATE agx_complaints
         SET status = 'Reopened', reopened_count = COALESCE(reopened_count, 0) + 1, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [row.id]
      );
      await run(
        `INSERT INTO agx_complaint_audit_logs (complaint_id, complaint_code, old_status, new_status, changed_by_name, changed_by_role, remarks)
         VALUES (?, ?, ?, 'Reopened', ?, ?, ?)`,
        [row.id, row.complaint_code, row.status, row.raised_by, row.user_type, `Reopened by user: ${reason}`]
      );
      await logActivity('Client Portal', 'complaint_reopened', `${row.complaint_code} reopened by ${row.raised_by}`);
      res.json({ message: `Complaint ${row.complaint_code} has been reopened for further review.` });
    } catch (err) {
      res.status(500).json({ error: 'Failed to reopen complaint.' });
    }
  });

  // Serve uploaded evidence files safely
  router.get('/complaints/evidence/:filename', (req, res) => {
    const safeName = path.basename(String(req.params.filename || ''));
    if (!safeName || safeName.includes('..')) {
      return res.status(400).json({ error: 'Invalid filename.' });
    }
    const filePath = path.join(AGX_UPLOAD_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Evidence file not found.' });
    }
    return res.sendFile(filePath);
  });

  // Account activation & password setup via time-limited token
  router.post('/auth/activate', async (req, res) => {
    try {
      const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
      const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!token || newPassword.length < 8) {
        return res.status(400).json({
          error: 'Valid activation token and a strong password (minimum 8 characters) are required.',
        });
      }
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const user = await get(
        `SELECT id, full_name, email, activation_expires_at FROM agx_users WHERE activation_token_hash = ?`,
        [tokenHash]
      );
      if (!user) {
        return res.status(400).json({ error: 'Invalid or already-used activation link.' });
      }
      if (user.activation_expires_at && new Date(user.activation_expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: 'This activation link has expired. Please request a new reset link.' });
      }
      const passwordHash = await hashAgxPassword(newPassword);
      await run(
        `UPDATE agx_users
         SET password_hash = ?, activation_token_hash = '', activation_expires_at = NULL,
             email_verified = 1, must_change_password = 0, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [passwordHash, user.id]
      );
      await logActivity('User', 'account_activated', `${user.full_name} (${user.email}) activated account and set password`);
      res.json({ message: 'Your account is activated and your password has been set securely. You can now sign in.' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to activate account.' });
    }
  });

  // ==================== AUTHENTICATION ====================
  router.post('/auth/login', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const requestedRole = typeof req.body?.role === 'string' ? req.body.role.trim() : '';

      if (!email || !password) {
        return res.status(400).json({ error: 'Email ID and password are required.' });
      }

      // Check Admin login (Main Admin OR Higher Authority created by Admin)
      if (requestedRole === 'admin' || (!requestedRole && email === MAIN_ADMIN_EMAIL)) {
        if (email === MAIN_ADMIN_EMAIL) {
          const envPassword = process.env.SOLARHARVEST_ADMIN_PASSWORD || '';
          const adminRow = await getBookingDb(
            `SELECT password_hash, credential_source FROM solarharvest_admin WHERE id = 1`
          ).catch(() => null);

          let validAdmin = false;
          if (adminRow?.credential_source === 'changed') {
            validAdmin = await verifyScryptHash(password, adminRow.password_hash);
          } else if (envPassword) {
            validAdmin = timingSafeCompare(password, envPassword);
          }

          if (!validAdmin) {
            return res.status(401).json({ error: 'Invalid Admin email or password.' });
          }

          const user = { id: 0, email: MAIN_ADMIN_EMAIL, name: 'Arun Sekar (Super Admin)', role: 'admin' };
          const token = issueAgxToken(user);
          return res.json({ data: { token, user } });
        }

        // Check Higher Authority Admin table
        const authority = await get(
          `SELECT * FROM agx_admin_authorities WHERE LOWER(email) = ? AND status = 'Active'`,
          [email]
        );
        if (!authority || !(await verifyAgxPassword(password, authority.password_hash))) {
          return res.status(401).json({ error: 'Invalid Admin email or password.' });
        }

        const user = {
          id: authority.id,
          email: authority.email,
          name: `${authority.full_name} (${authority.designation})`,
          role: 'admin',
        };
        const token = issueAgxToken(user);
        return res.json({ data: { token, user } });
      }

      // App Maintenance Operator login
      const operator = await get(
        `SELECT * FROM agx_users WHERE LOWER(email) = ?`,
        [email]
      );

      if (!operator || !(await verifyAgxPassword(password, operator.password_hash))) {
        return res.status(401).json({ error: 'Invalid Email ID or password.' });
      }

      if (operator.status !== 'Active') {
        return res.status(403).json({ error: 'Your account is currently inactive. Contact App Maintenance.' });
      }

      if (requestedRole === 'maintenance' && operator.user_type !== 'Maintenance Person') {
        return res.status(403).json({ error: 'This account does not have App Maintenance operator access.' });
      }

      const user = {
        id: operator.id,
        email: operator.email,
        name: operator.full_name,
        role: 'maintenance',
        employeeId: operator.company_id || `EMP-${operator.id}`,
        userType: operator.user_type,
        subRole: operator.sub_role,
      };
      const token = issueAgxToken(user);
      await logActivity('App Maintenance', 'login', `${operator.full_name} signed into App Maintenance Portal`);
      return res.json({ data: { token, user } });
    } catch (err) {
      console.error('AGX login error:', err);
      res.status(500).json({ error: 'Authentication failed.' });
    }
  });

  // Public Forgot Password request from Sign In page
  router.post('/auth/forgot-password', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (!email || !isValidEmail(email)) {
        return res.status(400).json({ error: 'Please enter a valid Email ID.' });
      }

      const user = await get(`SELECT full_name, contact_number FROM agx_users WHERE LOWER(email) = ?`, [email]);
      await run(
        `INSERT INTO agx_password_resets (email, user_name, contact_number, status) VALUES (?, ?, ?, 'Pending')`,
        [email, user?.full_name || '', user?.contact_number || '']
      );
      await logActivity('System', 'password_reset_requested', `Password reset requested for ${email}`);
      res.json({ message: 'Password reset request submitted to App Maintenance.' });
    } catch (err) {
      res.status(500).json({ error: 'Failed to submit password reset request.' });
    }
  });

  // ==================== CREDENTIAL CREATION TERMS & CONDITIONS ====================
  const getLatestTermsAcceptance = async (userId) => {
    return get(
      `SELECT * FROM agx_terms_acceptances
       WHERE user_id = ? AND document_version = ?
       ORDER BY id DESC LIMIT 1`,
      [userId, CURRENT_TERMS_VERSION]
    );
  };

  router.get('/terms/status', requireAgxAuth(['admin', 'maintenance']), async (req, res) => {
    try {
      const latestAcceptance = await getLatestTermsAcceptance(req.agxUser.id);
      res.json({
        data: {
          currentVersion: CURRENT_TERMS_VERSION,
          accepted: Boolean(latestAcceptance),
          latestAcceptance: latestAcceptance || null,
        },
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to check Terms & Conditions acceptance status.' });
    }
  });

  router.post('/terms/accept', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const confirmed = req.body?.accepted === true;
      const version = typeof req.body?.version === 'string' ? req.body.version.trim() : CURRENT_TERMS_VERSION;
      if (!confirmed) {
        return res.status(400).json({ error: 'You must check the acceptance box to accept the Terms & Conditions.' });
      }
      if (version !== CURRENT_TERMS_VERSION) {
        return res.status(409).json({
          error: `Policy version mismatch. Current required version is v${CURRENT_TERMS_VERSION}.`,
        });
      }

      const operator = await get(`SELECT id, full_name, email, company_id FROM agx_users WHERE id = ?`, [
        req.agxUser.id,
      ]);
      const employeeId = (operator?.company_id || `EMP-${req.agxUser.id}`).trim();
      const ipAddress = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').slice(0, 100);
      const userAgent = String(req.headers['user-agent'] || '').slice(0, 250);

      const inserted = await run(
        `INSERT INTO agx_terms_acceptances (employee_id, user_id, account_identity, employee_name, document_version, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          employeeId,
          req.agxUser.id,
          operator?.email || req.agxUser.email,
          operator?.full_name || req.agxUser.name,
          CURRENT_TERMS_VERSION,
          ipAddress,
          userAgent,
        ]
      );

      const record = await get(`SELECT * FROM agx_terms_acceptances WHERE id = ?`, [inserted.lastID]);
      await logActivity(
        'App Maintenance',
        'terms_accepted',
        `${record.employee_name} (${record.employee_id}) accepted Credential Creation Terms & Conditions v${CURRENT_TERMS_VERSION}`
      );
      res.status(201).json({
        message: `Terms & Conditions v${CURRENT_TERMS_VERSION} acceptance recorded.`,
        data: record,
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to record Terms & Conditions acceptance.' });
    }
  });

  router.get('/terms/acceptances', requireAgxAuth(['admin', 'maintenance']), async (_req, res) => {
    try {
      const rows = await all(`SELECT * FROM agx_terms_acceptances ORDER BY id DESC LIMIT 100`);
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load terms acceptance audit records.' });
    }
  });

  // ==================== DASHBOARD & ANALYTICS ====================
  router.get('/dashboard', requireAgxAuth(['admin', 'maintenance']), async (req, res) => {
    try {
      const weekLabel = typeof req.query.week === 'string' ? req.query.week : '01 Dec - 07 Dec 2026';

      const users = await all(`SELECT id, user_type, sub_role, status, created_at FROM agx_users`);
      const complaints = await all(
        `SELECT id, user_type, against_role, status, urgency_level, reopened_count, created_at, resolved_at FROM agx_complaints`
      );
      const pendingResets = await all(`SELECT id FROM agx_password_resets WHERE status = 'Pending'`);
      const pendingRequests = await all(`SELECT id FROM agx_credential_requests WHERE status = 'Pending'`);
      const pendingCorrections = await all(`SELECT id FROM agx_correction_requests WHERE status = 'Pending'`);
      const reports = await all(`SELECT * FROM agx_weekly_reports ORDER BY id DESC LIMIT 10`);
      const activities = await all(`SELECT * FROM agx_activity_logs ORDER BY id DESC LIMIT 30`);
      const termsAccepted = req.agxUser.role === 'maintenance'
        ? Boolean(await getLatestTermsAcceptance(req.agxUser.id))
        : true;

      const totalUsers = users.length;
      const activeUsers = users.filter((u) => u.status === 'Active').length;
      const totalComplaints = complaints.length;
      const resolvedComplaints = complaints.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
      const closedComplaints = complaints.filter((c) => c.status === 'Closed').length;
      const escalatedComplaints = complaints.filter((c) => c.status === 'Escalated').length;
      const reopenedComplaints = complaints.filter((c) => c.status === 'Reopened' || (c.reopened_count || 0) > 0).length;
      const pendingComplaints = complaints.filter((c) => !['Resolved', 'Closed'].includes(c.status)).length;
      const inProgressComplaints = complaints.filter((c) => c.status === 'In Progress').length;

      const complaintsByUserCategory = {};
      const complaintsByAffectedRole = {};
      let resolutionHoursSum = 0;
      let resolutionHoursCount = 0;
      for (const c of complaints) {
        complaintsByUserCategory[c.user_type] = (complaintsByUserCategory[c.user_type] || 0) + 1;
        complaintsByAffectedRole[c.against_role] = (complaintsByAffectedRole[c.against_role] || 0) + 1;
        if (c.resolved_at && c.created_at) {
          const diffMs = new Date(c.resolved_at).getTime() - new Date(c.created_at).getTime();
          if (Number.isFinite(diffMs) && diffMs >= 0) {
            resolutionHoursSum += diffMs / (1000 * 60 * 60);
            resolutionHoursCount += 1;
          }
        }
      }
      const averageResolutionHours = resolutionHoursCount > 0
        ? Number((resolutionHoursSum / resolutionHoursCount).toFixed(1))
        : 0;

      const breakdown = {
        'Maintenance Person': 0,
        Farmer: 0,
        Customer: 0,
        'Bulk Buyer': 0,
        MSME: 0,
        Supervisor: 0,
        'Package Man': 0,
        'Delivery Partner': 0,
      };
      for (const u of users) {
        if (u.user_type === 'Delivery Partner' && u.sub_role && breakdown[u.sub_role] !== undefined) {
          breakdown[u.sub_role] += 1;
        } else if (breakdown[u.user_type] !== undefined) {
          breakdown[u.user_type] += 1;
        }
      }

      const dayLabels = ['01 Dec', '02 Dec', '03 Dec', '04 Dec', '05 Dec', '06 Dec', '07 Dec'];
      const weeklyChart = dayLabels.map((label, idx) => ({
        label,
        count: Math.max(1, Math.round(totalUsers / 7) + (idx === 5 ? 2 : idx % 2)),
      }));

      res.json({
        data: {
          weekLabel,
          currentTermsVersion: CURRENT_TERMS_VERSION,
          termsAccepted,
          metrics: {
            credentialsCreated: totalUsers,
            activeUsers,
            complaintsReceived: totalComplaints,
            resolvedComplaints,
            closedComplaints,
            escalatedComplaints,
            reopenedComplaints,
            pendingComplaints,
            inProgressComplaints,
            averageResolutionHours,
            pendingResetRequests: pendingResets.length,
            pendingCredentialRequests: pendingRequests.length,
            pendingCorrectionRequests: pendingCorrections.length,
          },
          breakdown,
          complaintsByUserCategory,
          complaintsByAffectedRole,
          weeklyChart,
          reports,
          activities,
        },
      });
    } catch (err) {
      console.error('AGX dashboard error:', err);
      res.status(500).json({ error: 'Failed to load dashboard metrics.' });
    }
  });

  // ==================== INCOMING CLIENT CREDENTIAL REQUESTS ====================
  router.get('/credential-requests', requireAgxAuth(['admin', 'maintenance']), async (_req, res) => {
    try {
      const rows = await all(`SELECT * FROM agx_credential_requests ORDER BY id DESC`);
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load credential requests.' });
    }
  });

  const createActivationToken = () => {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    return { rawToken, tokenHash, expiresAt };
  };

  const buildActivationUrl = (req, rawToken) => {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || 'localhost:5000';
    return `${proto}://${host}/agx?activate=${rawToken}`;
  };

  router.post('/credential-requests/:id/approve', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const accepted = await getLatestTermsAcceptance(req.agxUser.id);
      if (!accepted) {
        return res.status(403).json({
          error: `You must read and accept the Credential Creation Terms & Conditions (v${CURRENT_TERMS_VERSION}) before creating credentials.`,
          code: 'TERMS_ACCEPTANCE_REQUIRED',
        });
      }

      const id = Number(req.params.id);
      const reqRow = await get(`SELECT * FROM agx_credential_requests WHERE id = ?`, [id]);
      if (!reqRow) {
        return res.status(404).json({ error: 'Credential request not found.' });
      }
      if (reqRow.status === 'Created') {
        return res.status(409).json({ error: 'Credentials have already been created for this request.' });
      }

      const existingUser = await get(`SELECT id FROM agx_users WHERE LOWER(email) = ?`, [
        reqRow.email.toLowerCase(),
      ]);
      if (existingUser) {
        return res.status(409).json({ error: 'A user with this Email ID already exists.' });
      }
      if (reqRow.company_id) {
        const dupId = await get(`SELECT id FROM agx_users WHERE LOWER(company_id) = ?`, [
          reqRow.company_id.toLowerCase(),
        ]);
        if (dupId) {
          return res.status(409).json({ error: `A user with Company/Shop ID "${reqRow.company_id}" already exists.` });
        }
      }

      const tempPassword = generateTempPassword();
      const passwordHash = await hashAgxPassword(tempPassword);
      const { rawToken, tokenHash, expiresAt } = createActivationToken();
      const activationUrl = buildActivationUrl(req, rawToken);

      const inserted = await run(
        `INSERT INTO agx_users (user_type, sub_role, full_name, email, company_id, house_no, contact_number, address, location, password_hash, activation_token_hash, activation_expires_at, email_verified, must_change_password, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 'Active')`,
        [
          reqRow.user_type,
          reqRow.sub_role || '',
          reqRow.full_name,
          reqRow.email.toLowerCase(),
          reqRow.company_id || '',
          reqRow.house_no || '',
          reqRow.contact_number,
          reqRow.address || '',
          reqRow.location || '',
          passwordHash,
          tokenHash,
          expiresAt,
        ]
      );

      await run(
        `UPDATE agx_credential_requests SET status = 'Created', processed_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [id]
      );

      const roleLabel = reqRow.sub_role ? `${reqRow.user_type} — ${reqRow.sub_role}` : reqRow.user_type;
      const emailSent = await sendCredentialEmail({
        to: reqRow.email,
        fullName: reqRow.full_name,
        roleLabel,
        accountRef: reqRow.request_code,
        activationUrl,
      });

      await logActivity(
        'App Maintenance',
        'credential_created',
        `Approved request ${reqRow.request_code} and created ${roleLabel} account for ${reqRow.full_name} (${reqRow.email}) by ${req.agxUser.name}`
      );

      const created = await get(
        `SELECT id, user_type, sub_role, full_name, email, company_id, house_no, contact_number, address, location, status, email_verified, created_at
         FROM agx_users WHERE id = ?`,
        [inserted.lastID]
      );

      res.status(201).json({
        message: emailSent
          ? `Account created and secure activation link emailed to ${reqRow.email}.`
          : `Account created for ${reqRow.full_name} (${reqRow.email}). Share the secure activation link.`,
        data: { user: created, activationUrl, emailSent },
      });
    } catch (err) {
      console.error('Approve credential request error:', err);
      res.status(500).json({ error: 'Failed to approve credential request.' });
    }
  });

  router.patch('/credential-requests/:id/reject', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const reqRow = await get(`SELECT * FROM agx_credential_requests WHERE id = ?`, [id]);
      if (!reqRow) {
        return res.status(404).json({ error: 'Credential request not found.' });
      }
      await run(
        `UPDATE agx_credential_requests SET status = 'Rejected', processed_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [id]
      );
      await logActivity('App Maintenance', 'request_rejected', `Declined credential request ${reqRow.request_code} (${reqRow.email})`);
      res.json({ message: `Request ${reqRow.request_code} declined.` });
    } catch (err) {
      res.status(500).json({ error: 'Failed to decline credential request.' });
    }
  });

  // ==================== USER CREDENTIALS ====================
  router.get('/users', requireAgxAuth(['admin', 'maintenance']), async (_req, res) => {
    try {
      const rows = await all(
        `SELECT id, user_type, sub_role, full_name, email, company_id, house_no, contact_number, address, location, status, created_at, updated_at
         FROM agx_users
         ORDER BY id DESC`
      );
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load users.' });
    }
  });

  router.post('/users', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const accepted = await getLatestTermsAcceptance(req.agxUser.id);
      if (!accepted) {
        return res.status(403).json({
          error: `You must read and accept the Credential Creation Terms & Conditions (v${CURRENT_TERMS_VERSION}) before creating credentials.`,
          code: 'TERMS_ACCEPTANCE_REQUIRED',
        });
      }

      const userType = typeof req.body?.userType === 'string' ? req.body.userType.trim() : '';
      const subRole = typeof req.body?.subRole === 'string' ? req.body.subRole.trim() : '';
      const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const companyId = typeof req.body?.companyId === 'string' ? req.body.companyId.trim() : '';
      const houseNo = typeof req.body?.houseNo === 'string' ? req.body.houseNo.trim() : '';
      const contactNumber = typeof req.body?.contactNumber === 'string' ? req.body.contactNumber.trim() : '';
      const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
      const location = typeof req.body?.location === 'string' ? req.body.location.trim() : '';

      if (!userType || !fullName || !isValidEmail(email) || !contactNumber) {
        return res.status(400).json({
          error: 'User Type, Full Name, Email ID, and Contact Number are required.',
        });
      }

      const existing = await get(`SELECT id FROM agx_users WHERE LOWER(email) = ?`, [email]);
      if (existing) {
        return res.status(409).json({ error: 'A credential with this Email ID already exists.' });
      }
      if (companyId) {
        const dupId = await get(`SELECT id FROM agx_users WHERE LOWER(company_id) = ?`, [companyId.toLowerCase()]);
        if (dupId) {
          return res.status(409).json({ error: `A credential with Company/Shop ID "${companyId}" already exists.` });
        }
      }

      const tempPassword = generateTempPassword();
      const passwordHash = await hashAgxPassword(tempPassword);
      const { rawToken, tokenHash, expiresAt } = createActivationToken();
      const activationUrl = buildActivationUrl(req, rawToken);

      const inserted = await run(
        `INSERT INTO agx_users (user_type, sub_role, full_name, email, company_id, house_no, contact_number, address, location, password_hash, activation_token_hash, activation_expires_at, email_verified, must_change_password, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 'Active')`,
        [userType, subRole, fullName, email, companyId, houseNo, contactNumber, address, location, passwordHash, tokenHash, expiresAt]
      );

      const created = await get(
        `SELECT id, user_type, sub_role, full_name, email, company_id, house_no, contact_number, address, location, status, email_verified, created_at
         FROM agx_users WHERE id = ?`,
        [inserted.lastID]
      );

      const roleDisplay = subRole ? `${userType} (${subRole})` : userType;
      const emailSent = await sendCredentialEmail({
        to: email,
        fullName,
        roleLabel: roleDisplay,
        accountRef: companyId || `V2V-USR-${inserted.lastID}`,
        activationUrl,
      });

      await logActivity('App Maintenance', 'credential_created', `Created credential for ${fullName} (${roleDisplay}) — ${email} by ${req.agxUser.name}`);

      res.status(201).json({
        message: emailSent
          ? `Account created for ${fullName} and secure activation link sent to ${email}.`
          : `Account created for ${fullName} (${email}). Share the secure activation link.`,
        data: { user: created, activationUrl, emailSent },
      });
    } catch (err) {
      console.error('Create AGX user error:', err);
      res.status(500).json({ error: 'Failed to create user credential.' });
    }
  });

  router.patch('/users/:id', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }
      const existing = await get(`SELECT * FROM agx_users WHERE id = ?`, [id]);
      if (!existing) {
        return res.status(404).json({ error: 'User not found.' });
      }

      const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : existing.full_name;
      const contactNumber = typeof req.body?.contactNumber === 'string' ? req.body.contactNumber.trim() : existing.contact_number;
      const companyId = typeof req.body?.companyId === 'string' ? req.body.companyId.trim() : existing.company_id;
      const houseNo = typeof req.body?.houseNo === 'string' ? req.body.houseNo.trim() : existing.house_no;
      const location = typeof req.body?.location === 'string' ? req.body.location.trim() : existing.location;
      const status = typeof req.body?.status === 'string' && ['Active', 'Inactive'].includes(req.body.status)
        ? req.body.status
        : existing.status;

      await run(
        `UPDATE agx_users
         SET full_name = ?, contact_number = ?, company_id = ?, house_no = ?, location = ?, status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [fullName, contactNumber, companyId, houseNo, location, status, id]
      );

      const updated = await get(
        `SELECT id, user_type, sub_role, full_name, email, company_id, house_no, contact_number, address, location, status, created_at, updated_at
         FROM agx_users WHERE id = ?`,
        [id]
      );

      await logActivity('App Maintenance', 'user_updated', `Updated user ${fullName} (${updated.status})`);
      res.json({ message: 'User updated.', data: updated });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update user.' });
    }
  });

  // ==================== ADMIN HIGHER AUTHORITIES (ADMIN PORTAL) ====================
  router.get('/admin/authorities', requireAgxAuth(['admin']), async (_req, res) => {
    try {
      const rows = await all(
        `SELECT id, full_name, designation, email, status, created_by, created_at
         FROM agx_admin_authorities
         ORDER BY id DESC`
      );
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load higher authority logins.' });
    }
  });

  router.post('/admin/authorities', requireAgxAuth(['admin']), async (req, res) => {
    try {
      const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
      const designation = typeof req.body?.designation === 'string' && req.body.designation.trim()
        ? req.body.designation.trim()
        : 'Higher Authority';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const customPass = typeof req.body?.password === 'string' && req.body.password.trim()
        ? req.body.password.trim()
        : generateTempPassword();

      if (!fullName || !isValidEmail(email)) {
        return res.status(400).json({ error: 'Full Name and valid Email ID are required.' });
      }
      if (customPass.length < 8) {
        return res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      }

      const existing = await get(`SELECT id FROM agx_admin_authorities WHERE LOWER(email) = ?`, [email]);
      if (existing) {
        return res.status(409).json({ error: 'An authority login with this Email ID already exists.' });
      }

      const passwordHash = await hashAgxPassword(customPass);
      const inserted = await run(
        `INSERT INTO agx_admin_authorities (full_name, designation, email, password_hash, status, created_by)
         VALUES (?, ?, ?, ?, 'Active', ?)`,
        [fullName, designation, email, passwordHash, req.agxUser?.name || 'Super Admin']
      );

      const created = await get(
        `SELECT id, full_name, designation, email, status, created_by, created_at
         FROM agx_admin_authorities WHERE id = ?`,
        [inserted.lastID]
      );

      const emailSent = await sendCredentialEmail({
        to: email,
        fullName,
        roleLabel: `Admin (${designation})`,
        accountRef: `ADM-${inserted.lastID}`,
        activationUrl: `${req.headers['x-forwarded-proto'] || req.protocol || 'http'}://${req.get('host') || 'localhost:5000'}/agx`,
      });

      await logActivity('Admin', 'authority_created', `Created Higher Authority Admin login for ${fullName} (${email})`);

      res.status(201).json({
        message: emailSent
          ? `Admin login created for ${fullName} and sent to ${email}.`
          : `Admin login created for ${fullName} (${email}).`,
        data: { authority: created, password: customPass, emailSent },
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to create higher authority login.' });
    }
  });

  // ==================== PASSWORD RESET ====================
  router.get('/password-resets', requireAgxAuth(['maintenance']), async (_req, res) => {
    try {
      const rows = await all(`SELECT * FROM agx_password_resets ORDER BY id DESC`);
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load password reset requests.' });
    }
  });

  router.post('/users/reset-password', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const newPassword = typeof req.body?.newPassword === 'string' && req.body.newPassword.trim()
        ? req.body.newPassword.trim()
        : generateTempPassword();

      if (!email || !isValidEmail(email)) {
        return res.status(400).json({ error: 'Valid user Email ID is required.' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }

      const user = await get(`SELECT id, full_name, user_type, sub_role, company_id FROM agx_users WHERE LOWER(email) = ?`, [email]);
      if (!user) {
        return res.status(404).json({ error: 'No user credential found with that Email ID.' });
      }

      const passwordHash = await hashAgxPassword(newPassword);
      const { rawToken, tokenHash, expiresAt } = createActivationToken();
      const activationUrl = buildActivationUrl(req, rawToken);

      await run(
        `UPDATE agx_users
         SET password_hash = ?, activation_token_hash = ?, activation_expires_at = ?, must_change_password = 1, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [passwordHash, tokenHash, expiresAt, user.id]
      );
      await run(
        `UPDATE agx_password_resets SET status = 'Resolved', resolved_at = CURRENT_TIMESTAMP WHERE LOWER(email) = ? AND status = 'Pending'`,
        [email]
      );

      const roleLabel = user.sub_role ? `${user.user_type} (${user.sub_role})` : user.user_type;
      const emailSent = await sendCredentialEmail({
        to: email,
        fullName: user.full_name,
        roleLabel,
        accountRef: user.company_id || `V2V-USR-${user.id}`,
        activationUrl,
        isReset: true,
      });

      await logActivity('App Maintenance', 'password_reset', `Verified & issued secure password reset link for ${user.full_name} (${email})`);
      res.json({
        message: emailSent
          ? `Verified and sent secure password reset link to ${email}.`
          : `Secure password reset link generated for ${user.full_name} (${email}).`,
        data: { email, activationUrl, emailSent },
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to reset password.' });
    }
  });

  // ==================== COMPLAINT MANAGEMENT ====================
  router.get('/complaints', requireAgxAuth(['admin', 'maintenance']), async (_req, res) => {
    try {
      const rows = await all(`SELECT * FROM agx_complaints ORDER BY id DESC`);
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load complaints.' });
    }
  });

  router.get('/complaints/:id/audit', requireAgxAuth(['admin', 'maintenance']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid complaint ID.' });
      }
      const rows = await all(
        `SELECT * FROM agx_complaint_audit_logs WHERE complaint_id = ? ORDER BY id ASC`,
        [id]
      );
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load complaint audit history.' });
    }
  });

  router.post('/complaints', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const b = req.body || {};
      const str = (v, max = 1000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
      const raisedBy = str(b.raisedBy, 120);
      const reporterId = str(b.reporterId, 60);
      const reporterEmail = str(b.reporterEmail, 120).toLowerCase();
      const userType = str(b.userType, 60);
      const againstRole = str(b.againstRole, 60);
      const affectedPersonName = str(b.affectedPersonName, 120);
      const affectedPersonId = str(b.affectedPersonId, 60);
      const complaintCategory = str(b.complaintCategory, 120);
      const issueTitle = str(b.issueTitle, 160);
      const incidentDate = str(b.incidentDate, 30);
      const incidentTime = str(b.incidentTime, 30);
      const location = str(b.location, 180);
      const issueDescription = str(b.issueDescription, 2000);
      const whyNeeded = str(b.whyNeeded, 1000);
      const supportRequired = str(b.supportRequired, 300);
      const howV2vCanHelp = str(b.howV2vCanHelp, 1000);
      const expectedAction = str(b.expectedAction, 1000);
      const impactLevel = ['Low', 'Medium', 'High', 'Critical'].includes(str(b.impactLevel, 30))
        ? str(b.impactLevel, 30)
        : 'Medium';
      const urgencyLevel = ['Low', 'Medium', 'High', 'Critical'].includes(str(b.urgencyLevel, 30))
        ? str(b.urgencyLevel, 30)
        : 'Medium';
      const previousActions = str(b.previousActions, 1000);
      const expectedResolution = str(b.expectedResolution, 1000);
      const phone = str(b.phone, 40);

      if (!raisedBy || !userType || !againstRole || !issueDescription) {
        return res.status(400).json({ error: 'Raised By, User Type, Against, and Issue Description are required.' });
      }

      let evidenceFiles = [];
      try {
        evidenceFiles = saveEvidenceFiles(b.evidenceFiles);
      } catch (fileErr) {
        return res.status(400).json({ error: fileErr.message });
      }

      const latest = await get(`SELECT id FROM agx_complaints ORDER BY id DESC LIMIT 1`);
      const nextNum = 1026 + (latest ? latest.id : 0);
      const complaintCode = `CMP-${nextNum}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const inserted = await run(
        `INSERT INTO agx_complaints (
          complaint_code, raised_by, reporter_id, reporter_email, user_type, against_role,
          affected_person_name, affected_person_id, complaint_category, issue_title,
          incident_date, incident_time, location, issue_description,
          why_needed, support_required, how_v2v_can_help, expected_action,
          impact_level, urgency_level, previous_actions, expected_resolution,
          evidence_files_json, phone, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open')`,
        [
          complaintCode, raisedBy, reporterId, reporterEmail, userType, againstRole,
          affectedPersonName, affectedPersonId, complaintCategory || `${userType} Service Issue`,
          issueTitle || issueDescription.slice(0, 80), incidentDate, incidentTime, location,
          issueDescription, whyNeeded, supportRequired, howV2vCanHelp, expectedAction,
          impactLevel, urgencyLevel, previousActions, expectedResolution,
          JSON.stringify(evidenceFiles), phone,
        ]
      );

      await run(
        `INSERT INTO agx_complaint_audit_logs (complaint_id, complaint_code, old_status, new_status, changed_by_name, changed_by_role, remarks)
         VALUES (?, ?, 'Submitted', 'Open', ?, 'App Maintenance', ?)`,
        [inserted.lastID, complaintCode, req.agxUser?.name || 'App Maintenance', 'Complaint logged by App Maintenance']
      );

      const created = await get(`SELECT * FROM agx_complaints WHERE id = ?`, [inserted.lastID]);
      await logActivity('App Maintenance', 'complaint_registered', `Registered ${complaintCode} from ${raisedBy} (${userType}) against ${againstRole}`);
      res.status(201).json({ message: `Complaint ${complaintCode} registered.`, data: created });
    } catch (err) {
      res.status(500).json({ error: 'Failed to register complaint.' });
    }
  });

  router.patch('/complaints/:id', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid complaint ID.' });
      }
      const existing = await get(`SELECT * FROM agx_complaints WHERE id = ?`, [id]);
      if (!existing) {
        return res.status(404).json({ error: 'Complaint not found.' });
      }

      const status = typeof req.body?.status === 'string' && ALLOWED_COMPLAINT_STATUSES.includes(req.body.status)
        ? req.body.status
        : existing.status;
      const resolutionNote = typeof req.body?.resolutionNote === 'string'
        ? req.body.resolutionNote.trim()
        : existing.resolution_note;
      const investigationNotes = typeof req.body?.investigationNotes === 'string'
        ? req.body.investigationNotes.trim()
        : (existing.investigation_notes || '');
      const assignedTo = typeof req.body?.assignedTo === 'string'
        ? req.body.assignedTo.trim()
        : (existing.assigned_to || '');
      const escalatedReason = typeof req.body?.escalatedReason === 'string'
        ? req.body.escalatedReason.trim()
        : (existing.escalated_reason || '');
      const urgencyLevel = typeof req.body?.urgencyLevel === 'string' && ['Low', 'Medium', 'High', 'Critical'].includes(req.body.urgencyLevel)
        ? req.body.urgencyLevel
        : (existing.urgency_level || 'Medium');

      if (['Resolved', 'Closed'].includes(status) && !resolutionNote) {
        return res.status(400).json({
          error: 'App Maintenance must record corrective action / resolution remarks before marking a complaint Resolved or Closed.',
        });
      }

      const resolvedAt = status === 'Resolved' && !existing.resolved_at
        ? new Date().toISOString()
        : existing.resolved_at;
      const closedAt = status === 'Closed' && !existing.closed_at
        ? new Date().toISOString()
        : existing.closed_at;
      const reopenedCount = status === 'Reopened' && existing.status !== 'Reopened'
        ? (existing.reopened_count || 0) + 1
        : (existing.reopened_count || 0);

      await run(
        `UPDATE agx_complaints
         SET status = ?, resolution_note = ?, investigation_notes = ?, assigned_to = ?,
             escalated_reason = ?, urgency_level = ?, resolved_at = ?, closed_at = ?,
             reopened_count = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          status, resolutionNote, investigationNotes, assignedTo,
          escalatedReason, urgencyLevel, resolvedAt, closedAt, reopenedCount, id,
        ]
      );

      if (status !== existing.status || resolutionNote !== existing.resolution_note || investigationNotes !== (existing.investigation_notes || '')) {
        await run(
          `INSERT INTO agx_complaint_audit_logs (complaint_id, complaint_code, old_status, new_status, changed_by_name, changed_by_role, remarks)
           VALUES (?, ?, ?, ?, ?, 'App Maintenance', ?)`,
          [
            id,
            existing.complaint_code,
            existing.status,
            status,
            req.agxUser?.name || 'App Maintenance',
            resolutionNote || investigationNotes || escalatedReason || `Status updated to ${status}`,
          ]
        );
      }

      const updated = await get(`SELECT * FROM agx_complaints WHERE id = ?`, [id]);
      await logActivity('App Maintenance', 'complaint_updated', `Updated ${existing.complaint_code} status from ${existing.status} to ${status}`);
      res.json({ message: `Complaint ${existing.complaint_code} updated to ${status}.`, data: updated });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update complaint.' });
    }
  });

  // ==================== WEEKLY REPORTS ====================
  router.get('/weekly-reports', requireAgxAuth(['admin', 'maintenance']), async (_req, res) => {
    try {
      const rows = await all(`SELECT * FROM agx_weekly_reports ORDER BY id DESC`);
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load weekly reports.' });
    }
  });

  router.post('/weekly-reports', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const weekLabel = typeof req.body?.weekLabel === 'string' && req.body.weekLabel.trim()
        ? req.body.weekLabel.trim()
        : '01 Dec - 07 Dec 2026';

      const users = await all(`SELECT user_type, sub_role FROM agx_users`);
      const complaints = await all(`SELECT user_type, against_role, status, reopened_count, created_at, resolved_at FROM agx_complaints`);
      const activities = await all(`SELECT id FROM agx_activity_logs WHERE actor_role = 'App Maintenance'`);

      const breakdown = {
        'Maintenance Person': 0,
        Farmer: 0,
        Customer: 0,
        'Bulk Buyer': 0,
        MSME: 0,
        Supervisor: 0,
        'Package Man': 0,
        'Delivery Partner': 0,
      };
      for (const u of users) {
        if (u.user_type === 'Delivery Partner' && u.sub_role && breakdown[u.sub_role] !== undefined) {
          breakdown[u.sub_role] += 1;
        } else if (breakdown[u.user_type] !== undefined) {
          breakdown[u.user_type] += 1;
        }
      }

      const complaintsByUserCategory = {};
      const complaintsByAffectedRole = {};
      let resolutionHoursSum = 0;
      let resolutionHoursCount = 0;
      for (const c of complaints) {
        complaintsByUserCategory[c.user_type] = (complaintsByUserCategory[c.user_type] || 0) + 1;
        complaintsByAffectedRole[c.against_role] = (complaintsByAffectedRole[c.against_role] || 0) + 1;
        if (c.resolved_at && c.created_at) {
          const diffMs = new Date(c.resolved_at).getTime() - new Date(c.created_at).getTime();
          if (Number.isFinite(diffMs) && diffMs >= 0) {
            resolutionHoursSum += diffMs / (1000 * 60 * 60);
            resolutionHoursCount += 1;
          }
        }
      }

      const resolvedCount = complaints.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
      const pendingCount = complaints.filter((c) => !['Resolved', 'Closed'].includes(c.status)).length;
      const escalatedCount = complaints.filter((c) => c.status === 'Escalated').length;
      const reopenedCount = complaints.filter((c) => c.status === 'Reopened' || (c.reopened_count || 0) > 0).length;
      const avgResolutionHours = resolutionHoursCount > 0 ? Number((resolutionHoursSum / resolutionHoursCount).toFixed(1)) : 0;

      const extendedBreakdown = {
        usersByCategory: breakdown,
        complaintsByUserCategory,
        complaintsByAffectedRole,
        escalatedComplaints: escalatedCount,
        reopenedComplaints: reopenedCount,
        averageResolutionHours: avgResolutionHours,
        maintenanceActivityCount: activities.length,
        ...breakdown,
      };

      const inserted = await run(
        `INSERT INTO agx_weekly_reports (week_label, credentials_created, total_complaints, resolved_complaints, pending_complaints, breakdown_json, submitted_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          weekLabel,
          users.length,
          complaints.length,
          resolvedCount,
          pendingCount,
          JSON.stringify(extendedBreakdown),
          req.agxUser?.name || 'App Maintenance (Operator)',
        ]
      );

      const created = await get(`SELECT * FROM agx_weekly_reports WHERE id = ?`, [inserted.lastID]);
      await logActivity('App Maintenance', 'weekly_report', `Submitted weekly report for ${weekLabel} to Admin`);
      res.status(201).json({ message: `Weekly report for ${weekLabel} generated and sent to Admin.`, data: created });
    } catch (err) {
      res.status(500).json({ error: 'Failed to generate weekly report.' });
    }
  });

  // ==================== ADMIN SUPERVISORY CORRECTION REQUESTS ====================
  router.get('/admin/corrections', requireAgxAuth(['admin', 'maintenance']), async (_req, res) => {
    try {
      const rows = await all(`SELECT * FROM agx_correction_requests ORDER BY id DESC`);
      res.json({ data: rows });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load correction requests.' });
    }
  });

  router.post('/admin/corrections', requireAgxAuth(['admin']), async (req, res) => {
    try {
      const targetType = typeof req.body?.targetType === 'string' ? req.body.targetType.trim() : 'general';
      const targetRef = typeof req.body?.targetRef === 'string' ? req.body.targetRef.trim().slice(0, 80) : '';
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 160) : '';
      const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1000) : '';

      if (!title || !message) {
        return res.status(400).json({ error: 'Title and correction instructions are required.' });
      }

      const inserted = await run(
        `INSERT INTO agx_correction_requests (target_type, target_ref, title, message, requested_by, status)
         VALUES (?, ?, ?, ?, ?, 'Pending')`,
        [targetType, targetRef, title, message, req.agxUser?.name || 'Admin']
      );

      const created = await get(`SELECT * FROM agx_correction_requests WHERE id = ?`, [inserted.lastID]);
      await logActivity('Admin', 'correction_requested', `Requested correction (${targetType}${targetRef ? ` ${targetRef}` : ''}): ${title}`);
      res.status(201).json({ message: 'Correction request sent to App Maintenance.', data: created });
    } catch (err) {
      res.status(500).json({ error: 'Failed to submit correction request.' });
    }
  });

  router.patch('/admin/corrections/:id', requireAgxAuth(['maintenance']), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await get(`SELECT * FROM agx_correction_requests WHERE id = ?`, [id]);
      if (!existing) {
        return res.status(404).json({ error: 'Correction request not found.' });
      }
      const status = ['Pending', 'Acknowledged', 'Resolved'].includes(req.body?.status)
        ? req.body.status
        : 'Resolved';
      const maintenanceResponse = typeof req.body?.maintenanceResponse === 'string'
        ? req.body.maintenanceResponse.trim().slice(0, 1000)
        : existing.maintenance_response;

      await run(
        `UPDATE agx_correction_requests
         SET status = ?, maintenance_response = ?, resolved_at = CASE WHEN ? = 'Resolved' THEN CURRENT_TIMESTAMP ELSE resolved_at END
         WHERE id = ?`,
        [status, maintenanceResponse, status, id]
      );

      const updated = await get(`SELECT * FROM agx_correction_requests WHERE id = ?`, [id]);
      await logActivity('App Maintenance', 'correction_updated', `Updated Admin correction #${id} to ${status}`);
      res.json({ message: `Correction request #${id} marked ${status}.`, data: updated });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update correction request.' });
    }
  });

  app.use('/api/agx', router);
};

module.exports = { registerAgxRoutes };
