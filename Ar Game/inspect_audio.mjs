import fs from 'fs';
import path from 'path';

const dir = 'public/audio/horror/clean';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.mp3'));

console.log('=== CLEAN AUDIO ASSETS INSPECTION ===');
for (const f of files) {
  const fullPath = path.join(dir, f);
  const stats = fs.statSync(fullPath);
  const buf = fs.readFileSync(fullPath);
  // Simple MP3 header parse
  console.log(`File: ${f} | Size: ${stats.size} bytes | First 4 bytes:`, buf.subarray(0, 4));
}
