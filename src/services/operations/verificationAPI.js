import { toast } from "react-hot-toast"

import { setUser } from "../../slices/profileSlice"
import { apiConnector } from "../apiConnector"
import { adminEndpoints, profileEndpoints } from "../apis"

const {
  LIST_INSTRUCTORS_API,
  INSTRUCTOR_DOCUMENT_API,
  APPROVE_INSTRUCTOR_API,
  REJECT_INSTRUCTOR_API,
} = adminEndpoints
const { UPLOAD_IDENTITY_DOCUMENT_API } = profileEndpoints

const authHeader = (token) => ({ Authorization: `Bearer ${token}` })
const errorMessage = (error, fallback) =>
  error?.response?.data?.message || fallback

// ---------------------------------------------------------------- instructor

// Upload a new identity document (after a rejection, or to replace a pending one)
export function uploadIdentityDocument(token, file) {
  return async (dispatch) => {
    const toastId = toast.loading("Uploading...")
    let ok = false
    try {
      const formData = new FormData()
      formData.append("identityDocument", file)
      const response = await apiConnector(
        "POST",
        UPLOAD_IDENTITY_DOCUMENT_API,
        formData,
        authHeader(token)
      )
      if (!response.data.success) throw new Error(response.data.message)
      const user = response.data.data
      dispatch(
        setUser({
          ...user,
          image:
            user.image ||
            `https://api.dicebear.com/5.x/initials/svg?seed=${user.firstName} ${user.lastName}`,
        })
      )
      toast.success(response.data.message)
      ok = true
    } catch (error) {
      console.log("UPLOAD_IDENTITY_DOCUMENT_API ERROR............", error)
      toast.error(errorMessage(error, "Could not upload the document"))
    }
    toast.dismiss(toastId)
    return ok
  }
}

// --------------------------------------------------------------------- admin

export async function fetchInstructorsByStatus(token, status) {
  try {
    const response = await apiConnector(
      "GET",
      LIST_INSTRUCTORS_API,
      null,
      authHeader(token),
      { status }
    )
    if (!response.data.success) throw new Error(response.data.message)
    return response.data.data
  } catch (error) {
    console.log("LIST_INSTRUCTORS_API ERROR............", error)
    toast.error(errorMessage(error, "Could not load instructors"))
    return null
  }
}

// Returns { url, format, expiresAt } — a short-lived link to the private file
export async function fetchInstructorDocument(token, instructorId) {
  try {
    const response = await apiConnector(
      "GET",
      INSTRUCTOR_DOCUMENT_API(instructorId),
      null,
      authHeader(token)
    )
    if (!response.data.success) throw new Error(response.data.message)
    return response.data.data
  } catch (error) {
    console.log("INSTRUCTOR_DOCUMENT_API ERROR............", error)
    toast.error(errorMessage(error, "Could not load the document"))
    return null
  }
}

export async function approveInstructor(token, instructorId) {
  const toastId = toast.loading("Approving...")
  let ok = false
  try {
    const response = await apiConnector(
      "POST",
      APPROVE_INSTRUCTOR_API(instructorId),
      null,
      authHeader(token)
    )
    if (!response.data.success) throw new Error(response.data.message)
    toast.success("Instructor approved")
    ok = true
  } catch (error) {
    console.log("APPROVE_INSTRUCTOR_API ERROR............", error)
    toast.error(errorMessage(error, "Could not approve the instructor"))
  }
  toast.dismiss(toastId)
  return ok
}

export async function rejectInstructor(token, instructorId, reason) {
  const toastId = toast.loading("Rejecting...")
  let ok = false
  try {
    const response = await apiConnector(
      "POST",
      REJECT_INSTRUCTOR_API(instructorId),
      { reason },
      authHeader(token)
    )
    if (!response.data.success) throw new Error(response.data.message)
    toast.success("Instructor rejected")
    ok = true
  } catch (error) {
    console.log("REJECT_INSTRUCTOR_API ERROR............", error)
    toast.error(errorMessage(error, "Could not reject the instructor"))
  }
  toast.dismiss(toastId)
  return ok
}
