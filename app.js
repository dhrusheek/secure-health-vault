/**
 * Secure Health-Vault - Main Application
 * NIST SP 800-63-2 Compliant Authentication System
 */

const express = require('express');
const session = require('express-session');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const path = require('path');

const securityModule = require('./security_module');
const accessControl = require('./access_control');
const database = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Session configuration
app.use(session({
  secret: securityModule.generateSecureToken(64),
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // Set to true in production with HTTPS
    httpOnly: true,
    maxAge: 1800000, // 30 minutes
    sameSite: 'strict'
  }
}));

// Audit logging middleware
app.use((req, res, next) => {
  if (req.session && req.session.user) {
    const originalJson = res.json;
    res.json = function(data) {
      // Log after response
      if (req.route) {
        database.createAuditLog(
          req.session.user.id,
          req.method,
          req.path,
          null,
          req.ip,
          req.get('user-agent'),
          res.statusCode < 400,
          null
        ).catch(err => console.error('Audit log error:', err));
      }
      return originalJson.call(this, data);
    };
  }
  next();
});

// Authentication middleware
function requireAuth(req, res, next) {
  if (req.session && req.session.user) {
    next();
  } else {
    res.redirect('/login');
  }
}

// ============================================================================
// ROUTES - Authentication (NIST SP 800-63-2 Implementation)
// ============================================================================

/**
 * Home page - redirects based on authentication status
 */
app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    res.redirect('/dashboard');
  } else {
    res.redirect('/login');
  }
});

/**
 * Login page (Stage 1: Enrollment - User provides credentials)
 */
app.get('/login', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  res.render('login', { error: null });
});

/**
 * Login POST - Stage 2: Credentialing (Verify credentials)
 */
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.render('login', { error: 'Username and password required' });
    }

    // Retrieve user from database
    const user = await database.getUserByUsername(username);

    if (!user) {
      // Log failed attempt
      await database.createAuditLog(0, 'LOGIN_FAILED', 'authentication', null, req.ip, req.get('user-agent'), false, 'User not found');
      return res.render('login', { error: 'Invalid credentials' });
    }

    // Verify password using bcrypt
    const passwordValid = await securityModule.verifyPassword(password, user.password_hash);

    if (!passwordValid) {
      await database.createAuditLog(user.id, 'LOGIN_FAILED', 'authentication', null, req.ip, req.get('user-agent'), false, 'Invalid password');
      return res.render('login', { error: 'Invalid credentials' });
    }

    // Stage 3: Authentication - MFA check
    if (user.mfa_enabled) {
      // Store user ID in session for MFA verification
      req.session.mfaPendingUserId = user.id;
      return res.redirect('/mfa-verify');
    }

    // No MFA - complete login
    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role,
      fullName: user.full_name
    };

    await database.updateLastLogin(user.id);
    await database.createAuditLog(user.id, 'LOGIN_SUCCESS', 'authentication', null, req.ip, req.get('user-agent'), true, null);

    res.redirect('/dashboard');
  } catch (error) {
    console.error('Login error:', error);
    res.render('login', { error: 'An error occurred during login' });
  }
});

/**
 * MFA Setup page
 */
app.get('/mfa-setup', requireAuth, async (req, res) => {
  try {
    const user = await database.getUserById(req.session.user.id);

    if (user.mfa_enabled) {
      return res.redirect('/dashboard');
    }

    // Generate MFA secret
    const secret = speakeasy.generateSecret({
      name: `HealthVault (${user.username})`,
      issuer: 'Secure Health-Vault'
    });

    // Store secret temporarily in session
    req.session.mfaTempSecret = secret.base32;

    // Generate QR code
    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);

    res.render('mfa-setup', { qrCode: qrCodeUrl, secret: secret.base32 });
  } catch (error) {
    console.error('MFA setup error:', error);
    res.redirect('/dashboard');
  }
});

/**
 * MFA Setup Verification
 */
