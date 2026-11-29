// Instructor side of identity verification: replacing the document.

const User = require("../models/User")
const {
  validateIdentityDocument,
  uploadIdentityDocument,
  deleteIdentityDocument,
  removeTempFile,
} = require("../utils/identityDocument")

// POST /profile/identityDocument  (multipart, field "identityDocument")
// Allowed while pending (e.g. the wrong file was sent) or after a rejection.
// Sends the instructor back to "pending" for an admin to review again.
exports.uploadNewIdentityDocument = async (req, res) => {
  const file = req.files && req.files.identityDocument
  try {
    const user = await User.findById(req.user.id).select(
      "verificationStatus identityDocument"
    )
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" })
    }
    if (!["pending", "rejected"].includes(user.verificationStatus)) {
      return res.status(409).json({
        success: false,
        message: "Your identity is already verified.",
      })
    }

    const check = validateIdentityDocument(file)
    if (!check.ok) {
      return res.status(400).json({ success: false, message: check.message })
    }
    const newDocument = await uploadIdentityDocument(file, check.format)

    // Only replace the document the user had when we read it, so a review
    // that happened in the meantime isn't silently overwritten.
    const updated = await User.findOneAndUpdate(
      {
        _id: user._id,
        verificationStatus: user.verificationStatus,
      },
      {
        verificationStatus: "pending",
        identityDocument: newDocument,
        $unset: { rejectionReason: 1, reviewedBy: 1, reviewedAt: 1 },
      },
      { returnDocument: "after" }
    )
      .select("-password -token -activeSessionId")
      .populate("additionalDetails")

    if (!updated) {
      await deleteIdentityDocument(newDocument)
      return res.status(409).json({
        success: false,
        message: "Your verification status changed. Refresh and try again.",
      })
    }

    await deleteIdentityDocument(user.identityDocument)
    return res.status(200).json({
      success: true,
      message: "Identity document uploaded. An admin will review it soon.",
      data: updated,
    })
  } catch (error) {
    console.error(error)
    return res.status(500).json({
      success: false,
      message: "Could not upload the identity document. Please try again.",
    })
  } finally {
    removeTempFile(file)
  }
}
