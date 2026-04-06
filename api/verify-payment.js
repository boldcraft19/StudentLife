// ============================================================
// api/verify-payment.js  —  Verifies payment after checkout
// After a student pays, Razorpay calls this to confirm the
// payment is real (not faked). If valid, we mark them premium.
// ============================================================

import crypto from 'crypto';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    username,
    plan
  } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, error: 'Missing payment details' });
  }

  try {
    // Step 1: Verify the signature (proves Razorpay sent this, not a hacker)
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const body      = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(body)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      console.error('Signature mismatch — possible fraud attempt');
      return res.status(400).json({ success: false, error: 'Payment verification failed' });
    }

    // Step 2: Payment is genuine ✅
    // Calculate expiry date based on plan
    const now = new Date();
    let expiryDate;
    if (plan === 'yearly') {
      expiryDate = new Date(now.setFullYear(now.getFullYear() + 1));
    } else {
      expiryDate = new Date(now.setMonth(now.getMonth() + 1));
    }

    // Step 3: Store premium status in Supabase database
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

    if (supabaseUrl && supabaseKey) {
      // Upsert (insert or update) the user's premium record
      const dbResponse = await fetch(`${supabaseUrl}/rest/v1/premium_users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Prefer': 'resolution=merge-duplicates'  // upsert
        },
        body: JSON.stringify({
          username:          username,
          plan:              plan,
          payment_id:        razorpay_payment_id,
          order_id:          razorpay_order_id,
          premium_until:     expiryDate.toISOString(),
          created_at:        new Date().toISOString()
        })
      });

      if (!dbResponse.ok) {
        console.error('Database save failed:', await dbResponse.text());
        // Payment succeeded but DB failed — still return success,
        // you can manually fix DB later using payment ID
      }
    }

    // Step 4: Return success to frontend
    return res.status(200).json({
      success:      true,
      plan:         plan,
      premiumUntil: expiryDate.toISOString(),
      message:      'Payment verified! Welcome to Premium 🎉'
    });

  } catch (err) {
    console.error('Verification error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}
