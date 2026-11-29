// Retry helper for free-tier APIs that rate limit (429) or hiccup (5xx).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function withRetry(fn, { retries = 4, baseMs = 2000 } = {}) {
  let attempt = 0
  for (;;) {
    try {
      return await fn()
    } catch (err) {
      const retryable = err.status === 429 || err.status >= 500 || err.retryable
      if (!retryable || attempt >= retries) throw err
      const wait = Math.min(err.retryAfterMs || baseMs * 2 ** attempt, 60000)
      attempt += 1
      await sleep(wait)
    }
  }
}

async function failFromResponse(res, label) {
  let detail = ""
  try {
    const body = await res.json()
    detail = body?.error?.message || JSON.stringify(body)
  } catch (_) {}
  const err = new Error(`${label} failed (${res.status}): ${detail}`)
  err.status = res.status
  const ra = Number(res.headers.get("retry-after"))
  if (ra) err.retryAfterMs = ra * 1000
  throw err
}

module.exports = { withRetry, failFromResponse, sleep }
