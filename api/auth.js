// ============================================================
// api/auth.js — Secure password hashing
// Passwords are hashed before saving. Even if someone steals
// the database, they cannot see real passwords.
// ============================================================

import crypto from 'crypto';

// Hash a password with a random salt
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .createHmac('sha256', salt)
    .update(password)
    .digest('hex');
  return `${salt}:${hash}`;
}

// Check if a plain password matches a stored hash
function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const check = crypto
    .createHmac('sha256', salt)
    .update(password)
    .digest('hex');
  return check === hash;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { action, username, password, storedHash } = req.body;

  if (action === 'hash') {
    // Called during signup — returns a hashed password
    if (!password) return res.status(400).json({ error: 'No password provided' });
    return res.status(200).json({ hash: hashPassword(password) });
  }

  if (action === 'verify') {
    // Called during login — checks password against stored hash
    if (!password || !storedHash) return res.status(400).json({ error: 'Missing fields' });
    const valid = verifyPassword(password, storedHash);
    return res.status(200).json({ valid });
  }

  return res.status(400).json({ error: 'Invalid action' });
}
