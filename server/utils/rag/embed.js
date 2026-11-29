const { withRetry, failFromResponse } = require("./http")

const DIMENSIONS = 768
const BATCH = 50

function normalise(values) {
  const norm = Math.sqrt(values.reduce((s, v) => s + v * v, 0)) || 1
  return values.map((v) => v / norm)
}

async function embedTexts(texts, taskType) {
  const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001"
  const out = []
  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH)
    const data = await withRetry(async () => {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": process.env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            requests: batch.map((text) => ({
              model: `models/${model}`,
              content: { parts: [{ text }] },
              taskType,
              outputDimensionality: DIMENSIONS,
            })),
          }),
        }
      )
      if (!res.ok) await failFromResponse(res, "Gemini embedding")
      return res.json()
    })
    for (const e of data.embeddings) out.push(normalise(e.values))
  }
  return out
}

const embedDocuments = (texts) => embedTexts(texts, "RETRIEVAL_DOCUMENT")
const embedQuery = async (text) => (await embedTexts([text], "RETRIEVAL_QUERY"))[0]

module.exports = { embedDocuments, embedQuery }
