/**
 * Secure Health-Vault - Security Module
 * Implements core cryptographic operations per NIST guidelines
 */

const crypto = require('crypto');
const bcrypt = require('bcrypt');

// Configuration constants
const BCRYPT_ROUNDS = 12;
const AES_ALGORITHM = 'aes-256-gcm';
const RSA_KEY_SIZE = 2048;
const RSA_SIGNATURE_ALGORITHM = 'sha256';

class SecurityModule {
  constructor() {
    // Generate RSA key pair for digital signatures and key exchange
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: RSA_KEY_SIZE,
      publicKeyEncoding: {
        type: 'spki',
        format: 'pem'
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'pem'
      }
    });
    
    this.rsaPublicKey = publicKey;
    this.rsaPrivateKey = privateKey;
    
    // Master encryption key (in production, this would be stored in HSM/KMS)
    this.masterKey = crypto.randomBytes(32);
  }

  /**
   * Password Hashing using Bcrypt
   * @param {string} password - Plain text password
   * @returns {Promise<string>} - Hashed password with embedded salt
   */
  async hashPassword(password) {
    try {
      const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
      const hash = await bcrypt.hash(password, salt);
      return hash;
    } catch (error) {
      throw new Error(`Password hashing failed: ${error.message}`);
    }
  }

  /**
   * Password Verification
   * @param {string} password - Plain text password
   * @param {string} hash - Stored hash
   * @returns {Promise<boolean>} - Verification result
   */
  async verifyPassword(password, hash) {
    try {
      return await bcrypt.compare(password, hash);
    } catch (error) {
      throw new Error(`Password verification failed: ${error.message}`);
    }
  }

  /**
   * Symmetric Encryption using AES-256-GCM
   * @param {string} plaintext - Data to encrypt
   * @returns {object} - Encrypted data with IV and auth tag
   */
  encryptData(plaintext) {
    try {
      // Generate random IV for each encryption operation
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv(AES_ALGORITHM, this.masterKey, iv);
      
      let encrypted = cipher.update(plaintext, 'utf8', 'base64');
      encrypted += cipher.final('base64');
      
      const authTag = cipher.getAuthTag();
      
      return {
        ciphertext: encrypted,
        iv: iv.toString('base64'),
        authTag: authTag.toString('base64')
      };
    } catch (error) {
      throw new Error(`Encryption failed: ${error.message}`);
    }
  }

  /**
   * Symmetric Decryption using AES-256-GCM
   * @param {object} encryptedData - Object containing ciphertext, IV, and auth tag
   * @returns {string} - Decrypted plaintext
   */
  decryptData(encryptedData) {
    try {
      const iv = Buffer.from(encryptedData.iv, 'base64');
      const authTag = Buffer.from(encryptedData.authTag, 'base64');
      
      const decipher = crypto.createDecipheriv(AES_ALGORITHM, this.masterKey, iv);
      decipher.setAuthTag(authTag);
      
      let decrypted = decipher.update(encryptedData.ciphertext, 'base64', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      throw new Error(`Decryption failed: ${error.message}`);
    }
  }

  /**
   * RSA Key Exchange Simulation
   * Encrypts session key with recipient's public key
   * @param {string} recipientPublicKey - PEM formatted public key
   * @returns {object} - Encrypted session key and metadata
   */
  performKeyExchange(recipientPublicKey) {
    try {
      // Generate ephemeral session key
      const sessionKey = crypto.randomBytes(32);
      
      // Encrypt session key with recipient's public key
      const encryptedSessionKey = crypto.publicEncrypt(
        {
          key: recipientPublicKey,
          padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
          oaepHash: 'sha256'
        },
        sessionKey
      );
      
      return {
        encryptedSessionKey: encryptedSessionKey.toString('base64'),
        sessionKey: sessionKey.toString('base64')
      };
    } catch (error) {
      throw new Error(`Key exchange failed: ${error.message}`);
    }
  }

  /**
   * Decrypt session key using private key
   * @param {string} encryptedSessionKey - Base64 encoded encrypted key
   * @returns {Buffer} - Decrypted session key
   */
  decryptSessionKey(encryptedSessionKey) {
    try {
      const encryptedBuffer = Buffer.from(encryptedSessionKey, 'base64');
      
      const sessionKey = crypto.privateDecrypt(
        {
          key: this.rsaPrivateKey,
          padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
          oaepHash: 'sha256'
        },
        encryptedBuffer
      );
      
      return sessionKey;
    } catch (error) {
      throw new Error(`Session key decryption failed: ${error.message}`);
    }
  }

  /**
   * Digital Signature Generation
   * Signs a hash of the data to prove authenticity and integrity
   * @param {string} data - Data to sign
   * @returns {string} - Base64 encoded signature
   */
  signData(data) {
    try {
      // Create SHA-256 hash of the data
      const hash = crypto.createHash('sha256').update(data).digest();
      
      // Sign the hash with private key
      const signature = crypto.sign(RSA_SIGNATURE_ALGORITHM, hash, {
        key: this.rsaPrivateKey,
        padding: crypto.constants.RSA_PKCS1_PSS_PADDING
      });
      
      return signature.toString('base64');
    } catch (error) {
      throw new Error(`Signature generation failed: ${error.message}`);
    }
  }

  /**
   * Digital Signature Verification
   * @param {string} data - Original data
   * @param {string} signature - Base64 encoded signature
   * @param {string} publicKey - PEM formatted public key (optional, uses instance key if not provided)
   * @returns {boolean} - Verification result
   */
  verifySignature(data, signature, publicKey = null) {
    try {
      const hash = crypto.createHash('sha256').update(data).digest();
      const signatureBuffer = Buffer.from(signature, 'base64');
      const keyToUse = publicKey || this.rsaPublicKey;
      
      return crypto.verify(
        RSA_SIGNATURE_ALGORITHM,
        hash,
        {
          key: keyToUse,
          padding: crypto.constants.RSA_PKCS1_PSS_PADDING
        },
        signatureBuffer
      );
    } catch (error) {
      throw new Error(`Signature verification failed: ${error.message}`);
    }
  }

  /**
   * Generate cryptographically secure random token
   * @param {number} length - Token length in bytes
   * @returns {string} - Base64 encoded token
   */
  generateSecureToken(length = 32) {
    return crypto.randomBytes(length).toString('base64');
  }

  /**
   * Create HMAC for message authentication
   * @param {string} message - Message to authenticate
   * @param {string} key - Secret key
   * @returns {string} - Base64 encoded HMAC
   */
  createHMAC(message, key) {
    const hmac = crypto.createHmac('sha256', key);
    hmac.update(message);
    return hmac.digest('base64');
  }

  /**
   * Get public key for sharing
   * @returns {string} - PEM formatted public key
   */
  getPublicKey() {
    return this.rsaPublicKey;
  }
}

module.exports = new SecurityModule();