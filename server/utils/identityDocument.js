// Instructor identity documents.
//
// These are sensitive (government ID etc.), so unlike thumbnails and videos
// they are uploaded as Cloudinary "authenticated" assets: they have no public
// URL. Admins view them through a signed download link that expires quickly.

const fs = require("fs")
const cloudinary = require("cloudinary").v2

const MAX_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const SIGNED_URL_TTL_SECONDS = 5 * 60 // 5 minutes
const FOLDER = process.env.IDENTITY_DOCUMENT_FOLDER || "Scholr/identity-documents"

// Allowed types, checked by the file's first bytes rather than trusting the
// extension or the browser-supplied mimetype.
const SIGNATURES = [
  { format: "png", bytes: [0x89, 0x50, 0x4e, 0x47] },
  { format: "jpg", bytes: [0xff, 0xd8, 0xff] },
  { format: "pdf", bytes: [0x25, 0x50, 0x44, 0x46] }, // "%PDF"
]

const detectFormat = (tempFilePath) => {
  const header = Buffer.alloc(8)
  const fd = fs.openSync(tempFilePath, "r")
  try {
    fs.readSync(fd, header, 0, header.length, 0)
  } finally {
    fs.closeSync(fd)
  }
  const match = SIGNATURES.find(({ bytes }) =>
    bytes.every((b, i) => header[i] === b)
  )
  return match ? match.format : null
}

// Remove the temp copy express-fileupload wrote to disk. Best effort.
const removeTempFile = (file) => {
  const files = Array.isArray(file) ? file : [file]
  for (const f of files) {
    if (f && f.tempFilePath) {
      fs.unlink(f.tempFilePath, () => {})
    }
  }
}

// Returns { ok: true, format } or { ok: false, message }.
exports.validateIdentityDocument = (file) => {
  if (!file) {
    return { ok: false, message: "An identity document is required for instructors." }
  }
  if (Array.isArray(file)) {
    return { ok: false, message: "Upload a single identity document." }
  }
  if (file.truncated || file.size > MAX_SIZE_BYTES) {
    return { ok: false, message: "The identity document must be 5 MB or smaller." }
  }
  if (!file.tempFilePath) {
    return { ok: false, message: "The identity document could not be read." }
  }
  const format = detectFormat(file.tempFilePath)
  if (!format) {
    return {
      ok: false,
      message: "The identity document must be a JPG, PNG or PDF file.",
    }
  }
  return { ok: true, format }
}

// Uploads privately and returns the fields stored on the user.
exports.uploadIdentityDocument = async (file, format) => {
  try {
    const result = await cloudinary.uploader.upload(file.tempFilePath, {
      folder: FOLDER,
      type: "authenticated",
      // Cloudinary treats PDFs as images, so one resource type covers all three
      resource_type: "image",
    })
    return {
      publicId: result.public_id,
      resourceType: result.resource_type || "image",
      format: result.format || format,
      uploadedAt: new Date(),
    }
  } finally {
    removeTempFile(file)
  }
}

exports.deleteIdentityDocument = async (doc) => {
  if (!doc || !doc.publicId) return
  try {
    await cloudinary.uploader.destroy(doc.publicId, {
      type: "authenticated",
      resource_type: doc.resourceType || "image",
      invalidate: true,
    })
  } catch (error) {
    // A leftover private file is not worth failing the request over
    console.error("Could not delete identity document:", error.message)
  }
}

// Short-lived link for an admin to view the document.
exports.getIdentityDocumentUrl = (doc) => {
  const expiresAt = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SECONDS
  const url = cloudinary.utils.private_download_url(doc.publicId, doc.format, {
    type: "authenticated",
    resource_type: doc.resourceType || "image",
    expires_at: expiresAt,
    attachment: false, // open in the browser instead of downloading
  })
  return { url, expiresAt: new Date(expiresAt * 1000) }
}

exports.removeTempFile = removeTempFile
exports.MAX_SIZE_BYTES = MAX_SIZE_BYTES
