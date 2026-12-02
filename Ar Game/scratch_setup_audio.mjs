import https from 'node:https'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const proto = url.startsWith('https') ? https : http
    proto.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return download(res.headers.location, dest).then(resolve).catch(reject)
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`Failed with status ${res.statusCode} for ${url}`))
      }
      const dir = path.dirname(dest)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      const stream = fs.createWriteStream(dest)
      res.pipe(stream)
      stream.on('finish', () => resolve(dest))
      stream.on('error', reject)
    }).on('error', reject)
  })
}

async function main() {
  console.log('Downloading Room 3 crying sound...')
  const cryingUrl = 'https://cdn.alesiadavina.com/mp3/suffering-woman-sound-effect-plaintive-crying-1.mp3'
  const cryingDest = 'public/audio/horror/female_crying_room3.mp3'
  try {
    await download(cryingUrl, cryingDest)
    console.log('Downloaded Room 3 crying sound. Size:', fs.statSync(cryingDest).size)
  } catch (err) {
    console.error('Error downloading crying sound:', err)
  }

  console.log('Downloading footstep and creak samples from echo-horror repo...')
  const stepFiles = [
    'step_tile_0.mp3',
    'step_tile_1.mp3',
    'step_tile_2.mp3',
    'step_tile_3.mp3',
    'step_tile_4.mp3',
    'step_tile_5.mp3',
    'creak_0.mp3',
    'creak_1.mp3',
    'creak_2.mp3',
  ]

  for (const file of stepFiles) {
    const rawUrl = `https://raw.githubusercontent.com/tg-prplx/echo-horror/master/public/sfx/${file}`
    const dest = `public/audio/horror/steps/${file}`
    try {
      await download(rawUrl, dest)
      console.log(`Downloaded ${file}, size:`, fs.statSync(dest).size)
    } catch (e) {
      console.error(`Error downloading ${file}:`, e)
    }
  }
}

main().catch(console.error)

