const mongoose = require("mongoose");

const SubSectionSchema = new mongoose.Schema({
	title: { type: String },
	timeDuration: { type: String },
	description: { type: String },
	videoUrl: { type: String },
	// State of the transcript used for AI doubt solving
	transcriptStatus: {
		type: String,
		enum: ["none", "pending", "transcribing", "embedding", "ready", "failed"],
		default: "none",
	},
	transcriptError: { type: String },
});

module.exports = mongoose.model("SubSection", SubSectionSchema);
