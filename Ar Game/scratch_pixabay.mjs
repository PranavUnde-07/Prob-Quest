import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'

const PORT = 9745
const USER_DATA = 'd:\\Ar Game\\.chrome-pixabay-test'

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    `--remote-debugging-port=${PORT}`,
    '--headless=new',
    `--user-data-dir=${USER_DATA}`,
    '--no-sandbox',
    'about:blank',
  ])

  await sleep(2500)

  try {
    const list = await new Promise((resolve) => {
      http.get(`http://127.0.0.1:${PORT}/json/list`, (res) => {
        let d = ''
        res.on('data', c => d += c)
        res.on('end', () => resolve(JSON.parse(d)))
      })
    })

    const target = list.find((t) => t.type === 'page') || list[0]
    const ws = new globalThis.WebSocket(target.webSocketDebuggerUrl)

    let id = 1
    const pending = new Map()
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg.result)
        pending.delete(msg.id)
      }
    }
    await new Promise(r => { ws.onopen = r })

    function send(method, params = {}) {
      return new Promise((r) => {
        const msgId = id++
        pending.set(msgId, r)
        ws.send(JSON.stringify({ id: msgId, method, params }))
      })
    }

    await send('Page.enable')
    await send('Runtime.enable')

    console.log('Navigating to Pixabay page...')
    await send('Page.navigate', { url: 'https://pixabay.com/sound-effects/film-special-effects-creepy-distant-footsteps-482883/' })
    await sleep(4000)

    const title = await send('Runtime.evaluate', { expression: 'document.title', returnByValue: true })
    console.log('Page Title:', title.result.value)

    const audioSrc = await send('Runtime.evaluate', {
      expression: `(() => {
        const audios = Array.from(document.querySelectorAll('audio, source, a[href*=".mp3"]'));
        return audios.map(a => a.src || a.href);
      })()`,
      returnByValue: true
    })
    console.log('Audio sources:', audioSrc.result.value)

    const htmlSnippet = await send('Runtime.evaluate', {
      expression: 'document.body.innerText.substring(0, 300)',
      returnByValue: true
    })
    console.log('Body text:', htmlSnippet.result.value)
  } finally {
    chrome.kill('SIGKILL')
  }
}

main().catch(console.error)

