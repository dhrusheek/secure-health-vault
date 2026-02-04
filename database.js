/**
 * Database Module
 * Handles all SQLite database operations with encryption
 */

const sqlite3 = require('sqlite3').verbose();
const securityModule = require('./security_module');
const path = require('path');

class Database {
  constructor() {
    this.db = null;
  }

  /**
   * Initialize database connection and create tables
   */
  initialize() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(
        path.join(__dirname, 'healthvault.db'),
        (err) => {
          if (err) {
            reject(err);
          } else {
            this.createTables()
              .then(() => resolve())
              .catch((err) => reject(err));
          }
        }
      );
    });
  }

  /**
   * Create database tables
   */
  createTables() {
    return new Promise((resolve, reject) => {
      const createUsersTable = `
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL,
          mfa_secret TEXT,
          mfa_enabled INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_login DATETIME
        )
      `;

      const createMedicalRecordsTable = `
        CREATE TABLE IF NOT EXISTS medical_records (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          patient_id INTEGER NOT NULL,
          doctor_id INTEGER NOT NULL,
          diagnosis TEXT NOT NULL,
          diagnosis_iv TEXT NOT NULL,
          diagnosis_tag TEXT NOT NULL,
          treatment TEXT NOT NULL,
          treatment_iv TEXT NOT NULL,
          treatment_tag TEXT NOT NULL,
          notes TEXT,
          notes_iv TEXT,
          notes_tag TEXT,
          record_hash TEXT NOT NULL,
          digital_signature TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (patient_id) REFERENCES users(id),
          FOREIGN KEY (doctor_id) REFERENCES users(id)
        )
      `;

      const createAuditLogsTable = `
        CREATE TABLE IF NOT EXISTS audit_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          action TEXT NOT NULL,
          resource TEXT NOT NULL,
          resource_id INTEGER,
          ip_address TEXT,
          user_agent TEXT,
          success INTEGER DEFAULT 1,
          details TEXT,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id)
        )
      `;

      const createSessionsTable = `
        CREATE TABLE IF NOT EXISTS sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          session_token TEXT UNIQUE NOT NULL,
          expires_at DATETIME NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id)
        )
      `;

      this.db.serialize(() => {
        this.db.run(createUsersTable);
        this.db.run(createMedicalRecordsTable);
        this.db.run(createAuditLogsTable);
        this.db.run(createSessionsTable, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
    });
  }

  /**
   * Create a new user
   */
  async createUser(username, password, role, fullName, email) {
    const passwordHash = await securityModule.hashPassword(password);
    
    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO users (username, password_hash, role, full_name, email)
        VALUES (?, ?, ?, ?, ?)
      `;
      
      this.db.run(query, [username, passwordHash, role, fullName, email], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      });
    });
  }

  /**
   * Get user by username
   */
  getUserByUsername(username) {
    return new Promise((resolve, reject) => {
      const query = 'SELECT * FROM users WHERE username = ?';
      
      this.db.get(query, [username], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Get user by ID
   */
  getUserById(id) {
    return new Promise((resolve, reject) => {
      const query = 'SELECT * FROM users WHERE id = ?';
      
      this.db.get(query, [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Update user's last login
   */
  updateLastLogin(userId) {
    return new Promise((resolve, reject) => {
      const query = 'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?';
      
      this.db.run(query, [userId], (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Enable MFA for user
   */
  enableMFA(userId, mfaSecret) {
    return new Promise((resolve, reject) => {
      const query = 'UPDATE users SET mfa_secret = ?, mfa_enabled = 1 WHERE id = ?';
      
      this.db.run(query, [mfaSecret, userId], (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Create medical record with encryption
   */
  async createMedicalRecord(patientId, doctorId, diagnosis, treatment, notes) {
    // Encrypt sensitive data
    const encryptedDiagnosis = securityModule.encryptData(diagnosis);
    const encryptedTreatment = securityModule.encryptData(treatment);
    const encryptedNotes = notes ? securityModule.encryptData(notes) : null;

    // Create record hash and digital signature
    const recordData = JSON.stringify({ patientId, doctorId, diagnosis, treatment, notes });
    const recordHash = require('crypto').createHash('sha256').update(recordData).digest('hex');
    const digitalSignature = securityModule.signData(recordData);

    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO medical_records (
          patient_id, doctor_id,
          diagnosis, diagnosis_iv, diagnosis_tag,
          treatment, treatment_iv, treatment_tag,
          notes, notes_iv, notes_tag,
          record_hash, digital_signature
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const params = [
        patientId, doctorId,
        encryptedDiagnosis.ciphertext, encryptedDiagnosis.iv, encryptedDiagnosis.authTag,
        encryptedTreatment.ciphertext, encryptedTreatment.iv, encryptedTreatment.authTag,
        encryptedNotes?.ciphertext || null, encryptedNotes?.iv || null, encryptedNotes?.authTag || null,
        recordHash, digitalSignature
      ];

      this.db.run(query, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      });
    });
  }

  /**
   * Get medical records for a patient
   */
  async getMedicalRecordsByPatient(patientId) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT mr.*, 
               u1.full_name as patient_name,
               u2.full_name as doctor_name
        FROM medical_records mr
        JOIN users u1 ON mr.patient_id = u1.id
        JOIN users u2 ON mr.doctor_id = u2.id
        WHERE mr.patient_id = ?
        ORDER BY mr.created_at DESC
      `;

      this.db.all(query, [patientId], async (err, rows) => {
        if (err) {
          reject(err);
        } else {
          // Decrypt sensitive fields
          const decryptedRecords = rows.map(record => {
            try {
              const diagnosis = securityModule.decryptData({
                ciphertext: record.diagnosis,
                iv: record.diagnosis_iv,
                authTag: record.diagnosis_tag
              });

              const treatment = securityModule.decryptData({
                ciphertext: record.treatment,
                iv: record.treatment_iv,
                authTag: record.treatment_tag
              });

              let notes = null;
              if (record.notes) {
                notes = securityModule.decryptData({
                  ciphertext: record.notes,
                  iv: record.notes_iv,
                  authTag: record.notes_tag
                });
              }

              return {
                id: record.id,
                patient_id: record.patient_id,
                patient_name: record.patient_name,
                doctor_id: record.doctor_id,
                doctor_name: record.doctor_name,
                diagnosis,
                treatment,
                notes,
                record_hash: record.record_hash,
                digital_signature: record.digital_signature,
                created_at: record.created_at,
                updated_at: record.updated_at
              };
            } catch (error) {
              console.error('Decryption error:', error);
              return null;
            }
          }).filter(r => r !== null);

          resolve(decryptedRecords);
        }
      });
    });
  }

  /**
   * Get all medical records (for doctors and admins)
   */
  async getAllMedicalRecords() {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT mr.*, 
               u1.full_name as patient_name,
               u2.full_name as doctor_name
        FROM medical_records mr
        JOIN users u1 ON mr.patient_id = u1.id
        JOIN users u2 ON mr.doctor_id = u2.id
        ORDER BY mr.created_at DESC
      `;

      this.db.all(query, [], async (err, rows) => {
        if (err) {
          reject(err);
        } else {
          const decryptedRecords = rows.map(record => {
            try {
              const diagnosis = securityModule.decryptData({
                ciphertext: record.diagnosis,
                iv: record.diagnosis_iv,
                authTag: record.diagnosis_tag
              });

              const treatment = securityModule.decryptData({
                ciphertext: record.treatment,
                iv: record.treatment_iv,
                authTag: record.treatment_tag
              });

              let notes = null;
              if (record.notes) {
                notes = securityModule.decryptData({
                  ciphertext: record.notes,
                  iv: record.notes_iv,
                  authTag: record.notes_tag
                });
              }

              return {
                id: record.id,
                patient_id: record.patient_id,
                patient_name: record.patient_name,
                doctor_id: record.doctor_id,
                doctor_name: record.doctor_name,
                diagnosis,
                treatment,
                notes,
                record_hash: record.record_hash,
                digital_signature: record.digital_signature,
                created_at: record.created_at,
                updated_at: record.updated_at
              };
            } catch (error) {
              console.error('Decryption error:', error);
              return null;
            }
          }).filter(r => r !== null);

          resolve(decryptedRecords);
        }
      });
    });
  }

  /**
   * Create audit log entry
   */
  createAuditLog(userId, action, resource, resourceId, ipAddress, userAgent, success, details) {
    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO audit_logs (user_id, action, resource, resource_id, ip_address, user_agent, success, details)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;

      this.db.run(query, [userId, action, resource, resourceId, ipAddress, userAgent, success ? 1 : 0, details], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      });
    });
  }

  /**
   * Get audit logs
   */
  getAuditLogs(limit = 100) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT al.*, u.username, u.full_name
        FROM audit_logs al
        JOIN users u ON al.user_id = u.id
        ORDER BY al.timestamp DESC
        LIMIT ?
      `;

      this.db.all(query, [limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Get all patients (for doctor/admin views)
   */
  getAllPatients() {
    return new Promise((resolve, reject) => {
      const query = 'SELECT id, username, full_name, email, created_at FROM users WHERE role = ?';
      
      this.db.all(query, ['patient'], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Get all users (for admin)
   */
  getAllUsers() {
    return new Promise((resolve, reject) => {
      const query = 'SELECT id, username, role, full_name, email, mfa_enabled, created_at, last_login FROM users';
      
      this.db.all(query, [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Close database connection
   */
  close() {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }
}

module.exports = new Database();