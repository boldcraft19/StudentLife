// ============================================================
// api/create-order.js  —  Creates a Razorpay payment order
// When a student clicks "Pay", this runs on the server,
// creates an order with Razorpay, and sends back an order ID.
// The student never sees your Razorpay secret key.
// ============================================================

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { plan, username } = req.body;

  // Plan amounts in paise (Razorpay uses paise — ₹1 = 100 paise)
  const plans = {
    monthly: { amount: 9900,  description: 'StudentLife Premium — Monthly (Early Bird)' },
    yearly:  { amount: 79900, description: 'StudentLife Premium — Yearly Plan' }
  };

  const selectedPlan = plans[plan];
  if (!selectedPlan) return res.status(400).json({ error: 'Invalid plan' });

  // Razorpay API credentials (set these in Vercel environment variables)
  const keyId     = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return res.status(500).json({ error: 'Razorpay keys not configured' });
  }

  try {
    // Create order via Razorpay REST API
    const credentials = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${credentials}`
      },
      body: JSON.stringify({
        amount: selectedPlan.amount,
        currency: 'INR',
        receipt: `order_${username}_${Date.now()}`,
        notes: {
          username: username || 'unknown',
          plan: plan,
          description: selectedPlan.description
        }
      })
    });

    if (!response.ok) {
      const err = await response.json();
      console.error('Razorpay order creation failed:', err);
      return res.status(500).json({ error: 'Could not create payment order' });
    }

    const order = await response.json();

    // Send back what the frontend needs to open the payment popup
    return res.status(200).json({
      orderId:     order.id,
      amount:      order.amount,
      currency:    order.currency,
      keyId:       keyId,          // Public key — safe to send to frontend
      plan:        plan,
      description: selectedPlan.description
    });

  } catch (err) {
    console.error('Server error:', err);
    return res.status(500).json({ error: err.message });
  }
}
