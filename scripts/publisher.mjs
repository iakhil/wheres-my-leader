import { setTimeout as sleep } from 'node:timers/promises'

const temporary = new Set([408, 429, 500, 502, 503, 504])
export async function fetchPage(url, options, request = fetch, wait = sleep) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let response
    try {
      response = await request(url, { ...options, signal: AbortSignal.timeout(18000) })
    } catch (error) {
      // Avoid retrying redirect refusals, certificate failures, or permanent DNS errors.
      if (attempt || !['ECONNRESET', 'EAI_AGAIN', 'UND_ERR_SOCKET'].includes(error.cause?.code)) throw error
      await wait(1000)
      continue
    }
    if (response.url && new URL(response.url).origin !== new URL(url).origin) {
      await response.body?.cancel()
      throw Error('Unexpected publisher redirect')
    }
    if (response.ok) return response
    await response.body?.cancel()
    const retry = response.headers.get('retry-after')
    const delay =
      retry === null ? 1500 : /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()
    if (attempt || !temporary.has(response.status) || !Number.isFinite(delay) || delay > 5000)
      throw Error('HTTP ' + response.status)
    await wait(Math.max(1000, delay))
  }
}
