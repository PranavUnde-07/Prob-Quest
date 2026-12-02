import { spawn } from 'child_process'
import http from 'http'

console.log('Testing Vite preview server...')

const vite = spawn('npx', ['vite', 'preview', '--port', '4173'], {
  cwd: './Ar Game',
  stdio: 'pipe',
  shell: true,
})

vite.stdout.on('data', (d) => console.log('Vite stdout:', d.toString().trim()))
vite.stderr.on('data', (d) => console.log('Vite stderr:', d.toString().trim()))

setTimeout(() => {
  http.get('http://localhost:4173', (res) => {
    console.log('Vite preview HTTP status:', res.statusCode)
    vite.kill()
    process.exit(res.statusCode === 200 ? 0 : 1)
  }).on('error', (err) => {
    console.error('HTTP get error:', err.message)
    vite.kill()
    process.exit(1)
  })
}, 2000)
