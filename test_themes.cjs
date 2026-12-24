const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const {fixture} = require('./test_render.cjs')

async function checkHex(browser) {
  const {page,errors}=await fixture(browser,process.env.EXTRA_ASSETS || 'dist',{scene:'hex-bloom',renderer:'gpu'})
  const pixels=()=>page.evaluate(()=>stage.querySelector('canvas').toDataURL())
  await page.waitForFunction(()=>framesPainted>2)
  const moving=await pixels()
  await page.waitForTimeout(250)
  assert(await pixels() !== moving,'Hex Bloom did not animate')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForFunction(()=>document.querySelector('[data-motion]').hidden)
  const paused=await pixels()
  await page.waitForTimeout(250)
  assert(await pixels() === paused,'Hex Bloom ignored reduced motion')
  await page.click('#extra-toggle')
  await page.fill('[type=search]','Hex Bloom')
  assert.equal(await page.locator('[data-scene="hex-bloom"] canvas').count(),1)
  assert(await page.locator('[name=renderer]').isHidden())
  const blend=()=>page.locator('#extra-stage').evaluate(el=>getComputedStyle(el).mixBlendMode)
  await page.evaluate(()=>document.documentElement.removeAttribute('data-theme'))
  assert.equal(await blend(),'lighten')
  await page.evaluate(()=>document.documentElement.dataset.theme='light')
  assert.equal(await blend(),'darken')
  await page.waitForFunction(()=>stage.querySelector('canvas').getContext('2d').getImageData(0,0,1,1).data[0]>200)
  await page.selectOption('[name=background]','off')
  assert(await page.locator('#extra-stage').isHidden())
  assert.deepEqual(errors,[])
  await page.close()
}

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    await checkHex(browser)
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
    const errors = []
    page.on('pageerror', (e) => {
      console.error(e)
      errors.push(e)
    })
    await page.route('http://test.local/**', (route) => {
      const file = path.basename(route.request().url())
      if (file === 'test.local')
        return route.fulfill({
          contentType: 'text/html',
          body: '<html data-theme="dark"><body style="background:#19191b"><div id="root"></div><script type="module" src="/assets/desktop-extra.js"></script></body></html>',
        })
      if (!/^(desktop-extra|extra-[a-z0-9-]+)\.(js|css|svg|webp)$/.test(file)) return route.abort()
      return route.fulfill({ path: path.join(process.cwd(), process.env.EXTRA_ASSETS || 'dist', file) })
    })
    page.setDefaultTimeout(3000)
    await page.goto('http://test.local/')
    await page.click('#extra-toggle')
    await page.waitForTimeout(300)
    const count = () => page.locator('[data-scene]').count()
    assert.equal(await count(), 156)
    const select = (id) => page.click('[data-scene="' + id + '"]')
    await select('cde-honu-lagoon')
    await page.waitForTimeout(500)
    await page.click('[data-save]')
    await page.selectOption('[aria-label="Collection"]', 'saved')
    assert.equal(await count(), 1)
    await page.fill('[type=search]', 'none!')
    assert.equal(await count(), 0)
    await page.keyboard.press('Escape')
    await page.reload()
    await page.click('#extra-toggle')
    assert.equal(await page.textContent('#extra-panel strong'), 'Honu Lagoon')
    await page.selectOption('[aria-label="Collection"]', 'saved')
    assert.equal(await count(), 1)
    await page.selectOption('[aria-label="Collection"]', 'linux')
    await select('cde-cachyos')
    await page.waitForTimeout(250)
    await page.selectOption('[aria-label="Collection"]', 'community')
    await select('cde-cherry-blossom')
    await page.selectOption('[name=background]', 'cde-snow-pines')
    await page.click('[data-motion]')
    await page.waitForTimeout(250)
    const snap = () => page.locator('.extra-preview').screenshot()
    const a = await snap()
    await page.waitForTimeout(300)
    assert(a.equals(await snap()), 'not paused')
    await page.click('[data-motion]')
    await page.waitForTimeout(400)
    assert(!a.equals(await snap()), 'not moving')
    await page.setViewportSize({ width: 360, height: 680 })
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light'
    })
    await page.waitForTimeout(150)
    assert(
      await page.evaluate(
        () =>
          document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth + 1,
      ),
    )
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.evaluate(() => (document.documentElement.style.fontSize = '20px'))
    assert(
      await page.evaluate(
        () =>
          document.querySelector('.extra-scenes').scrollHeight >
          document.querySelector('.extra-scenes').clientHeight,
      ),
    )
    await page.selectOption('[aria-label="Collection"]', '')
    const info = await page.evaluate(async () => {
      const { themes, svgFor, animated } = await import('/assets/extra-scenes.js')
      const failure = []
      for (const mode of ['dark', 'light']) {
        document.documentElement.dataset.theme = mode
        await new Promise((r) => requestAnimationFrame(r))
        for (const id of Object.keys(themes)) {
          const svg = await svgFor(id, mode)
          if (svg) {
            const node = document.createElement('div')
            document.body.append(node)
            const root = node.attachShadow({ mode: 'open' })
            root.innerHTML = svg
            if (!root.getAnimations().length) failure.push(id + '-' + mode)
            node.remove()
          }
          document.querySelector('[data-scene="' + id + '"]').click()
          if (document.querySelector('#extra-panel strong').textContent !== themes[id].name) throw Error(id)
        }
      }
      return [Object.keys(themes).filter(animated).length, failure]
    })

    assert.deepEqual(info, [70, []])
    await select('off')
    assert.equal(await page.locator('[data-extra-palette],[data-extra-theme]').count(), 0)
    assert.equal(errors.length, 0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await select('cde-cachyos')
    assert(await page.locator('[data-motion]').isHidden())
    assert(await page.locator('[name=speed]').isDisabled())
    await page.click('[data-reset]')
    assert.equal(await page.textContent('#extra-panel strong'), 'Northern lights')
    console.log('All 156 theme choices passed in both modes')
  } finally {
    await browser.close()
  }
})()
