import fs from 'fs';
import https from 'https';

fs.mkdirSync('public/audio/horror/clean', { recursive: true });

const downloads = [
  { url: 'https://cdn.alesiadavina.com/mp3/female-ghost-seems-moaning-ethereal-voice.mp3', filename: 'female_ghost_moaning.mp3' },
  { url: 'https://cdn.alesiadavina.com/mp3/disturbing-scream-paranormal-sound.mp3', filename: 'disturbing_paranormal_scream.mp3' },
  { url: 'https://cdn.alesiadavina.com/mp3/dark-silence-horror-ambience-cinematic-drone-sfx.mp3', filename: 'dark_silence_ambience_drone.mp3' },
  { url: 'https://cdn.alesiadavina.com/mp3/dark-ambient-drone-horror-atmosphere-sound-effect-into-the-depths.mp3', filename: 'dark_ambient_into_depths.mp3' },
  { url: 'https://cdn.alesiadavina.com/mp3/female-ghost-appearing-sound-effect-1.mp3', filename: 'female_ghost_appearing.mp3' },
  { url: 'https://cdn.alesiadavina.com/mp3/agitated-female-ghost-wail-paranormal-sound-effect.mp3', filename: 'agitated_female_ghost_wail.mp3' },
  { url: 'https://cdn.alesiadavina.com/mp3/abyssal-breeze-dark-cinematic-horror-ambience.mp3', filename: 'abyssal_breeze_ambience.mp3' }
];

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return downloadFile(res.headers.location, dest).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`Status ${res.statusCode} for ${url}`));
      }
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => {
          const stats = fs.statSync(dest);
          resolve(stats.size);
        });
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

(async () => {
  for (const item of downloads) {
    const dest = `public/audio/horror/clean/${item.filename}`;
    try {
      console.log(`Downloading ${item.url} -> ${dest}...`);
      const size = await downloadFile(item.url, dest);
      console.log(`✓ Saved ${item.filename} (${size} bytes)`);
    } catch (e) {
      console.error(`✗ Failed ${item.filename}:`, e.message);
    }
  }
})();
