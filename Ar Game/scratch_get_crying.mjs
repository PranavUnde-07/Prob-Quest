import https from 'https'
import fs from 'fs'

function getPage(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } }, (res) => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => resolve(data))
    }).on('error', reject)
  })
}

async function main() {
  const urls = [
    'https://alesiadavina.com/sound/suffering-woman-sound-effect-plaintive-crying-1/',
    'https://alesiadavina.com/sound/suffering-woman-sound-effect-melancholic-crying/',
  ]

  for (const url of urls) {
    const html = await getPage(url)
    const matches = html.match(/https?:\/\/[^\s"'<>]+\.mp3/gi)
    console.log('URL:', url)
    console.log('Matches:', matches)
  }
}

main().catch(console.error)

