// Tiny in-memory per-user limiter (resets on restart; fine for a single instance).
const hits = new Map()

function perUserLimit({ max, windowMs }) {
  return (req, res, next) => {
    const key = req.user && req.user.id
    const now = Date.now()
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs)
    if (recent.length >= max) {
      return res.status(429).json({
        success: false,
        message: "You have asked a lot of questions. Please try again later.",
      })
    }
    recent.push(now)
    hits.set(key, recent)
    next()
  }
}

module.exports = { perUserLimit }
