import { expect, test } from '@playwright/test'

for (const path of ['/', '/page-2']) {
  test(`keeps Open Graph and omits Twitter metadata on ${path}`, async ({ page }) => {
    const response = await page.goto(`http://localhost:3000${path}`)

    expect(response?.ok()).toBeTruthy()
    await expect(page.locator('head meta[property^="og:"]')).not.toHaveCount(0)
    await expect(page.locator('head meta[name^="twitter:"]')).toHaveCount(0)
    await expect(page.locator('head meta[property="og:title"]')).toHaveCount(1)
  })
}
