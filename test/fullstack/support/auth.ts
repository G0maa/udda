import type { BrowserContext, Page } from '@playwright/test'
import { BASE_URL } from './env'

export async function testLogin(context: BrowserContext, user: { sub: string, email: string }): Promise<void> {
  const response = await context.request.post('/auth/test-login', { data: user }) // the config's baseURL
  if (response.status() !== 204) throw new Error(`test-login → ${response.status()}`)
}

// Zitadel's hosted login, as in scripts/m5/spa-browser.mjs.
export async function zitadelLogin(page: Page, base = BASE_URL): Promise<void> {
  for (let attempt = 0; attempt < 8 && !page.url().startsWith(base); attempt++) {
    const loginName = page.getByRole('textbox', { name: 'Login Name' })
    const password = page.getByRole('textbox', { name: 'Password' })
    const skip = page.getByRole('button', { name: 'Skip' })
    const account = page.getByText('admin@udda.local').first()

    if (await loginName.isVisible().catch(() => false)) {
      await loginName.fill('admin@udda.local')
      await page.getByRole('button', { name: 'Next' }).click()
    }
    else if (await password.isVisible().catch(() => false)) {
      await password.fill('Password1!')
      await page.getByRole('button', { name: 'Next' }).click()
    }
    else if (await skip.isVisible().catch(() => false)) {
      await skip.click()
    }
    else if (await account.isVisible().catch(() => false)) {
      await account.click()
    }
    await page.waitForLoadState('networkidle')
  }
}
