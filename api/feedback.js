// ============================================================
// api/feedback.js — Saves student feedback to Supabase
// You can read all feedback in the Supabase dashboard
// or later in your admin panel
// ============================================================

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { username, type, message, rating, page } = req.body;

  if (!message) return res.status(400).json({ error: 'No message provided' });

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

  // If Supabase not set up yet, just log it and return success
  if (!supabaseUrl || !supabaseKey) {
    console.log('Feedback received (no DB):', { username, type, message, rating, page });
    return res.status(200).json({ success: true, note: 'Saved to logs only (Supabase not configured)' });
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`
      },
      body: JSON.stringify({
        username:   username || 'anonymous',
        type:       type    || 'general',    // bug / suggestion / compliment / general
        message:    message,
        rating:     rating  || null,          // 1-5 stars
        page:       page    || 'unknown',     // which page they were on
        created_at: new Date().toISOString()
      })
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Supabase feedback error:', err);
      return res.status(500).json({ error: 'Could not save feedback' });
    }

    return res.status(200).json({ success: true });

  } catch (err) {
    console.error('Feedback API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
