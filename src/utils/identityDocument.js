// Instructor identity document: client-side checks (the server checks again)
// and a place to keep the chosen file between the signup form and the
// Verify Email page. A File can't go in Redux (not serializable), so it is
// kept in memory here; a page refresh loses it, which also sends the user
// back to the signup form.

export const IDENTITY_DOCUMENT_ACCEPT = ".jpg,.jpeg,.png,.pdf"
export const IDENTITY_DOCUMENT_MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf"]

// Returns an error message, or null if the file is acceptable
export function checkIdentityDocument(file) {
  if (!file) return "Upload an identity document to sign up as an instructor."
  if (!ALLOWED_TYPES.includes(file.type)) {
    return "The identity document must be a JPG, PNG or PDF file."
  }
  if (file.size > IDENTITY_DOCUMENT_MAX_BYTES) {
    return "The identity document must be 5 MB or smaller."
  }
  return null
}

let pendingSignupDocument = null

export const setPendingSignupDocument = (file) => {
  pendingSignupDocument = file || null
}
export const getPendingSignupDocument = () => pendingSignupDocument
