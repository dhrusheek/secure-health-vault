/**
 * Access Control Matrix Implementation
 * Implements Role-Based Access Control (RBAC) with fine-grained permissions
 */

// Define roles
const ROLES = {
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  PATIENT: 'patient'
};

// Define resources/objects
const RESOURCES = {
  MEDICAL_RECORDS: 'medical_records',
  AUDIT_LOGS: 'audit_logs',
  USER_ACCOUNTS: 'user_accounts',
  SYSTEM_SETTINGS: 'system_settings'
};

// Define actions/permissions
const ACTIONS = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  EXPORT: 'export'
};

/**
 * Access Control Matrix
 * Defines what each role can do with each resource
 */
const ACCESS_CONTROL_MATRIX = {
  [ROLES.ADMIN]: {
    [RESOURCES.MEDICAL_RECORDS]: [ACTIONS.CREATE, ACTIONS.READ, ACTIONS.UPDATE, ACTIONS.DELETE, ACTIONS.EXPORT],
    [RESOURCES.AUDIT_LOGS]: [ACTIONS.READ, ACTIONS.EXPORT],
    [RESOURCES.USER_ACCOUNTS]: [ACTIONS.CREATE, ACTIONS.READ, ACTIONS.UPDATE, ACTIONS.DELETE],
    [RESOURCES.SYSTEM_SETTINGS]: [ACTIONS.READ, ACTIONS.UPDATE]
  },
  [ROLES.DOCTOR]: {
    [RESOURCES.MEDICAL_RECORDS]: [ACTIONS.CREATE, ACTIONS.READ, ACTIONS.UPDATE],
    [RESOURCES.AUDIT_LOGS]: [],
    [RESOURCES.USER_ACCOUNTS]: [ACTIONS.READ], // Can only view their own profile
    [RESOURCES.SYSTEM_SETTINGS]: []
  },
  [ROLES.PATIENT]: {
    [RESOURCES.MEDICAL_RECORDS]: [ACTIONS.READ], // Can only read their own records
    [RESOURCES.AUDIT_LOGS]: [],
    [RESOURCES.USER_ACCOUNTS]: [ACTIONS.READ, ACTIONS.UPDATE], // Can update their own profile
    [RESOURCES.SYSTEM_SETTINGS]: []
  }
};

/**
 * Check if a role has permission to perform an action on a resource
 * @param {string} role - User role
 * @param {string} resource - Resource being accessed
 * @param {string} action - Action being performed
 * @returns {boolean} - Permission granted or denied
 */
function checkPermission(role, resource, action) {
  // Validate inputs
  if (!role || !resource || !action) {
    return false;
  }

  // Check if role exists in ACL
  if (!ACCESS_CONTROL_MATRIX[role]) {
    return false;
  }

  // Check if resource exists for this role
  if (!ACCESS_CONTROL_MATRIX[role][resource]) {
    return false;
  }

  // Check if action is permitted
  return ACCESS_CONTROL_MATRIX[role][resource].includes(action);
}

/**
 * Express middleware for access control
 * @param {string} resource - Resource being accessed
 * @param {string} action - Action being performed
 * @returns {function} - Express middleware function
 */
function requirePermission(resource, action) {
  return (req, res, next) => {
    // Check if user is authenticated
    if (!req.session || !req.session.user) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
    }

    const userRole = req.session.user.role;

    // Additional check for resource ownership (patients can only access their own records)
    if (userRole === ROLES.PATIENT && resource === RESOURCES.MEDICAL_RECORDS) {
      // This will be further validated in the route handler
      req.ownershipCheckRequired = true;
    }

    // Check permission
    if (!checkPermission(userRole, resource, action)) {
      // Log unauthorized access attempt
      logAccessAttempt(req.session.user.id, resource, action, false);
      
      return res.status(403).json({
        error: 'Access denied: Insufficient permissions',
        code: 'INSUFFICIENT_PERMISSIONS',
        required: { resource, action },
        userRole: userRole
      });
    }

    // Log successful access
    logAccessAttempt(req.session.user.id, resource, action, true);
    
    next();
  };
}

/**
 * Verify resource ownership for patients
 * @param {number} userId - User ID from session
 * @param {number} patientId - Patient ID from resource
 * @returns {boolean} - Ownership verified
 */
function verifyOwnership(userId, patientId) {
  return userId === patientId;
}

/**
 * Log access attempts for audit trail
 * @param {number} userId - User ID
 * @param {string} resource - Resource accessed
 * @param {string} action - Action performed
 * @param {boolean} success - Whether access was granted
 */
function logAccessAttempt(userId, resource, action, success) {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    userId,
    resource,
    action,
    success,
    ip: 'logged-separately' // IP would be logged from req.ip
  };
  
  // In production, this would write to audit log database
  console.log('[ACCESS LOG]', JSON.stringify(logEntry));
}

/**
 * Get all permissions for a role
 * @param {string} role - User role
 * @returns {object} - Complete permission set for the role
 */
function getRolePermissions(role) {
  return ACCESS_CONTROL_MATRIX[role] || {};
}

/**
 * Validate role
 * @param {string} role - Role to validate
 * @returns {boolean} - Role is valid
 */
function isValidRole(role) {
  return Object.values(ROLES).includes(role);
}

module.exports = {
  ROLES,
  RESOURCES,
  ACTIONS,
  checkPermission,
  requirePermission,
  verifyOwnership,
  getRolePermissions,
  isValidRole,
  ACCESS_CONTROL_MATRIX
};