app.post('/mfa-setup', requireAuth, async (req, res) => {
  try {
    const { token } = req.body;
    const secret = req.session.mfaTempSecret;

    if (!secret) {
      return res.redirect('/mfa-setup');
    }

    // Verify TOTP token
    const verified = speakeasy.totp.verify({
      secret: secret,
      encoding: 'base32',
      token: token,
      window: 2
    });

    if (verified) {
      // Enable MFA for user
      await database.enableMFA(req.session.user.id, secret);
      delete req.session.mfaTempSecret;

      await database.createAuditLog(req.session.user.id, 'MFA_ENABLED', 'authentication', null, req.ip, req.get('user-agent'), true, null);

      res.redirect('/dashboard?mfa=enabled');
    } else {
      const qrCodeUrl = await qrcode.toDataURL(`otpauth://totp/HealthVault (${req.session.user.username})?secret=${secret}&issuer=Secure%20Health-Vault`);
      res.render('mfa-setup', { qrCode: qrCodeUrl, secret: secret, error: 'Invalid token. Please try again.' });
    }
  } catch (error) {
    console.error('MFA verification error:', error);
    res.redirect('/mfa-setup');
  }
});

/**
 * MFA Verification page
 */
app.get('/mfa-verify', (req, res) => {
  if (!req.session.mfaPendingUserId) {
    return res.redirect('/login');
  }
  res.render('mfa-verify', { error: null });
});

/**
 * MFA Verification POST
 */
app.post('/mfa-verify', async (req, res) => {
  try {
    const { token } = req.body;
    const userId = req.session.mfaPendingUserId;

    if (!userId) {
      return res.redirect('/login');
    }

    const user = await database.getUserById(userId);

    if (!user || !user.mfa_enabled) {
      return res.redirect('/login');
    }

    // Verify TOTP token
    const verified = speakeasy.totp.verify({
      secret: user.mfa_secret,
      encoding: 'base32',
      token: token,
      window: 2
    });

    if (verified) {
      // Complete login - Stage 4: Assertion
      req.session.user = {
        id: user.id,
        username: user.username,
        role: user.role,
        fullName: user.full_name
      };

      delete req.session.mfaPendingUserId;

      await database.updateLastLogin(user.id);
      await database.createAuditLog(user.id, 'LOGIN_SUCCESS_MFA', 'authentication', null, req.ip, req.get('user-agent'), true, null);

      res.redirect('/dashboard');
    } else {
      await database.createAuditLog(userId, 'MFA_FAILED', 'authentication', null, req.ip, req.get('user-agent'), false, 'Invalid MFA token');
      res.render('mfa-verify', { error: 'Invalid token. Please try again.' });
    }
  } catch (error) {
    console.error('MFA verification error:', error);
    res.render('mfa-verify', { error: 'An error occurred during verification' });
  }
});

/**
 * Logout
 */
app.get('/logout', (req, res) => {
  if (req.session.user) {
    database.createAuditLog(req.session.user.id, 'LOGOUT', 'authentication', null, req.ip, req.get('user-agent'), true, null)
      .catch(err => console.error('Audit log error:', err));
  }
  req.session.destroy();
  res.redirect('/login');
});

// ============================================================================
// ROUTES - Dashboard & Main Application
// ============================================================================

/**
 * Dashboard - Role-based landing page
 */
