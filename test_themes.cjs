const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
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
      if (!/^(desktop-extra|extra-library|extra-scenes|extra-motion|extra-aurora|extra-draw|extra-(?:art|still)-[a-z0-9-]+)\.(js|css|svg)$/.test(file)) return route.abort()
      return route.fulfill({ path: path.join(process.cwd(), process.env.EXTRA_ASSETS || 'dist', file) })
    })
    page.setDefaultTimeout(3000)
    await page.goto('http://test.local/')
    await page.click('#extra-toggle')
    await page.waitForTimeout(300)
    const count = () => page.locator('[data-scene]').count()
    assert.equal(await count(), 146)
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

    assert.deepEqual(info, [60, []])
    await select('off')
    assert.equal(await page.locator('[data-extra-palette],[data-extra-theme]').count(), 0)
    assert.equal(errors.length, 0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await select('cde-cachyos')
    assert(await page.locator('[data-motion]').isHidden())
    assert(await page.locator('[name=speed]').isDisabled())
    await page.click('[data-reset]')
    assert.equal(await page.textContent('#extra-panel strong'), 'Northern lights')
    console.log('All 146 theme choices passed in both modes')
  } finally {
    await browser.close()
  }
})()
