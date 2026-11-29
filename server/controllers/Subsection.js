// Import necessary modules
const Section = require("../models/Section")
const SubSection = require("../models/Subsection")
const cloudinary = require("cloudinary").v2
const { uploadImageToCloudinary } = require("../utils/imageUploader")

// Vercel rejects request bodies over ~4.5 MB, so lecture videos are uploaded
// by the browser straight to Cloudinary using a signature from this endpoint,
// and only the resulting URL is sent to addSubSection / updateSubSection.
exports.getVideoUploadSignature = (req, res) => {
  try {
    const timestamp = Math.round(Date.now() / 1000)
    const folder = process.env.FOLDER_NAME
    const paramsToSign = { timestamp, ...(folder ? { folder } : {}) }
    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.API_SECRET
    )
    return res.status(200).json({
      success: true,
      data: {
        signature,
        timestamp,
        folder,
        apiKey: process.env.API_KEY,
        cloudName: process.env.CLOUD_NAME,
      },
    })
  } catch (error) {
    console.error("Error creating upload signature:", error)
    return res
      .status(500)
      .json({ success: false, message: "Could not prepare video upload" })
  }
}

// Only accept video URLs hosted in this project's Cloudinary account.
const isOwnCloudinaryUrl = (url) =>
  typeof url === "string" &&
  url.startsWith(`https://res.cloudinary.com/${process.env.CLOUD_NAME}/`)

// Resolve the video for a request: either a URL the browser already uploaded
// to Cloudinary, or (legacy / small files) a multipart file uploaded here.
const resolveVideo = async (req) => {
  const { videoUrl, timeDuration } = req.body
  if (videoUrl) {
    if (!isOwnCloudinaryUrl(videoUrl)) {
      const err = new Error("Invalid video URL")
      err.status = 400
      throw err
    }
    return { videoUrl, timeDuration: `${timeDuration ?? ""}` }
  }
  const video = req.files && req.files.video
  if (!video) return null
  const uploadDetails = await uploadImageToCloudinary(
    video,
    process.env.FOLDER_NAME
  )
  return {
    videoUrl: uploadDetails.secure_url,
    timeDuration: `${uploadDetails.duration}`,
  }
}

// Create a new sub-section for a given section
exports.createSubSection = async (req, res) => {
  try {
    // Extract necessary information from the request body
    const { sectionId, title, description } = req.body

    // Check if all necessary fields are provided
    if (!sectionId || !title || !description) {
      return res
        .status(404)
        .json({ success: false, message: "All Fields are Required" })
    }

    const video = await resolveVideo(req)
    if (!video) {
      return res
        .status(404)
        .json({ success: false, message: "All Fields are Required" })
    }

    // Create a new sub-section with the necessary information
    const SubSectionDetails = await SubSection.create({
      title: title,
      timeDuration: video.timeDuration,
      description: description,
      videoUrl: video.videoUrl,
    })

    // Update the corresponding section with the newly created sub-section
    const updatedSection = await Section.findByIdAndUpdate(
      { _id: sectionId },
      { $push: { subSection: SubSectionDetails._id } },
      { new: true }
    ).populate("subSection")

    // Return the updated section in the response
    return res.status(200).json({ success: true, data: updatedSection })
  } catch (error) {
    // Handle any errors that may occur during the process
    console.error("Error creating new sub-section:", error)
    return res.status(error.status || 500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    })
  }
}

exports.updateSubSection = async (req, res) => {
  try {
    const { sectionId, subSectionId, title, description } = req.body
    const subSection = await SubSection.findById(subSectionId)

    if (!subSection) {
      return res.status(404).json({
        success: false,
        message: "SubSection not found",
      })
    }

    if (title !== undefined) {
      subSection.title = title
    }

    if (description !== undefined) {
      subSection.description = description
    }
    const video = await resolveVideo(req)
    if (video) {
      subSection.videoUrl = video.videoUrl
      subSection.timeDuration = video.timeDuration
    }

    await subSection.save()

    // find updated section and return it
    const updatedSection = await Section.findById(sectionId).populate(
      "subSection"
    )

    console.log("updated section", updatedSection)

    return res.json({
      success: true,
      message: "Section updated successfully",
      data: updatedSection,
    })
  } catch (error) {
    console.error(error)
    return res.status(error.status || 500).json({
      success: false,
      message:
        error.status === 400
          ? error.message
          : "An error occurred while updating the section",
    })
  }
}

exports.deleteSubSection = async (req, res) => {
  try {
    const { subSectionId, sectionId } = req.body
    await Section.findByIdAndUpdate(
      { _id: sectionId },
      {
        $pull: {
          subSection: subSectionId,
        },
      }
    )
    const subSection = await SubSection.findByIdAndDelete({ _id: subSectionId })

    if (!subSection) {
      return res
        .status(404)
        .json({ success: false, message: "SubSection not found" })
    }

    // find updated section and return it
    const updatedSection = await Section.findById(sectionId).populate(
      "subSection"
    )

    return res.json({
      success: true,
      message: "SubSection deleted successfully",
      data: updatedSection,
    })
  } catch (error) {
    console.error(error)
    return res.status(500).json({
      success: false,
      message: "An error occurred while deleting the SubSection",
    })
  }
}
