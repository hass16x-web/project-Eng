// server.js - Express proxy for AI + dictionary + simple submit endpoint
// Run with: node server.js (requires OPENAI_API_KEY in env)
import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import OpenAI from 'openai';

const app = express();
app.use(cors());
app.use(express.json({ limit: '20kb' }));
const PORT = process.env.PORT || 3000;

const OPENAI_KEY = process.env.OPENAI_API_KEY || '';
if(!OPENAI_KEY) console.warn('OPENAI_API_KEY not set - AI endpoint will fail until configured.');

const openai = new OpenAI({ apiKey: OPENAI_KEY });

// AI proxy
app.post('/api/ai', async (req, res) => {
  try {
    const { prompt, lang } = req.body;
    if(!prompt || prompt.length > 3000) return res.status(400).json({ error: 'prompt missing or too long' });
    if(!OPENAI_KEY) return res.status(500).json({ error: 'AI not configured on server' });
    const system = lang === 'ar' ? 'You are an Arabic tutor.' : 'You are an English tutor.';
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt }
      ],
      max_tokens: 256
    });
    const reply = completion.choices?.[0]?.message?.content || '';
    res.json({ reply });
  } catch (err) {
    console.error('AI error', err);
    res.status(500).json({ error: 'AI error' });
  }
});

// dictionary endpoint using dictionaryapi.dev
app.get('/api/dict', async (req, res) => {
  try {
    const word = (req.query.word || '').toLowerCase();
    if(!word) return res.json({ found:false });
    const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    if(!r.ok) return res.json({ found:false });
    const j = await r.json();
    const meaning = j?.[0]?.meanings?.[0]?.definitions?.[0]?.definition || '';
    res.json({ found:true, meaning, source:'dictionaryapi.dev' });
  } catch(e){
    console.error('dict error', e);
    res.status(500).json({ found:false });
  }
});

// simple submit endpoint for syncing (can be stored to firestore or DB later)
app.post('/api/submit', async (req, res) => {
  try {
    const entry = req.body;
    console.log('Received submission', entry && entry.id);
    // For demo: accept and respond success. In production, store in DB.
    res.json({ ok:true });
  } catch(e){
    res.status(500).json({ error:'submit failed' });
  }
});

app.listen(PORT, ()=> console.log('Server listening on', PORT));
