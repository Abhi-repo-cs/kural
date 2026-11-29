import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  reconstructSpeechOffline,
  generateOfflineReaderAnswer,
} from './src/utils/offlineEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

function hasValidGeminiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(key && key !== 'your_gemini_api_key_here' && key.length > 10);
}

async function callGeminiJson(promptText) {
  const apiKey = process.env.GEMINI_API_KEY.trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const data = await response.json();
    const rawContent = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawContent) {
      throw new Error('Empty Gemini response');
    }

    return JSON.parse(rawContent);
  } finally {
    clearTimeout(timeout);
  }
}

app.get('/api/health', (_req, res) => {
  const geminiConfigured = hasValidGeminiKey();
  res.json({
    status: 'ok',
    service: 'Kural (குரல்) Assistive Platform',
    geminiConfigured,
    defaultMode: geminiConfigured ? 'cloud-gemini' : 'offline-fallback',
    biometricRetentionBytes: 0,
  });
});

app.post('/api/reconstruct', async (req, res) => {
  const { rawText = '', languageHint = 'en-IN', forceOffline = false } = req.body || {};

  if (!rawText || typeof rawText !== 'string') {
    return res.status(400).json({ error: 'rawText string is required' });
  }

  const offlineResult = reconstructSpeechOffline(rawText, languageHint);

  if (forceOffline || !hasValidGeminiKey()) {
    return res.json({
      ...offlineResult,
      engine: 'offline-fallback',
    });
  }

  try {
    const prompt = `You are Kural, an assistive speech-reconstruction AI for Indian students with dysarthria, stuttering, or apraxia.
Given this raw atypical speech transcript (which may mix Tamil, Hinglish, or English):
"${rawText}"

Return strict JSON with keys:
- "kuralOutput": clear, polite, complete classroom sentence preserving exact speaker intent (use Tamil script if Tamil intent, English if Hinglish/English).
- "englishGloss": brief English translation or clarification.
- "spokenLang": "ta-IN" if Tamil script, otherwise "en-IN".
- "confidence": integer 85 to 99.
- "phoneticFixes": array of up to 4 objects {"from": "...", "to": "...", "reason": "..."}.`;

    const aiJson = await callGeminiJson(prompt);
    return res.json({
      ...offlineResult,
      kuralOutput: aiJson.kuralOutput || offlineResult.kuralOutput,
      englishGloss: aiJson.englishGloss || offlineResult.englishGloss,
      spokenText: aiJson.kuralOutput || offlineResult.spokenText,
      spokenLang: aiJson.spokenLang || offlineResult.spokenLang,
      confidence: Number(aiJson.confidence) || offlineResult.confidence,
      phoneticFixes: Array.isArray(aiJson.phoneticFixes) && aiJson.phoneticFixes.length > 0
        ? aiJson.phoneticFixes
        : offlineResult.phoneticFixes,
      engine: 'cloud-gemini',
    });
  } catch (err) {
    console.warn('[Kural] Gemini reconstruct failed, serving offline fallback:', err.message);
    return res.json({
      ...offlineResult,
      engine: 'offline-fallback',
      fallbackReason: 'Cloud unreachable; seamlessly handled locally.',
    });
  }
});

app.post('/api/ask-reader', async (req, res) => {
  const {
    question = '',
    currentSentence = '',
    surroundingParagraph = '',
    documentTitle = 'Study Material',
    forceOffline = false,
  } = req.body || {};

  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'question string is required' });
  }

  const offlineAnswer = generateOfflineReaderAnswer({
    question,
    currentSentence,
    surroundingParagraph,
    documentTitle,
  });

  if (forceOffline || !hasValidGeminiKey()) {
    return res.json({
      ...offlineAnswer,
      engine: 'offline-fallback',
    });
  }

  try {
    const prompt = `You are Kural AI Study Scribe helping a student with learning disabilities preparing for Indian board exams.
Document: "${documentTitle}"
Paused Sentence: "${currentSentence}"
Context Paragraph: "${surroundingParagraph}"
Student's Interruption Question: "${question}"

Give a warm, crystal-clear 2-3 sentence answer optimized to be read aloud via TTS. If the student asks for Tamil, respond in clear Tamil script.
Return strict JSON:
{
  "answer": "spoken explanation",
  "englishHelper": "optional short English note if answer is in Tamil, else empty string",
  "spokenLang": "ta-IN or en-IN"
}`;

    const aiJson = await callGeminiJson(prompt);
    return res.json({
      answer: aiJson.answer || offlineAnswer.answer,
      englishHelper: aiJson.englishHelper || '',
      spokenLang: aiJson.spokenLang || offlineAnswer.spokenLang,
      engine: 'cloud-gemini',
    });
  } catch (err) {
    console.warn('[Kural] Gemini ask-reader failed, serving offline fallback:', err.message);
    return res.json({
      ...offlineAnswer,
      engine: 'offline-fallback',
    });
  }
});

const distPath = path.join(__dirname, 'dist');
app.use(express.static(distPath));

app.get('*', (_req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  const mode = hasValidGeminiKey()
    ? 'Cloud Gemini Ready (+ Local Offline Fallback)'
    : '100% Local Offline Fallback Mode (No API Key Required)';
  console.log(`\n🎙️  Kural (குரல்) running on http://localhost:${PORT}`);
  console.log(`🛡️  Active Engine: ${mode}\n`);
});