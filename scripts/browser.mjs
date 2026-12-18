import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const target = process.argv[2] ?? pathToFileURL('dist/Vyapaar Empire.html').href
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 760 },
    reducedMotion: target.startsWith('file:') ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (target.startsWith('file:')) await page.context().setOffline(true)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('vyapaar.local.v1')))
  const stage = page.locator('.stage')
  await page.goto(target)
  await button('Roll dice').waitFor()
  assert.equal(await page.locator('.tile').count(), 40)
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [980, 800],
    [768, 1024],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    assert.ok(await button('Roll dice').isVisible())
    if (process.env.SCREENSHOTS)
      await page.screenshot({ path: '/tmp/metro' + width + '.png', fullPage: true })
  }
  await click('How to play')
  await click('Close')
  await button('All spaces').first().click()
  await page
    .getByRole('button', { name: /Guwahati/ })
    .last()
    .click()
  await page.getByText('Rent schedule').waitFor()
  await click('Back')
  await click('Close')
  await click('New game')
  await click('2 players')
  await click('Sprint')
  await page.getByLabel('Player 2 control').selectOption('Human')
  await click('Start game')
  await click('Roll dice')
  const first = await saved()
  assert.equal(first.rolls, 1)
  assert.equal(first.players[1].bot, false)
  await page.reload()
  await stage.locator('button').first().waitFor()
  assert.deepEqual(await saved(), first)
  console.log('Mobile setup, space inspection and exact mid-turn restore passed.')
  await click('New game')
  await page.getByLabel('Player 2 control').selectOption('Bot')
  await click('Start game')
  await click('Normal speed')
  let auction = false
  for (let i = 0; i < 120; i++) {
    const state = await saved()
    if (state.phase === 'won') break
    const decision = stage.locator('button').first()
    await decision.waitFor()
    const actions = await stage.locator('button').allTextContents()
    if (actions.includes('Play again')) break
    if (!auction && actions.includes('Auction')) {
      await click('Auction')
      auction = true
    } else if (actions.includes('Pass')) await click('Pass')
    else {
      if (process.env.DEBUG_UI) console.log(actions, await decision.boundingBox())
      try {
        await decision.click()
      } catch (error) {
        console.log(await stage.innerText())
        for (let j = 0; j < 4; j++) console.log(await decision.boundingBox())
        await page.screenshot({ path: '/tmp/metro-issue.png', fullPage: true })
        throw error
      }
    }
  }
  const final = await saved()
  assert.equal(final.phase, 'won')
  assert.ok(final.winner >= 0)
  assert.equal(final.round, 8)
  await click('Play again')
  await click('Start game')
  assert.equal((await saved()).rolls, 0)
  assert.deepEqual(errors, [])
  console.log(
    target,
    'Sprint completed in Chrome. Winner:',
    final.players[final.winner].name,
    '· Rolls:',
    final.rolls,
    '· Rematch passed.',
  )
} finally {
  await browser.close()
}
