import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../../.env');

if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const PORT = Number(process.env.PORT ?? 3001);
const app = createApp();

app.listen(PORT, () => {
  const aiStatus = process.env.GEMINI_API_KEY
    ? `Gemini (${process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite'})`
    : 'Local fallback';
  console.log(`Triolingo API server listening on http://localhost:${PORT} [Chingo: ${aiStatus}]`);
});
