import { expect, test } from './test'

// The fake backend's own guard: what it must refuse so that no test can quietly
// reach a real server.
test.describe('fake backend guard', () => {
  test('an API call to another host fails the test', async ({ page, backend }) => {
    await page.goto('/')
    const outcome = await page.evaluate(async () => {
      try {
        await fetch('https://wrong-host.example/api/staff/orders/')
        return 'answered'
      } catch {
        return 'refused'
      }
    })

    expect(outcome).toBe('refused')
    // Taken here so the guard in e2e/test.ts does not fail this test on purpose.
    expect(backend.takeUnexpected()).toEqual([
      'request to another host: GET https://wrong-host.example/api/staff/orders/',
    ])
    expect(backend.requests).toEqual([])
  })
})
