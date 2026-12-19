const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : __dirname;
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const dbPath = path.resolve(dataDir, 'agx_portal.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening V2V-AGX SQLite database:', err.message);
    return;
  }
  console.log('Connected to V2V-AGX SQLite database.');
});

const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });

const get = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row || null);
    });
  });

const all = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });

const hashAgxPassword = (password) =>
  new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });

const verifyAgxPassword = (password, storedHash) =>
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

let initPromise = null;

const initAgxDb = () => {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await run(`PRAGMA foreign_keys = ON`);

    await run(`
      CREATE TABLE IF NOT EXISTS agx_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_type TEXT NOT NULL,
        sub_role TEXT DEFAULT '',
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        company_id TEXT NOT NULL DEFAULT '',
        house_no TEXT DEFAULT '',
        contact_number TEXT NOT NULL,
        address TEXT DEFAULT '',
        location TEXT DEFAULT '',
        password_hash TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Active',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Safe additive migrations on existing agx_users
    const userCols = await all(`PRAGMA table_info(agx_users)`);
    const userColNames = new Set(userCols.map((c) => c.name));
    if (!userColNames.has('house_no')) {
      await run(`ALTER TABLE agx_users ADD COLUMN house_no TEXT DEFAULT ''`);
    }
    if (!userColNames.has('activation_token_hash')) {
      await run(`ALTER TABLE agx_users ADD COLUMN activation_token_hash TEXT DEFAULT ''`);
    }
    if (!userColNames.has('activation_expires_at')) {
      await run(`ALTER TABLE agx_users ADD COLUMN activation_expires_at DATETIME`);
    }
    if (!userColNames.has('email_verified')) {
      await run(`ALTER TABLE agx_users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1`);
    }
    if (!userColNames.has('must_change_password')) {
      await run(`ALTER TABLE agx_users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0`);
    }

    await run(`
      CREATE TABLE IF NOT EXISTS agx_terms_acceptances (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        account_identity TEXT NOT NULL,
        employee_name TEXT NOT NULL,
        document_version TEXT NOT NULL,
        accepted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        ip_address TEXT DEFAULT '',
        user_agent TEXT DEFAULT ''
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS agx_credential_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        request_code TEXT NOT NULL UNIQUE,
        user_type TEXT NOT NULL,
        sub_role TEXT DEFAULT '',
        full_name TEXT NOT NULL,
        email TEXT NOT NULL,
        company_id TEXT DEFAULT '',
        house_no TEXT DEFAULT '',
        contact_number TEXT NOT NULL,
        address TEXT DEFAULT '',
        location TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        processed_at DATETIME
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS agx_admin_authorities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        designation TEXT NOT NULL DEFAULT 'Higher Authority',
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Active',
        created_by TEXT DEFAULT 'Super Admin',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS agx_complaints (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        complaint_code TEXT NOT NULL UNIQUE,
        raised_by TEXT NOT NULL,
        user_type TEXT NOT NULL,
        against_role TEXT NOT NULL,
        issue_description TEXT NOT NULL,
        phone TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Open',
        resolution_note TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Safe additive migrations for detailed Service Issue Reporting fields on agx_complaints
    const complaintCols = await all(`PRAGMA table_info(agx_complaints)`);
    const complaintColNames = new Set(complaintCols.map((c) => c.name));
    const complaintMigrations = [
      ['reporter_id', `TEXT DEFAULT ''`],
      ['reporter_email', `TEXT DEFAULT ''`],
      ['location', `TEXT DEFAULT ''`],
      ['affected_person_name', `TEXT DEFAULT ''`],
      ['affected_person_id', `TEXT DEFAULT ''`],
      ['complaint_category', `TEXT DEFAULT ''`],
      ['issue_title', `TEXT DEFAULT ''`],
      ['incident_date', `TEXT DEFAULT ''`],
      ['incident_time', `TEXT DEFAULT ''`],
      ['why_needed', `TEXT DEFAULT ''`],
      ['support_required', `TEXT DEFAULT ''`],
      ['how_v2v_can_help', `TEXT DEFAULT ''`],
      ['expected_action', `TEXT DEFAULT ''`],
      ['impact_level', `TEXT DEFAULT 'Medium'`],
      ['urgency_level', `TEXT DEFAULT 'Medium'`],
      ['previous_actions', `TEXT DEFAULT ''`],
      ['expected_resolution', `TEXT DEFAULT ''`],
      ['evidence_files_json', `TEXT DEFAULT '[]'`],
      ['assigned_to', `TEXT DEFAULT ''`],
      ['investigation_notes', `TEXT DEFAULT ''`],
      ['escalated_reason', `TEXT DEFAULT ''`],
      ['resolved_at', `DATETIME`],
      ['closed_at', `DATETIME`],
      ['reopened_count', `INTEGER NOT NULL DEFAULT 0`],
    ];
    for (const [colName, colDef] of complaintMigrations) {
      if (!complaintColNames.has(colName)) {
        await run(`ALTER TABLE agx_complaints ADD COLUMN ${colName} ${colDef}`);
      }
    }

    await run(`
      CREATE TABLE IF NOT EXISTS agx_complaint_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        complaint_id INTEGER NOT NULL,
        complaint_code TEXT NOT NULL,
        old_status TEXT DEFAULT '',
        new_status TEXT NOT NULL,
        changed_by_name TEXT NOT NULL,
        changed_by_role TEXT NOT NULL,
        remarks TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS agx_correction_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        target_type TEXT NOT NULL DEFAULT 'general',
        target_ref TEXT DEFAULT '',
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        requested_by TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending',
        maintenance_response TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        resolved_at DATETIME
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS agx_password_resets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        user_name TEXT DEFAULT '',
        contact_number TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Pending',
        requested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        resolved_at DATETIME
      )
    `);

    const resetCols = await all(`PRAGMA table_info(agx_password_resets)`);
    const resetColNames = new Set(resetCols.map((c) => c.name));
    if (!resetColNames.has('contact_number')) {
      await run(`ALTER TABLE agx_password_resets ADD COLUMN contact_number TEXT DEFAULT ''`);
    }

    await run(`
      CREATE TABLE IF NOT EXISTS agx_weekly_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        week_label TEXT NOT NULL,
        credentials_created INTEGER NOT NULL DEFAULT 0,
        total_complaints INTEGER NOT NULL DEFAULT 0,
        resolved_complaints INTEGER NOT NULL DEFAULT 0,
        pending_complaints INTEGER NOT NULL DEFAULT 0,
        breakdown_json TEXT NOT NULL DEFAULT '{}',
        submitted_by TEXT DEFAULT 'App Maintenance (Operator)',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS agx_activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_role TEXT NOT NULL,
        action_type TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Seed initial users if table is empty
    const userCount = await get(`SELECT COUNT(*) AS count FROM agx_users`);
    if (!userCount || userCount.count === 0) {
      const defaultOperatorPass = process.env.AGX_OPERATOR_PASSWORD || 'V2V@Maintenance2026';
      const opHash = await hashAgxPassword(defaultOperatorPass);
      const userHash = await hashAgxPassword('V2V@User2026');

      const seedUsers = [
        ['Maintenance Person', 'App Maintenance Operator', 'R. Karthik', 'operator@v2vtech.com', 'V2V-OP-001', '', '+91 98765 43210', '12, East Street, Dindigul', 'Dindigul, Tamil Nadu', opHash, 'Active'],
        ['Farmer', '', 'M. Selvam', 'selvam@gmail.com', 'SESS-2026-01', '', '+91 98765 43210', '14, Main Road, Oddanchatram', 'Dindigul, Tamil Nadu', userHash, 'Active'],
        ['Customer', '', 'K. Priya', 'priya@gmail.com', 'CUST-102', '42-B', '+91 90033 44771', '22, Anna Nagar, Madurai', 'Madurai, Tamil Nadu', userHash, 'Active'],
        ['Bulk Buyer', '', 'S. Traders', 'straders@gmail.com', 'SHOP-205', '', '+91 94422 33445', '88, Market Street, Trichy', 'Trichy, Tamil Nadu', userHash, 'Active'],
        ['MSME', '', 'GreenFoods Pvt Ltd', 'contact@greenfood.com', 'MSME-010', '', '+91 93605 11223', 'Plot 4, SIDCO Industrial Estate', 'Coimbatore, Tamil Nadu', userHash, 'Active'],
        ['Delivery Partner', 'Supervisor', 'T. Praveen', 'praveen@v2vtech.com', 'V2V-DP-001', '', '+91 97866 55440', '45, Bypass Road, Dindigul', 'Dindigul, Tamil Nadu', userHash, 'Active'],
        ['Delivery Partner', 'Package Man', 'A. Vignesh', 'vignesh@v2vtech.com', 'V2V-DP-002', '', '+91 98421 11220', '19, Gandhi Nagar, Dindigul', 'Dindigul, Tamil Nadu', userHash, 'Active'],
        ['Delivery Partner', 'Delivery Partner', 'K. Ramesh', 'ramesh@v2vtech.com', 'V2V-DP-003', '', '+91 97501 22334', '7, Palani Road, Dindigul', 'Dindigul, Tamil Nadu', userHash, 'Active'],
      ];

      for (const u of seedUsers) {
        await run(
          `INSERT OR IGNORE INTO agx_users (user_type, sub_role, full_name, email, company_id, house_no, contact_number, address, location, password_hash, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          u
        );
      }

      const seedComplaints = [
        ['CMP-1026', 'M. Selvam', 'Farmer', 'Maintenance Person', 'Pump not working during morning irrigation cycle', '+91 98765 43210', 'In Progress', 'Technician assigned for solar pump inverter check'],
        ['CMP-1027', 'K. Priya', 'Customer', 'Delivery Partner', 'Delayed delivery of fresh guava crate', '+91 90033 44771', 'Open', ''],
        ['CMP-1028', 'S. Traders', 'Bulk Buyer', 'Package Man', 'Incorrect package size in batch #402', '+91 94422 33445', 'Resolved', 'Replacement batch dispatched and verified'],
        ['CMP-1029', 'GreenFoods Pvt Ltd', 'MSME', 'Delivery Partner', 'Partial quantity received at processing unit', '+91 93605 11223', 'Open', ''],
      ];

      for (const c of seedComplaints) {
        await run(
          `INSERT OR IGNORE INTO agx_complaints (complaint_code, raised_by, user_type, against_role, issue_description, phone, status, resolution_note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          c
        );
      }

      await run(
        `INSERT INTO agx_password_resets (email, user_name, contact_number, status) VALUES (?, ?, ?, 'Pending')`,
        ['priya@gmail.com', 'K. Priya', '+91 90033 44771']
      );

      await run(
        `INSERT INTO agx_weekly_reports (week_label, credentials_created, total_complaints, resolved_complaints, pending_complaints, breakdown_json, submitted_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          '01 Dec - 07 Dec 2026',
          8,
          4,
          1,
          3,
          JSON.stringify({
            'Maintenance Person': 1,
            Farmer: 1,
            Customer: 1,
            'Bulk Buyer': 1,
            MSME: 1,
            Supervisor: 1,
            'Package Man': 1,
            'Delivery Partner': 1,
          }),
          'App Maintenance (Operator)',
        ]
      );

      const seedActivities = [
        ['App Maintenance', 'credential_created', 'Created 8 initial user credentials across Farmer, Customer, Bulk Buyer, MSME, and Delivery Partner roles'],
        ['App Maintenance', 'complaint_updated', 'Resolved CMP-1028 for S. Traders (Bulk Buyer)'],
        ['App Maintenance', 'complaint_updated', 'Moved CMP-1026 (M. Selvam) to In Progress'],
        ['App Maintenance', 'weekly_report', 'Submitted weekly report for 01 Dec - 07 Dec 2026'],
      ];
      for (const a of seedActivities) {
        await run(
          `INSERT INTO agx_activity_logs (actor_role, action_type, description) VALUES (?, ?, ?)`,
          a
        );
      }
    }
  })().catch((err) => {
    console.error('V2V-AGX DB init failed:', err);
    initPromise = null;
    throw err;
  });

  return initPromise;
};

module.exports = {
  db,
  run,
  get,
  all,
  initAgxDb,
  hashAgxPassword,
  verifyAgxPassword,
};