app.get('/dashboard', requireAuth, async (req, res) => {
  try {
    const user = req.session.user;
    const dbUser = await database.getUserById(user.id);

    res.render('dashboard', {
      user: user,
      mfaEnabled: dbUser.mfa_enabled,
      message: req.query.mfa === 'enabled' ? 'MFA successfully enabled!' : null
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.redirect('/login');
  }
});

/**
 * Medical Records - View records
 */
app.get('/records', requireAuth, accessControl.requirePermission(accessControl.RESOURCES.MEDICAL_RECORDS, accessControl.ACTIONS.READ), async (req, res) => {
  try {
    const user = req.session.user;
    let records;

    if (user.role === accessControl.ROLES.PATIENT) {
      // Patients can only see their own records
      records = await database.getMedicalRecordsByPatient(user.id);
    } else {
      // Doctors and admins can see all records
      records = await database.getAllMedicalRecords();
    }

    res.render('records', { user, records });
  } catch (error) {
    console.error('Records error:', error);
    res.status(500).send('Error loading records');
  }
});

/**
 * Create Medical Record - Form
 */
app.get('/records/create', requireAuth, accessControl.requirePermission(accessControl.RESOURCES.MEDICAL_RECORDS, accessControl.ACTIONS.CREATE), async (req, res) => {
  try {
    const patients = await database.getAllPatients();
    res.render('create-record', { user: req.session.user, patients });
  } catch (error) {
    console.error('Create record error:', error);
    res.status(500).send('Error loading form');
  }
});

/**
 * Create Medical Record - POST
 */
app.post('/records/create', requireAuth, accessControl.requirePermission(accessControl.RESOURCES.MEDICAL_RECORDS, accessControl.ACTIONS.CREATE), async (req, res) => {
  try {
    const { patient_id, diagnosis, treatment, notes } = req.body;
    const doctorId = req.session.user.id;

    if (!patient_id || !diagnosis || !treatment) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const recordId = await database.createMedicalRecord(
      parseInt(patient_id),
      doctorId,
      diagnosis,
      treatment,
      notes || ''
    );

    await database.createAuditLog(
      doctorId,
      'CREATE_RECORD',
      'medical_records',
      recordId,
      req.ip,
      req.get('user-agent'),
      true,
      `Created record for patient ${patient_id}`
    );

    res.redirect('/records?created=true');
  } catch (error) {
    console.error('Create record error:', error);
    res.status(500).json({ error: 'Error creating record' });
  }
});

/**
 * Audit Logs - View logs (Admin only)
 */
app.get('/audit-logs', requireAuth, accessControl.requirePermission(accessControl.RESOURCES.AUDIT_LOGS, accessControl.ACTIONS.READ), async (req, res) => {
  try {
    const logs = await database.getAuditLogs(200);
    res.render('audit-logs', { user: req.session.user, logs });
  } catch (error) {
    console.error('Audit logs error:', error);
    res.status(500).send('Error loading audit logs');
  }
});

/**
 * User Management - View users (Admin only)
 */
app.get('/users', requireAuth, accessControl.requirePermission(accessControl.RESOURCES.USER_ACCOUNTS, accessControl.ACTIONS.READ), async (req, res) => {
  try {
    const users = await database.getAllUsers();
    res.render('users', { user: req.session.user, users });
  } catch (error) {
    console.error('Users error:', error);
    res.status(500).send('Error loading users');
  }
});

/**
 * Security Demo - Show cryptographic operations
 */
app.get('/security-demo', requireAuth, (req, res) => {
  try {
    // Demonstrate encryption
    const sampleData = "Confidential Medical Record";
    const encrypted = securityModule.encryptData(sampleData);
    const decrypted = securityModule.decryptData(encrypted);

    // Demonstrate digital signature
    const signature = securityModule.signData(sampleData);
    const signatureValid = securityModule.verifySignature(sampleData, signature);

    // Demonstrate key exchange
    const keyExchange = securityModule.performKeyExchange(securityModule.getPublicKey());

    res.render('security-demo', {
      user: req.session.user,
      demo: {
        original: sampleData,
        encrypted: encrypted,
        decrypted: decrypted,
        signature: signature,
        signatureValid: signatureValid,
        keyExchange: keyExchange,
        publicKey: securityModule.getPublicKey()
      }
    });
  } catch (error) {
    console.error('Security demo error:', error);
    res.status(500).send('Error loading security demo');
  }
});

// ============================================================================
// Error Handlers
// ============================================================================

app.use((req, res) => {
  res.status(404).render('404', { user: req.session ? req.session.user : null });
});

app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).send('Internal Server Error');
});

// ============================================================================
// Server Initialization
// ============================================================================

async function startServer() {
  try {
    await database.initialize();
    console.log('Database initialized successfully');

    app.listen(PORT, () => {
      console.log(`
╔════════════════════════════════════════════════════════════╗
║         SECURE HEALTH-VAULT - SYSTEM ONLINE                ║
║         NIST SP 800-63-2 Compliant Authentication          ║
╚════════════════════════════════════════════════════════════╝

Server running on: http://localhost:${PORT}
Environment: Development
Security: AES-256-GCM Encryption Active
Authentication: Multi-Factor (TOTP) Ready

Default Accounts:
  Admin:   admin/Admin@123
  Doctor:  doctor/Doctor@123
  Patient: patient/Patient@123

Press Ctrl+C to stop the server
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

module.exports = app;