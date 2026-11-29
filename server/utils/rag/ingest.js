const Course = require("../../models/Course")
const Section = require("../../models/Section")
const SubSection = require("../../models/Subsection")
const TranscriptChunk = require("../../models/TranscriptChunk")
const { transcribeVideo } = require("./transcribe")
const { chunkSegments } = require("./chunker")
const { embedDocuments } = require("./embed")

// Jobs run one at a time so free-tier rate limits are respected.
// State lives in SubSection.transcriptStatus, so a restart can resume (requeueStuck).
let queue = Promise.resolve()
const queued = new Set()

async function courseOf(subSectionId) {
  const sections = await Section.find({ subSection: subSectionId }).select("_id")
  return Course.findOne({
    courseContent: { $in: sections.map((s) => s._id) },
  }).select("_id")
}

async function processSubSection(subSectionId) {
  const sub = await SubSection.findById(subSectionId)
  if (!sub || !sub.videoUrl) return
  try {
    sub.transcriptStatus = "transcribing"
    sub.transcriptError = undefined
    await sub.save()

    const course = await courseOf(sub._id)
    if (!course) throw new Error("Lecture does not belong to a course")

    const segments = await transcribeVideo(sub.videoUrl, sub.timeDuration)
    const chunks = chunkSegments(segments)
    if (!chunks.length) throw new Error("No speech found in the video")

    await SubSection.updateOne({ _id: sub._id }, { transcriptStatus: "embedding" })
    const vectors = await embedDocuments(chunks.map((c) => c.text))

    // Replace any older chunks (re-upload / retry) only once the new ones are ready
    await TranscriptChunk.deleteMany({ subSectionId: sub._id })
    await TranscriptChunk.insertMany(
      chunks.map((c, i) => ({
        courseId: course._id,
        subSectionId: sub._id,
        text: c.text,
        startSec: c.startSec,
        endSec: c.endSec,
        embedding: vectors[i],
      }))
    )
    await SubSection.updateOne({ _id: sub._id }, { transcriptStatus: "ready" })
  } catch (err) {
    console.error("TRANSCRIPT ERROR:", String(subSectionId), err.message)
    await SubSection.updateOne(
      { _id: subSectionId },
      {
        transcriptStatus: "failed",
        transcriptError: String(err.message).slice(0, 300),
      }
    )
  }
}

// Safe to call without keys configured: marks the lecture failed with a clear reason.
async function enqueueTranscription(subSectionId) {
  const id = String(subSectionId)
  if (queued.has(id)) return
  if (!process.env.GROQ_API_KEY || !process.env.GEMINI_API_KEY) {
    await SubSection.updateOne(
      { _id: id },
      {
        transcriptStatus: "failed",
        transcriptError: "GROQ_API_KEY and GEMINI_API_KEY must be set on the server",
      }
    )
    return
  }
  queued.add(id)
  await SubSection.updateOne(
    { _id: id },
    { transcriptStatus: "pending", transcriptError: undefined }
  )
  queue = queue
    .then(() => processSubSection(id))
    .catch(() => {})
    .finally(() => queued.delete(id))
}

// After a restart, pick up lectures that were mid-way through.
async function requeueStuck() {
  const stuck = await SubSection.find({
    transcriptStatus: { $in: ["pending", "transcribing", "embedding"] },
  }).select("_id")
  for (const s of stuck) await enqueueTranscription(s._id)
}

async function deleteChunksForSubSections(ids) {
  if (ids && ids.length) {
    await TranscriptChunk.deleteMany({ subSectionId: { $in: ids } })
  }
}

async function deleteChunksForCourse(courseId) {
  await TranscriptChunk.deleteMany({ courseId })
}

module.exports = {
  enqueueTranscription,
  requeueStuck,
  deleteChunksForSubSections,
  deleteChunksForCourse,
}
