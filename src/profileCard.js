// Draws the profile card. The preview and the exported image are the same canvas.
import { STATE, BIASES, PATTERNS } from './profileModel.js'

export const CARD_W = 1080
export const CARD_H = 1500
const SERIF = "'Playfair Display', Georgia, serif"
const SANS = "'DM Sans', system-ui, sans-serif"
const PAD = 72

export const cardFonts = () =>
  Promise.allSettled([`400 60px ${SERIF}`, `400 26px ${SANS}`, `500 26px ${SANS}`].map((f) => document.fonts.load(f)))

export function drawCard(canvas, profile) {
  canvas.width = CARD_W
  canvas.height = CARD_H
  const c = canvas.getContext('2d')
  const accent = PATTERNS[profile.pattern.id].color
  const right = CARD_W - PAD

  const write = (text, x, y, { size = 26, color = '#cbd5e1', font = SANS, weight = 400, align = 'left', max } = {}) => {
    c.fillStyle = color
    c.textAlign = align
    c.font = `${weight} ${size}px ${font}`
    while (max && size > 20 && c.measureText(text).width > max) c.font = `${weight} ${--size}px ${font}`
    c.fillText(text, x, y, max)
  }
  const wrap = (text, x, y, max, lead, opts) => {
    c.font = `400 ${opts.size}px ${SANS}`
    let line = ''
    for (const word of text.split(' ')) {
      if (line && c.measureText(`${line} ${word}`).width > max) {
        write(line, x, y, opts)
        c.font = `400 ${opts.size}px ${SANS}`
        y += lead
        line = word
      } else line = line ? `${line} ${word}` : word
    }
    write(line, x, y, opts)
  }
  const bar = (x, y, w, h, color) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, w, h, h / 2)
    c.fill()
  }

  const bg = c.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, '#0d1f2d')
  bg.addColorStop(1, '#060d14')
  c.fillStyle = bg
  c.fillRect(0, 0, CARD_W, CARD_H)
  c.fillStyle = accent
  c.fillRect(0, 0, CARD_W, 10)

  const day = new Date(profile.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  write('Neurochemistry Profile', PAD, 92, { color: '#34d399', weight: 500 })
  write(day, right, 92, { color: '#94a3b8', align: 'right' })
  write(profile.name, PAD, 172, { size: 62, color: '#f0fdf4', font: SERIF, max: right - PAD })
  write(profile.pattern.label, PAD, 246, { size: 38, color: accent, weight: 500 })
  wrap(profile.pattern.text, PAD, 292, right - PAD, 36, { size: 26, color: '#cbd5e1' })

  write('How I feel', PAD, 404, { size: 32, color: '#f0fdf4', font: SERIF })
  STATE.forEach((s, i) => {
    const y = 452 + i * 52
    const v = profile.state[s.key]
    write(s.label, PAD, y + 9, { weight: 500 })
    write(s.science, 250, y + 8, { size: 22, color: '#94a3b8' })
    bar(450, y - 7, 460, 14, '#1e3a4a')
    if (v > 0) bar(450, y - 7, Math.max(14, 4.6 * v), 14, s.color)
    write(String(v), right, y + 9, { align: 'right' })
  })

  write('How that may tilt my decisions', PAD, 912, { size: 32, color: '#f0fdf4', font: SERIF })
  const mid = 660
  const half = 140
  BIASES.forEach((b, i) => {
    const y = 964 + i * 52
    const v = profile.biases[b.key]
    write(b.label, PAD, y + 9, { weight: 500 })
    write(b.lo, mid - half - 18, y + 8, { size: 21, align: 'right', color: v < -9 ? '#f0fdf4' : '#7c8da3' })
    write(b.hi, mid + half + 18, y + 8, { size: 21, color: v > 9 ? '#f0fdf4' : '#7c8da3' })
    bar(mid - half, y - 7, half * 2, 14, '#1e3a4a')
    const w = (Math.abs(v) / 100) * half
    c.fillStyle = accent
    c.fillRect(v < 0 ? mid - w : mid, y - 7, w, 14)
    c.fillStyle = '#94a3b8'
    c.fillRect(mid - 1.5, y - 14, 3, 28)
  })

  write('Based on my own check-in, not a lab test. It describes tendencies, not destiny.', PAD, 1424, { size: 22, color: '#94a3b8' })
  write('This image carries its data. Upload the original file, not a screenshot.', PAD, 1456, { size: 22, color: '#94a3b8' })
}
