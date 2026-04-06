// ============================================================
// api/check-premium.js  —  Checks if a user is premium
// Called every time a student logs in.
// Checks the database and returns true/false.
// ============================================================

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { username } = req.query;
  if (!username) return res.status(400).json({ isPremium: false, error: 'No username' });

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

  // If Supabase not set up yet, default to free
  if (!supabaseUrl || !supabaseKey) {
    return res.status(200).json({ isPremium: false });
  }

  try {
    const response = await fetch(
      `${supabaseUrl}/rest/v1/premium_users?username=eq.${encodeURIComponent(username)}&select=premium_until,plan`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`
        }
      }
    );

    const data = await response.json();

    if (!data || data.length === 0) {
      return res.status(200).json({ isPremium: false });
    }

    const record = data[0];
    const premiumUntil = new Date(record.premium_until);
    const now = new Date();
    const isPremium = premiumUntil > now;

    return res.status(200).json({
      isPremium,
      plan:         record.plan,
      premiumUntil: record.premium_until,
      daysLeft:     isPremium ? Math.ceil((premiumUntil - now) / 86400000) : 0
    });

  } catch (err) {
    console.error('Check premium error:', err);
    return res.status(200).json({ isPremium: false });
  }
}
