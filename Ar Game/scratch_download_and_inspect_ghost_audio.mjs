import fs from 'fs'
import https from 'https'
import path from 'path'

const DEST_DIR = 'public/audio/horror'
fs.mkdirSync(DEST_DIR, { recursive: true })

const audioItems = [
  {
    event: 1,
    name: 'milestone_ghost_02_00_wail',
    title: 'Eerie Female Ghost Wail - Paranormal Sound Effect',
    pageUrl: 'https://alesiadavina.com/sound/eerie-female-ghost-wail-paranormal-sound-effect/',
    wavUrl: 'https://cdn.alesiadavina.com/wav/eerie-female-ghost-wail-paranormal-sound-effect-alesiadavina.wav',
    mp3Url: 'https://cdn.alesiadavina.com/mp3/eerie-female-ghost-wail-paranormal-sound-effect.mp3'
  },
  {
    event: 2,
    name: 'milestone_ghost_04_00_manifestation',
    title: 'Female Ghost Appearing Sound Effect, Ethereal Manifestation 1',
    pageUrl: 'https://alesiadavina.com/sound/female-ghost-appearing-sound-effect-1/',
    wavUrl: 'https://cdn.alesiadavina.com/wav/female-ghost-appearing-sound-effect-1-alesiadavina.wav',
    mp3Url: 'https://cdn.alesiadavina.com/mp3/female-ghost-appearing-sound-effect-1.mp3'
  },
  {
    event: 3,
    name: 'milestone_ghost_06_00_howl',
    title: 'Haunting Female Wail and Howl Horror Sound Effect',
    pageUrl: 'https://alesiadavina.com/sound/haunting-female-wail-howl-horror-sound-effect/',
    wavUrl: 'https://cdn.alesiadavina.com/wav/haunting-female-wail-howl-horror-sound-effect-alesiadavina.wav',
    mp3Url: 'https://cdn.alesiadavina.com/mp3/haunting-female-wail-howl-horror-sound-effect.mp3'
  },
  {
    event: 4,
    name: 'milestone_ghost_08_00_imploring',
    title: 'Female Ghost Seems to Let Out an Imploring Wail',
    pageUrl: 'https://alesiadavina.com/sound/female-ghost-seems-to-let-out-an-imploring-wail/',
    wavUrl: 'https://cdn.alesiadavina.com/wav/female-ghost-seems-to-let-out-an-imploring-wail-alesiadavina.wav',
    mp3Url: 'https://cdn.alesiadavina.com/mp3/female-ghost-seems-to-let-out-an-imploring-wail.mp3'
  },
  {
    event: 5,
    name: 'milestone_ghost_10_00_transition_scream',
    title: 'Horrified Female Suffering Sound Effect - Dark Scream',
    pageUrl: 'https://alesiadavina.com/sound/horrified-female-suffering-sound-effect-dark-scream/',
    wavUrl: 'https://cdn.alesiadavina.com/wav/horrified-female-suffering-sound-effect-dark-scream-alesiadavina.wav',
    mp3Url: 'https://cdn.alesiadavina.com/mp3/horrified-female-suffering-sound-effect-dark-scream.mp3'
  }
]

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest)
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return download(res.headers.location, dest).then(resolve).catch(reject)
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`))
      }
      res.pipe(file)
      file.on('finish', () => {
        file.close(() => {
          const stats = fs.statSync(dest)
          resolve(stats.size)
        })
      })
    }).on('error', (err) => {
      fs.unlink(dest, () => {})
      reject(err)
    })
  })
}

function parseWavHeader(buffer) {
  if (buffer.length < 44) return null
  const riff = buffer.toString('ascii', 0, 4)
  const wave = buffer.toString('ascii', 8, 12)
  if (riff !== 'RIFF' || wave !== 'WAVE') return null
  
  let offset = 12
  let fmtFound = false
  let channels = 1
  let sampleRate = 44100
  let byteRate = 0
  let bitsPerSample = 16
  let dataSize = 0

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4)
    const chunkSize = buffer.readUInt32LE(offset + 4)
    offset += 8
    if (chunkId === 'fmt ') {
      fmtFound = true
      channels = buffer.readUInt16LE(offset + 2)
      sampleRate = buffer.readUInt32LE(offset + 4)
      byteRate = buffer.readUInt32LE(offset + 8)
      bitsPerSample = buffer.readUInt16LE(offset + 14)
      offset += chunkSize
    } else if (chunkId === 'data') {
      dataSize = chunkSize
      break
    } else {
      offset += chunkSize
    }
  }

  const durationSec = byteRate > 0 ? (dataSize / byteRate) : (dataSize / (sampleRate * channels * (bitsPerSample / 8)))
  return { channels, sampleRate, bitsPerSample, dataSize, durationSec }
}

async function main() {
  console.log('Downloading 5 candidate female ghost audio WAV and MP3 files...')
  for (const item of audioItems) {
    const wavDest = path.join(DEST_DIR, `${item.name}.wav`)
    const mp3Dest = path.join(DEST_DIR, `${item.name}.mp3`)

    console.log(`\n--- Event ${item.event}: ${item.title} ---`)
    try {
      const wavSize = await download(item.wavUrl, wavDest)
      console.log(`✓ Downloaded WAV: ${wavDest} (${(wavSize / 1024).toFixed(1)} KB)`)
      const buf = fs.readFileSync(wavDest)
      const info = parseWavHeader(buf)
      if (info) {
        console.log(`  WAV Specs: ${info.channels}ch, ${info.sampleRate}Hz, ${info.bitsPerSample}bit, Duration: ${info.durationSec.toFixed(2)}s`)
      }
    } catch (e) {
      console.error(`✗ WAV download failed:`, e.message)
    }

    try {
      const mp3Size = await download(item.mp3Url, mp3Dest)
      console.log(`✓ Downloaded MP3 fallback: ${mp3Dest} (${(mp3Size / 1024).toFixed(1)} KB)`)
    } catch (e) {
      console.error(`✗ MP3 download failed:`, e.message)
    }
  }
}

main().catch(console.error)
