// Admin review of instructor identity documents.

const mongoose = require("mongoose")
const User = require("../models/User")
const mailSender = require("../utils/mailSender")
const { getIdentityDocumentUrl } = require("../utils/identityDocument")
const {
  instructorApproved,
  instructorRejected,
} = require("../mail/templates/instructorVerification")

const REVIEW_STATUSES = ["pending", "approved", "rejected"]
const MAX_REASON_LENGTH = 500

// Fields an admin needs to review an instructor. Never the password,
// session data or the document's storage id.
const INSTRUCTOR_FIELDS =
  "firstName lastName email image verificationStatus rejectionReason reviewedAt createdAt identityDocument.format identityDocument.uploadedAt"

const findInstructor = async (id) => {
  if (!mongoose.isValidObjectId(id)) return null
  return User.findOne({ _id: id, accountType: "Instructor" })
}

// GET /admin/instructors?status=pending
exports.listInstructors = async (req, res) => {
  try {
    const status = req.query.status || "pending"
    if (!REVIEW_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status must be one of: ${REVIEW_STATUSES.join(", ")}`,
      })
    }
    const instructors = await User.find({
      accountType: "Instructor",
      verificationStatus: status,
    })
      .select(INSTRUCTOR_FIELDS)
      .sort({ "identityDocument.uploadedAt": 1, createdAt: 1 })
      .lean()
    return res.status(200).json({ success: true, data: instructors })
  } catch (error) {
    console.error(error)
    return res
      .status(500)
      .json({ success: false, message: "Could not load instructors" })
  }
}

// GET /admin/instructors/:id/document
exports.getInstructorDocument = async (req, res) => {
  try {
    const instructor = await findInstructor(req.params.id)
    if (!instructor) {
      return res
        .status(404)
        .json({ success: false, message: "Instructor not found" })
    }
    const doc = instructor.identityDocument
    if (!doc || !doc.publicId) {
      return res.status(404).json({
        success: false,
        message: "This instructor has not uploaded an identity document",
      })
    }
    const { url, expiresAt } = getIdentityDocumentUrl(doc)
    return res
      .status(200)
      .json({ success: true, data: { url, format: doc.format, expiresAt } })
  } catch (error) {
    console.error(error)
    return res
      .status(500)
      .json({ success: false, message: "Could not load the document" })
  }
}

// Only a pending instructor can be reviewed. The status check is part of the
// update so two admins reviewing at once can't both succeed.
const review = async (req, res, update, notify) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res
      .status(404)
      .json({ success: false, message: "Instructor not found" })
  }
  const instructor = await User.findOneAndUpdate(
    {
      _id: req.params.id,
      accountType: "Instructor",
      verificationStatus: "pending",
    },
    {
      ...update,
      reviewedBy: req.user.id,
      reviewedAt: new Date(),
    },
    { returnDocument: "after" }
  ).select(INSTRUCTOR_FIELDS)

  if (!instructor) {
    const exists = await findInstructor(req.params.id)
    return exists
      ? res.status(409).json({
          success: false,
          message: `This instructor is already ${exists.verificationStatus}`,
        })
      : res.status(404).json({ success: false, message: "Instructor not found" })
  }

  // The review is saved; a failed email shouldn't undo or fail it
  try {
    await notify(instructor)
  } catch (error) {
    console.error("Verification email failed:", error)
  }
  return res.status(200).json({ success: true, data: instructor })
}

// POST /admin/instructors/:id/approve
exports.approveInstructor = async (req, res) => {
  try {
    return await review(
      req,
      res,
      { verificationStatus: "approved", $unset: { rejectionReason: 1 } },
      (instructor) =>
        mailSender(
          instructor.email,
          "Your Scholr instructor account is approved",
          instructorApproved(instructor.firstName)
        )
    )
  } catch (error) {
    console.error(error)
    return res
      .status(500)
      .json({ success: false, message: "Could not approve the instructor" })
  }
}

// POST /admin/instructors/:id/reject  { reason }
exports.rejectInstructor = async (req, res) => {
  try {
    const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : ""
    if (!reason) {
      return res
        .status(400)
        .json({ success: false, message: "A reason for rejection is required" })
    }
    if (reason.length > MAX_REASON_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `The reason must be ${MAX_REASON_LENGTH} characters or fewer`,
      })
    }
    return await review(
      req,
      res,
      { verificationStatus: "rejected", rejectionReason: reason },
      (instructor) =>
        mailSender(
          instructor.email,
          "Your Scholr identity verification was not approved",
          instructorRejected(instructor.firstName, reason)
        )
    )
  } catch (error) {
    console.error(error)
    return res
      .status(500)
      .json({ success: false, message: "Could not reject the instructor" })
  }
}
