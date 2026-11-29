const mongoose = require("mongoose")
const Course = require("../models/Course")
const SubSection = require("../models/Subsection")
const Section = require("../models/Section")
const { answerDoubt } = require("../utils/rag/answer")
const { enqueueTranscription } = require("../utils/rag/ingest")

const MAX_QUESTION = 500
const MAX_HISTORY = 6
const MAX_HISTORY_CHARS = 1500

function cleanHistory(history) {
  if (!Array.isArray(history)) return []
  return history
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string"
    )
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_HISTORY_CHARS) }))
}

// POST /api/v1/course/askDoubt  (auth)
// Only students enrolled in the course (or its instructor) may ask.
exports.askDoubt = async (req, res) => {
  try {
    const { courseId, question, history } = req.body
    const userId = req.user.id

    if (
      !mongoose.isValidObjectId(courseId) ||
      typeof question !== "string" ||
      !question.trim()
    ) {
      return res
        .status(400)
        .json({ success: false, message: "courseId and question are required" })
    }
    if (question.length > MAX_QUESTION) {
      return res.status(400).json({
        success: false,
        message: `Question must be at most ${MAX_QUESTION} characters`,
      })
    }

    const course = await Course.findById(courseId).select("studentsEnroled instructor")
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" })
    }
    const isEnrolled = course.studentsEnroled.some((id) => id.toString() === userId)
    const isOwner = course.instructor.toString() === userId
    if (!isEnrolled && !isOwner) {
      return res
        .status(403)
        .json({ success: false, message: "Enroll in this course to ask doubts" })
    }

    const result = await answerDoubt({
      courseId: course._id,
      question: question.trim(),
      history: cleanHistory(history),
    })
    if (result.noTranscript) {
      return res.status(409).json({
        success: false,
        message:
          "Doubt solving is not ready for this course yet. Lecture transcripts are still being prepared.",
      })
    }
    return res.status(200).json({ success: true, ...result })
  } catch (error) {
    console.error("ASK_DOUBT ERROR:", error.message)
    return res.status(500).json({
      success: false,
      message: "Could not get an answer right now. Please try again.",
    })
  }
}

// POST /api/v1/course/retryTranscript  (instructor who owns the course)
exports.retryTranscript = async (req, res) => {
  try {
    const { subSectionId } = req.body
    if (!mongoose.isValidObjectId(subSectionId)) {
      return res
        .status(400)
        .json({ success: false, message: "subSectionId is required" })
    }
    const sections = await Section.find({ subSection: subSectionId }).select("_id")
    const course = await Course.findOne({
      courseContent: { $in: sections.map((s) => s._id) },
    }).select("instructor")
    if (!course || course.instructor.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: "Not allowed" })
    }
    const sub = await SubSection.findById(subSectionId).select("_id")
    if (!sub) {
      return res.status(404).json({ success: false, message: "Lecture not found" })
    }
    await enqueueTranscription(subSectionId)
    return res
      .status(200)
      .json({ success: true, message: "Transcription queued" })
  } catch (error) {
    console.error("RETRY_TRANSCRIPT ERROR:", error.message)
    return res
      .status(500)
      .json({ success: false, message: "Could not queue transcription" })
  }
}
