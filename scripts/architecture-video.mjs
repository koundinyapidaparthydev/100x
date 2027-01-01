// Renders the narrated design video from HLD.md and LLD.md. Needs ffmpeg and a Sarvam AI key.
// Usage: SARVAM_API_KEY=... node scripts/architecture-video.mjs <narration.json> <output-name>
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const [config, output] = process.argv.slice(2)
const key = process.env.SARVAM_API_KEY
if (!key) throw Error('Set SARVAM_API_KEY.')
const { voice, spoken = {}, brand, accent, mermaid: library, sources, slides } = JSON.parse(readFileSync(config, 'utf8'))
// `spoken` respells words for the voice only, so captions keep the written form.
async function speak(text) {
  const say = Object.entries(spoken).reduce((all, [from, to]) => all.replaceAll(from, to), text)
  const response = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'api-subscription-key': key }, signal: AbortSignal.timeout(90000),
    body: JSON.stringify({ text: say, target_language_code: 'en-IN', speaker: voice, model: 'bulbul:v3', speech_sample_rate: 48000 }),
  })
  if (!response.ok) throw Error(`Sarvam ${response.status}: ${(await response.text()).slice(0, 300)}`)
  return Buffer.from((await response.json()).audios[0], 'base64')
}
const diagrams = new Map()
for (const file of sources) {
  for (const [, title, code] of readFileSync(file, 'utf8').matchAll(/^## (.+)\n(?:(?!^## )[\s\S])*?```mermaid\n([\s\S]*?)```/gm)) diagrams.set(title.trim(), code)
}

const work = mkdtempSync(join(tmpdir(), 'arch-video-'))
const run = (command, args) => execFileSync(command, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString()
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })
const stamp = seconds => new Date(seconds * 1000).toISOString().slice(11, 23)
const captions = ['WEBVTT', '']
const parts = []
let clock = 0

for (const [index, slide] of slides.entries()) {
  const code = slide.diagram && diagrams.get(slide.diagram)
  if (slide.diagram && !code) throw Error(`No diagram titled "${slide.diagram}"`)
  await page.setContent(`<!doctype html><style>
    body{margin:0;width:1280px;height:720px;display:flex;flex-direction:column;background:#fbfaf6;color:#1e1e1e;font:18px system-ui,sans-serif;overflow:hidden}
    header{display:flex;justify-content:space-between;padding:18px 40px;background:#1e1e1e;color:#fff;border-bottom:6px solid ${accent}}
    h1{margin:0;font-size:28px} header span{color:#ddd;align-self:center}
    main{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:24px 40px}
    main svg{width:1200px!important;max-width:none!important;height:590px!important}
    h2{font-size:58px;line-height:1.15;max-width:900px;text-align:center}
  </style><header><h1></h1><span></span></header><main></main>`)
  await page.addScriptTag({ path: resolve(library) })
  await page.evaluate(async ({ slide, code, brand, count, accent }) => {
    document.querySelector('h1').textContent = slide.title
    document.querySelector('header span').textContent = `${brand} · ${count}`
    const main = document.querySelector('main')
    if (!code) { const text = document.createElement('h2'); text.textContent = slide.heading; main.append(text); return }
    window.mermaid.initialize({ startOnLoad: false, theme: 'base', themeVariables: { fontSize: '17px', primaryColor: '#fff', primaryBorderColor: '#1e1e1e', primaryTextColor: '#1e1e1e', lineColor: accent, actorBkg: '#fff' } })
    main.innerHTML = (await window.mermaid.render('drawing', code)).svg
  }, { slide, code, brand, accent, count: `${index + 1}/${slides.length}` })
  const image = join(work, `${index}.png`), audio = join(work, `${index}.wav`), part = join(work, `${index}.mp4`)
  await page.screenshot({ path: image })
  writeFileSync(audio, await speak(slide.say))
  const seconds = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio])) + 0.7
  run('ffmpeg', ['-y', '-loop', '1', '-framerate', '25', '-i', image, '-i', audio, '-af', 'apad', '-t', String(seconds),
    '-c:v', 'libx264', '-tune', 'stillimage', '-pix_fmt', 'yuv420p', '-vf', 'scale=1280:720', '-c:a', 'aac', '-ar', '44100', '-ac', '1', '-b:a', '96k', part])
  // One caption per sentence, timed by its share of the narration.
  const sentences = slide.say.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [slide.say]
  let at = clock
  for (const sentence of sentences) {
    const length = (seconds - 0.7) * sentence.length / sentences.join('').length
    captions.push(`${stamp(at)} --> ${stamp(at + length)}`, sentence.trim(), '')
    at += length
  }
  clock += seconds
  parts.push(`file '${part}'`)
  if (index === 0) run('ffmpeg', ['-y', '-i', image, '-vf', 'scale=1280:720', '-q:v', '4', `${output}.jpg`])
}
await browser.close()
writeFileSync(join(work, 'list.txt'), parts.join('\n'))
run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', join(work, 'list.txt'), '-c', 'copy', '-movflags', '+faststart', `${output}.mp4`])
run('ffmpeg', ['-y', '-i', `${output}.mp4`, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '40', '-c:a', 'libopus', '-b:a', '48k', `${output}.webm`])
writeFileSync(`${output}.vtt`, captions.join('\n'))
console.log(`${slides.length} slides, ${Math.round(clock)} seconds`)
