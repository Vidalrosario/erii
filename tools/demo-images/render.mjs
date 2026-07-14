import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const OUT = '/home/user/erii/apps/control-center/public/demo'
const DIRS = { p: 'products', c: 'collections', a: 'avatars', e: 'editorial' }
for (const d of Object.values(DIRS)) mkdirSync(`${OUT}/${d}`, { recursive: true })

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell', args: ['--no-sandbox'] })
const page = await (await browser.newContext({ viewport: { width: 1700, height: 1800 } })).newPage()
await page.goto('file:///tmp/claude-0/-home-user-erii/462c0f51-4834-52cd-a897-093582f80982/scratchpad/gen-images/generator.html')
await page.waitForFunction('window.__READY')
await page.waitForTimeout(300)

const ids = await page.$$eval('.shot', (els) => els.map((e) => e.id))
for (const id of ids) {
  const dir = DIRS[id[0]]
  const el = page.locator(`#${id}`)
  await el.scrollIntoViewIfNeeded()
  await el.screenshot({ path: `${OUT}/${dir}/${id}.jpg`, type: 'jpeg', quality: 78 })
  console.log(`${dir}/${id}.jpg`)
}
await browser.close()
