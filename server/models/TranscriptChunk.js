const mongoose = require("mongoose")

// One searchable piece of a lecture transcript, with its embedding vector.
const transcriptChunkSchema = new mongoose.Schema({
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
    required: true,
    index: true,
  },
  subSectionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "SubSection",
    required: true,
    index: true,
  },
  text: { type: String, required: true },
  startSec: { type: Number, required: true },
  endSec: { type: Number, required: true },
  // Normalised embedding; excluded from queries unless asked for explicitly.
  embedding: { type: [Number], select: false, required: true },
})

module.exports = mongoose.model("TranscriptChunk", transcriptChunkSchema)
