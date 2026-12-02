import https from 'https';

const urls = [
  'https://alesiadavina.com/sound/female-ghost-seems-moaning-ethereal-voice/',
  'https://alesiadavina.com/sound/disturbing-scream-paranormal-sound/',
  'https://alesiadavina.com/sound/dark-silence-horror-ambience-cinematic-drone-sfx/',
  'https://alesiadavina.com/sound/dark-ambient-drone-horror-atmosphere-sound-effect-into-the-depths/',
  'https://alesiadavina.com/sound/female-ghost-appearing-sound-effect-1/'
];

for (const u of urls) {
  https.get(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } }, (res) => {
    let b = '';
    res.on('data', c => b += c);
    res.on('end', () => {
      const title = b.match(/<title>([^<]+)<\/title>/);
      const mp3 = b.match(/https:\/\/[^"'\s]+\.mp3/g) || [];
      const downloadLink = b.match(/href="([^"]+download[^"]*)"/g) || [];
      console.log('--- URL:', u);
      console.log('Status:', res.statusCode, 'Title:', title ? title[1] : 'No title');
      console.log('MP3 matches:', mp3.slice(0, 5));
      console.log('Download links:', downloadLink.slice(0, 5));
    });
  }).on('error', e => console.error(u, e.message));
}
