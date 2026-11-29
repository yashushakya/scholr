const { withRetry, failFromResponse } = require("./http")

const SEGMENT_SECONDS = 600

// Cloudinary can return the audio track of a video when the URL ends in .mp3,
// and can cut it with so_ (start offset) / du_ (duration).
function audioUrl(videoUrl, startSec, durationSec) {
  const mp3 = videoUrl.replace(/\.[a-z0-9]+(\?.*)?$/i, ".mp3")
  return mp3.replace(
    "/upload/",
    `/upload/so_${Math.floor(startSec)},du_${Math.ceil(durationSec)}/`
  )
}

async function downloadAudio(url) {
  const res = await fetch(url)
  if (!res.ok) {
    const err = new Error(`Audio download failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return Buffer.from(await res.arrayBuffer())
}

async function transcribeBuffer(buffer, filename) {
  return withRetry(async () => {
    const form = new FormData()
    form.append("file", new Blob([buffer], { type: "audio/mpeg" }), filename)
    form.append(
      "model",
      process.env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo"
    )
    form.append("response_format", "verbose_json")
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: form,
    })
    if (!res.ok) await failFromResponse(res, "Groq transcription")
    return res.json()
  })
}

// Returns [{ start, end, text }] with times relative to the whole video.
async function transcribeVideo(videoUrl, totalSeconds) {
  const total = Math.max(Number(totalSeconds) || SEGMENT_SECONDS, 1)
  const segments = []
  for (let offset = 0; offset < total; offset += SEGMENT_SECONDS) {
    const length = Math.min(SEGMENT_SECONDS, total - offset)
    const audio = await downloadAudio(audioUrl(videoUrl, offset, length))
    const result = await transcribeBuffer(audio, `part-${offset}.mp3`)
    for (const s of result.segments || []) {
      segments.push({
        start: offset + s.start,
        end: offset + s.end,
        text: s.text,
      })
    }
  }
  return segments
}

module.exports = { transcribeVideo, audioUrl }
