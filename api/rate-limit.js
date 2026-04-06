// ============================================================
// api/rate-limit.js — AI usage limits per user per day
// Free users: 10 AI requests per day
// Premium users: unlimited
// Resets at midnight every day
// ============================================================

// In-memory store (resets when server restarts — fine for now)
// Later replace with Supabase for persistence
const usageStore = new Map();

const LIMITS = {
  free:    10,   // free users get 10 AI calls per day
  premium: 9999  // effectively unlimited
};

function getTodayKey(username) {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  return `${username}:${today}`;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { username, isPremium, action } = req.method === 'GET'
    ? req.query
    : req.body;

  if (!username) return res.status(400).json({ error: 'No username' });

  const key   = getTodayKey(username);
  const limit = isPremium === 'true' ? LIMITS.premium : LIMITS.free;
  const used  = usageStore.get(key) || 0;

  if (action === 'check' || req.method === 'GET') {
    // Just check — do not increment
    return res.status(200).json({
      allowed:   used < limit,
      used:      used,
      limit:     limit,
      remaining: Math.max(0, limit - used),
      isPremium: isPremium === 'true'
    });
  }

  if (action === 'increment') {
    if (used >= limit) {
      return res.status(429).json({
        allowed:   false,
        used:      used,
        limit:     limit,
        remaining: 0,
        message:   isPremium === 'true'
          ? 'Limit reached'
          : `You have used all ${limit} free AI questions for today. Upgrade to Premium for unlimited access, or come back tomorrow!`
      });
    }

    usageStore.set(key, used + 1);
    return res.status(200).json({
      allowed:   true,
      used:      used + 1,
      limit:     limit,
      remaining: limit - used - 1
    });
  }

  return res.status(400).json({ error: 'Invalid action' });
}
