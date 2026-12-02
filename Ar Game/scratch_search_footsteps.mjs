import https from 'https'

function searchAlesia(query) {
  return new Promise((resolve, reject) => {
    https.get(`https://alesiadavina.com/?s=${encodeURIComponent(query)}`, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => {
        const matches = data.match(/https?:\/\/alesiadavina\.com\/sound\/[^\s"'<>]+/gi) || []
        resolve([...new Set(matches)])
      })
    }).on('error', reject)
  })
}

async function main() {
  const results = await searchAlesia('footsteps')
  console.log('Footstep results on Alesia:', results)
  const results2 = await searchAlesia('steps')
  console.log('Steps results on Alesia:', results2)
  const results3 = await searchAlesia('walk')
  console.log('Walk results on Alesia:', results3)
}

main().catch(console.error)

