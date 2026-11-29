import { apiConnector } from "../apiConnector"
import { courseEndpoints } from "../apis"

const { ASK_DOUBT_API } = courseEndpoints

// Returns { answer, sources } or { error } with a message safe to show.
export async function askDoubt(courseId, question, history, token) {
  try {
    const response = await apiConnector(
      "POST",
      ASK_DOUBT_API,
      { courseId, question, history },
      { Authorization: `Bearer ${token}` }
    )
    if (!response?.data?.success) {
      throw new Error(response?.data?.message)
    }
    return { answer: response.data.answer, sources: response.data.sources || [] }
  } catch (error) {
    console.log("ASK_DOUBT API ERROR............", error)
    return {
      error:
        error?.response?.data?.message ||
        "Could not get an answer right now. Please try again.",
    }
  }
}
