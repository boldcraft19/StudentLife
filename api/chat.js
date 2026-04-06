// ============================================================
// api/chat.js — AI Chat Handler (Google Gemini — FREE)
// Switch to Grok later by changing 3 lines marked with SWITCH
// ============================================================

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { system, messages } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Missing messages' });
  }

  try {
    // ── GEMINI ──────────────────────────────────────────────
    // SWITCH: change this URL to Grok when ready
    const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;

    // Build Gemini-format messages
    // Gemini uses "parts" instead of "content"
    const geminiMessages = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: Array.isArray(m.content)
        ? m.content.map(block => {
            if (block.type === 'text') return { text: block.text };
            if (block.type === 'image') return {
              inlineData: {
                mimeType: block.source.media_type,
                data: block.source.data
              }
            };
            return { text: JSON.stringify(block) };
          })
        : [{ text: m.content || '' }]
    }));

    const body = {
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      contents: geminiMessages,
      generationConfig: {
        maxOutputTokens: 2000,
        temperature: 0.7
      }
    };

    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      console.error('Gemini API error:', err);
      return res.status(response.status).json({ error: err });
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    // Return in same format frontend expects
    return res.status(200).json({ content: [{ type: 'text', text }] });

  } catch (err) {
    console.error('Chat API error:', err);
    return res.status(500).json({ error: { message: err.message } });
  }
}

// ============================================================
// HOW TO SWITCH TO GROK LATER:
// 1. Change GEMINI_URL to: https://api.x.ai/v1/chat/completions
// 2. Change the fetch body format to Grok's format (OpenAI-compatible)
// 3. Change process.env.GEMINI_API_KEY to process.env.GROK_API_KEY
// That is all — nothing else in the app changes.
// ============================================================
