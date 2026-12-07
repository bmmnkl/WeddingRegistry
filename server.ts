import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getApiErrorStatus(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : 'Unexpected AI service error';
  if (message.includes('GEMINI_API_KEY')) {
    return { status: 500, message };
  }
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Gemini API rate or quota limit reached. Please retry shortly.' };
  }
  if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'Gemini API key permission denied or invalid. Check Settings > Secrets.' };
  }
  return { status: 500, message };
}

async function resolveImageToInlinePart(input: {
  base64?: string;
  mimeType?: string;
  url?: string;
}): Promise<{ inlineData: { mimeType: string; data: string } } | null> {
  if (input.base64) {
    const cleanBase64 = input.base64.includes(',') ? input.base64.split(',')[1] : input.base64;
    return {
      inlineData: {
        mimeType: input.mimeType || 'image/jpeg',
        data: cleanBase64,
      },
    };
  }

  if (input.url) {
    // Support bundled local assets from /src/assets/images/*
    if (input.url.startsWith('/src/assets/images/')) {
      const assetsRoot = path.resolve(__dirname, 'src', 'assets', 'images');
      const rel = input.url.replace('/src/assets/images/', '');
      const fullPath = path.resolve(assetsRoot, rel);
      if (fullPath.startsWith(assetsRoot) && fs.existsSync(fullPath)) {
        const buf = fs.readFileSync(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        return {
          inlineData: {
            mimeType: mime,
            data: buf.toString('base64'),
          },
        };
      }
    }

    if (input.url.startsWith('data:')) {
      const match = input.url.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        return {
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        };
      }
    }

    if (input.url.startsWith('https://')) {
      const resp = await fetch(input.url, { signal: AbortSignal.timeout(8000) });
      if (resp.ok) {
        const arr = new Uint8Array(await resp.arrayBuffer());
        if (arr.byteLength <= 6 * 1024 * 1024) {
          const contentType = resp.headers.get('content-type') || 'image/jpeg';
          return {
            inlineData: {
              mimeType: contentType.split(';')[0],
              data: Buffer.from(arr).toString('base64'),
            },
          };
        }
      }
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Gemini Vision: Extract 5-color hex palette & editorial style tags
  app.post('/api/ai/extract-theme', async (req, res) => {
    try {
      const images = Array.isArray(req.body?.images) ? req.body.images.slice(0, 6) : [];
      if (images.length === 0) {
        return res.status(400).json({ error: 'Provide at least one inspiration image or URL.' });
      }

      const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];
      for (const img of images) {
        const part = await resolveImageToInlinePart(img);
        if (part) parts.push(part);
      }

      if (parts.length === 0) {
        return res.status(400).json({ error: 'Could not load any valid image data for analysis.' });
      }

      const captions = images
        .map((img: { title?: string }, i: number) => (img.title ? `Image ${i + 1}: ${img.title}` : ''))
        .filter(Boolean)
        .join('; ');

      parts.push({
        text: `Analyze these wedding inspiration photos (${captions || 'mood board images'}). Extract a cohesive, refined 5-color wedding palette and 4 to 6 editorial style keywords. Return valid #RRGGBB hex codes with strong contrast between inkHex and surfaceHex.`,
      });

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            'You are a luxury editorial wedding art director. Extract an authentic, balanced 5-color palette (primaryHex, secondaryHex, accentHex, surfaceHex, inkHex) and concise 2-3 word style tags from the visual mood board. Ensure surfaceHex is light and calm and inkHex is deep and readable.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              palette: {
                type: Type.OBJECT,
                properties: {
                  primaryHex: { type: Type.STRING, description: 'Primary brand color #RRGGBB' },
                  secondaryHex: { type: Type.STRING, description: 'Secondary supporting color #RRGGBB' },
                  accentHex: { type: Type.STRING, description: 'Warm highlight accent #RRGGBB' },
                  surfaceHex: { type: Type.STRING, description: 'Light background surface #RRGGBB' },
                  inkHex: { type: Type.STRING, description: 'Deep readable text ink #RRGGBB' },
                },
                required: ['primaryHex', 'secondaryHex', 'accentHex', 'surfaceHex', 'inkHex'],
              },
              swatches: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Ordered list of the 5 extracted hex colors.',
              },
              styleTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '4 to 6 concise editorial style keywords.',
              },
              editorialSummary: {
                type: Type.STRING,
                description: 'One concise sentence describing the aesthetic mood.',
              },
            },
            required: ['palette', 'swatches', 'styleTags', 'editorialSummary'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = getApiErrorStatus(err);
      return res.status(status).json({ error: message });
    }
  });

  // 2. Gemini Structured JSON: Normalize vendor quote into apples-to-apples breakdown
  app.post('/api/ai/parse-quote', async (req, res) => {
    try {
      const { vendorNameHint, categoryHint, quoteText, fileBase64, fileMimeType } = req.body ?? {};
      if (!quoteText && !fileBase64) {
        return res.status(400).json({ error: 'Provide quote text or upload a quote PDF/document.' });
      }

      const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];
      if (fileBase64 && fileMimeType) {
        const clean = String(fileBase64).includes(',') ? String(fileBase64).split(',')[1] : String(fileBase64);
        if (fileMimeType === 'text/plain' || fileMimeType === 'text/csv') {
          const decodedText = Buffer.from(clean, 'base64').toString('utf-8');
          parts.push({ text: `Uploaded document content:\n${decodedText}` });
        } else {
          parts.push({
            inlineData: {
              mimeType: String(fileMimeType),
              data: clean,
            },
          });
        }
      }

      if (quoteText) {
        parts.push({ text: `Pasted quote / email text:\n${String(quoteText)}` });
      }

      parts.push({
        text: `Normalize this wedding vendor quote for an apples-to-apples comparison. Hints: Vendor="${vendorNameHint || 'Auto-detect'}", Category="${categoryHint || 'Auto-detect'}". If Tables & Linens, Bar & Glassware, or Staffing & Setup are NOT included (false), estimate a realistic market replacement cost in USD so quotes can be compared fairly; if they ARE included (true), set their EstValue to 0.`,
      });

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction:
            'You are a meticulous wedding finance analyst. Extract every cost component accurately from vendor quotes. Never invent discounts. When a critical item (Tables/Linens, Bar/Glassware, Staffing/Setup) is excluded from the vendor quote, estimate a realistic US wedding rental/labor replacement cost for ~100 guests so hidden costs are exposed.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              vendorName: { type: Type.STRING },
              category: { type: Type.STRING },
              baseFee: { type: Type.NUMBER },
              tablesLinensIncluded: { type: Type.BOOLEAN },
              tablesLinensEstValue: { type: Type.NUMBER },
              barGlasswareIncluded: { type: Type.BOOLEAN },
              barGlasswareEstValue: { type: Type.NUMBER },
              staffingSetupIncluded: { type: Type.BOOLEAN },
              staffingSetupEstValue: { type: Type.NUMBER },
              taxesServiceFees: { type: Type.NUMBER },
              trueAllInCost: { type: Type.NUMBER },
              notes: { type: Type.STRING },
            },
            required: [
              'vendorName',
              'category',
              'baseFee',
              'tablesLinensIncluded',
              'tablesLinensEstValue',
              'barGlasswareIncluded',
              'barGlasswareEstValue',
              'staffingSetupIncluded',
              'staffingSetupEstValue',
              'taxesServiceFees',
              'trueAllInCost',
              'notes',
            ],
          },
        },
      });

      const data = JSON.parse((response.text ?? '{}').trim());
      const baseFee = Math.max(0, Number(data.baseFee) || 0);
      const tablesLinensIncluded = Boolean(data.tablesLinensIncluded);
      const tablesLinensEstValue = tablesLinensIncluded ? 0 : Math.max(0, Number(data.tablesLinensEstValue) || 0);
      const barGlasswareIncluded = Boolean(data.barGlasswareIncluded);
      const barGlasswareEstValue = barGlasswareIncluded ? 0 : Math.max(0, Number(data.barGlasswareEstValue) || 0);
      const staffingSetupIncluded = Boolean(data.staffingSetupIncluded);
      const staffingSetupEstValue = staffingSetupIncluded ? 0 : Math.max(0, Number(data.staffingSetupEstValue) || 0);
      const taxesServiceFees = Math.max(0, Number(data.taxesServiceFees) || 0);
      const computedTotal = Math.round(
        baseFee + tablesLinensEstValue + barGlasswareEstValue + staffingSetupEstValue + taxesServiceFees
      );

      return res.json({
        vendorName: String(data.vendorName || vendorNameHint || 'Unnamed Vendor').slice(0, 120),
        category: String(data.category || categoryHint || 'Catering & Bar').slice(0, 80),
        baseFee,
        tablesLinensIncluded,
        tablesLinensEstValue,
        barGlasswareIncluded,
        barGlasswareEstValue,
        staffingSetupIncluded,
        staffingSetupEstValue,
        taxesServiceFees,
        trueAllInCost: computedTotal,
        notes: String(data.notes || '').slice(0, 1200),
      });
    } catch (err) {
      const { status, message } = getApiErrorStatus(err);
      return res.status(status).json({ error: message });
    }
  });

  // 3. Gemini with Google Search Grounding: Supplier Finder
  app.post('/api/ai/find-vendors', async (req, res) => {
    try {
      const { category, location, guestCount, maxBudget, mustHaves } = req.body ?? {};
      if (!category || !location) {
        return res.status(400).json({ error: 'Category and location are required.' });
      }

      const ai = getGeminiClient();
      const prompt = `Search for 4 real wedding vendors matching:
- Category: ${category}
- Location: ${location}
- Guest Count: ${guestCount || 100}
- Max Budget: $${maxBudget || 10000}
- Must-Haves: ${mustHaves || 'Warm editorial style, reliable communication'}

Return ONLY a JSON array (wrapped in \`\`\`json ... \`\`\`) of up to 4 real vendors found via Google Search. Each object must have:
- "name": string
- "category": string
- "location": string
- "estimatedPrice": number (realistic USD estimate within or near budget)
- "summary": string (2 concise sentences about the vendor)
- "mustHaveFit": string (how they satisfy the must-haves)
- "websiteUrl": string (official website or grounded profile URL)
- "contactHint": string (email or inquiry URL if publicly listed, else empty string)`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const rawText = (response.text ?? '').trim();
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: { title: string; uri: string }[] = chunks
        .map((c: { web?: { title?: string; uri?: string } }) => ({
          title: c.web?.title || 'Web Source',
          uri: c.web?.uri || '',
        }))
        .filter((s: { uri: string }) => Boolean(s.uri));

      let vendors: unknown[] = [];
      const fencedMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const jsonCandidate = fencedMatch ? fencedMatch[1].trim() : rawText;
      try {
        const parsed = JSON.parse(jsonCandidate);
        if (Array.isArray(parsed)) {
          vendors = parsed;
        }
      } catch {
        const bracketMatch = rawText.match(/\[[\s\S]*\]/);
        if (bracketMatch) {
          try {
            vendors = JSON.parse(bracketMatch[0]);
          } catch {
            vendors = [];
          }
        }
      }

      return res.json({ vendors, sources, rawText });
    } catch (err) {
      const { status, message } = getApiErrorStatus(err);
      return res.status(status).json({ error: message });
    }
  });

  // 4. Gemini AI: Summarize vendor email & draft reply
  app.post('/api/ai/draft-reply', async (req, res) => {
    try {
      const { vendorName, vendorEmail, subject, emailBody, weddingContext } = req.body ?? {};
      if (!emailBody && !subject) {
        return res.status(400).json({ error: 'Email subject or body is required.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Wedding Context: ${weddingContext || 'Wedding celebration'}\nFrom: ${vendorName || ''} <${vendorEmail || ''}>\nSubject: ${subject || ''}\n\nEmail Body:\n${emailBody || ''}`,
        config: {
          systemInstruction:
            'You are a warm, organized wedding planning assistant writing on behalf of an engaged couple and their family. Summarize the incoming vendor email in 1-2 crisp sentences, then draft a polite, clear, actionable reply asking clarifying apples-to-apples pricing/availability questions where appropriate.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              incomingSummary: { type: Type.STRING },
              draftSubject: { type: Type.STRING },
              draftBody: { type: Type.STRING },
            },
            required: ['incomingSummary', 'draftSubject', 'draftBody'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = getApiErrorStatus(err);
      return res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // In Vite 8 middlewareMode with HMR disabled, @vite/client still attempts a WebSocket
    // connection to port 24678 unless bypassed. Serve the required style/HMR exports without WebSockets.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Vows server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
