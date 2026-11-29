// Groups timestamped transcript segments into chunks of roughly
// `maxChars` characters, carrying the last segment over into the next
// chunk so an answer is not cut off at a boundary.
function chunkSegments(segments, { maxChars = 1200 } = {}) {
  const clean = (segments || [])
    .map((s) => ({
      start: Number(s.start),
      end: Number(s.end),
      text: String(s.text || "").trim(),
    }))
    .filter((s) => s.text && Number.isFinite(s.start) && Number.isFinite(s.end))

  const chunks = []
  let current = []
  let length = 0

  const flush = () => {
    if (!current.length) return
    chunks.push({
      text: current.map((s) => s.text).join(" "),
      startSec: current[0].start,
      endSec: current[current.length - 1].end,
    })
  }

  for (const seg of clean) {
    if (length + seg.text.length > maxChars && current.length) {
      flush()
      const last = current[current.length - 1]
      current = [last]
      length = last.text.length
    }
    current.push(seg)
    length += seg.text.length + 1
  }
  // Skip a trailing chunk that only repeats the overlap segment
  if (current.length > 1 || chunks.length === 0) flush()
  return chunks
}

module.exports = { chunkSegments }
