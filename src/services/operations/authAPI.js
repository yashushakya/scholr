import { toast } from "react-hot-toast"

import { setLoading, setToken } from "../../slices/authSlice"
import { resetCart } from "../../slices/cartSlice"
import { setUser } from "../../slices/profileSlice"
import { apiConnector } from "../apiConnector"
import { endpoints } from "../apis"
import { setPendingSignupDocument } from "../../utils/identityDocument"

const {
  SENDOTP_API,
  SIGNUP_API,
  LOGIN_API,
  LOGOUT_API,
  RESETPASSTOKEN_API,
  RESETPASSWORD_API,
} = endpoints

export function sendOtp(email, navigate) {
  return async (dispatch) => {
    const toastId = toast.loading("Loading...")
    dispatch(setLoading(true))
    try {
      const response = await apiConnector("POST", SENDOTP_API, {
        email,
        checkUserPresent: true,
      })
      console.log("SENDOTP API RESPONSE............", response)

      console.log(response.data.success)

      if (!response.data.success) {
        throw new Error(response.data.message)
      }

      toast.success("OTP Sent Successfully")
      navigate("/verify-email")
    } catch (error) {
      console.log("SENDOTP API ERROR............", error)
      toast.error("Could Not Send OTP")
    }
    dispatch(setLoading(false))
    toast.dismiss(toastId)
  }
}

export function signUp(
  accountType,
  firstName,
  lastName,
  email,
  password,
  confirmPassword,
  otp,
  navigate,
  identityDocument = null
) {
  return async (dispatch) => {
    const toastId = toast.loading("Loading...")
    dispatch(setLoading(true))
    try {
      const fields = {
        accountType,
        firstName,
        lastName,
        email,
        password,
        confirmPassword,
        otp,
      }
      // Instructors send their identity document, so the request is multipart
      let body = fields
      if (identityDocument) {
        body = new FormData()
        Object.entries(fields).forEach(([key, value]) => body.append(key, value))
        body.append("identityDocument", identityDocument)
      }
      const response = await apiConnector("POST", SIGNUP_API, body)

      console.log("SIGNUP API RESPONSE............", response)

      if (!response.data.success) {
        throw new Error(response.data.message)
      }
      setPendingSignupDocument(null)
      toast.success(
        identityDocument
          ? "Signup successful. An admin will review your identity document."
          : "Signup Successful"
      )
      navigate("/login")
    } catch (error) {
      console.log("SIGNUP API ERROR............", error)
      toast.error(error?.response?.data?.message || "Signup Failed")
      navigate("/signup")
    }
    dispatch(setLoading(false))
    toast.dismiss(toastId)
  }
}

// Email inside the token already stored in this browser (null if none/invalid)
const getLoggedInEmail = () => {
  try {
    const token = localStorage.getItem("token")
    if (!token) return null
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
    return JSON.parse(atob(payload)).email || null
  } catch {
    return null
  }
}

export function login(
  email,
  password,
  navigate,
  forceLogout = false,
  onAlreadyLoggedIn
) {
  return async (dispatch) => {
    // One account per browser: a login page left open in another tab must
    // not replace the account that is already logged in here.
    const loggedInEmail = getLoggedInEmail()
    if (loggedInEmail) {
      if (loggedInEmail.toLowerCase() !== email.trim().toLowerCase()) {
        toast.error(
          `Another user (${loggedInEmail}) is already logged in on this browser. Log out first to switch accounts.`
        )
      } else {
        // Same account is already logged in (e.g. in another tab)
        window.location.href = "/dashboard/my-profile"
      }
      return
    }

    const toastId = toast.loading("Loading...")
    dispatch(setLoading(true))
    try {
      const response = await apiConnector("POST", LOGIN_API, {
        email,
        password,
        forceLogout,
      })

      console.log("LOGIN API RESPONSE............", response)

      if (!response.data.success) {
        throw new Error(response.data.message)
      }

      toast.success("Login Successful")
      dispatch(setToken(response.data.token))
      const userImage = response.data?.user?.image
        ? response.data.user.image
        : `https://api.dicebear.com/5.x/initials/svg?seed=${response.data.user.firstName} ${response.data.user.lastName}`
      dispatch(setUser({ ...response.data.user, image: userImage }))
localStorage.setItem("token", response.data.token)
      navigate("/dashboard/my-profile")
    } catch (error) {
      console.log("LOGIN API ERROR............", error)
      if (error?.response?.data?.code === "ALREADY_LOGGED_IN") {
        // Ask the user whether to log out of the other device from here
        if (onAlreadyLoggedIn) onAlreadyLoggedIn(error.response.data.device)
      } else {
        // Show why it failed (wrong password, unregistered email, ...)
        toast.error(error?.response?.data?.message || "Login Failed")
      }
    }
    dispatch(setLoading(false))
    toast.dismiss(toastId)
  }
}

export function getPasswordResetToken(email, setEmailSent) {
  return async (dispatch) => {
    const toastId = toast.loading("Loading...")
    dispatch(setLoading(true))
    try {
      const response = await apiConnector("POST", RESETPASSTOKEN_API, {
        email,
      })

      console.log("RESETPASSTOKEN RESPONSE............", response)

      if (!response.data.success) {
        throw new Error(response.data.message)
      }

      toast.success("Reset Email Sent")
      setEmailSent(true)
    } catch (error) {
      console.log("RESETPASSTOKEN ERROR............", error)
      toast.error("Failed To Send Reset Email")
    }
    toast.dismiss(toastId)
    dispatch(setLoading(false))
  }
}

export function resetPassword(password, confirmPassword, token, navigate) {
  return async (dispatch) => {
    const toastId = toast.loading("Loading...")
    dispatch(setLoading(true))
    try {
      const response = await apiConnector("POST", RESETPASSWORD_API, {
        password,
        confirmPassword,
        token,
      })

      console.log("RESETPASSWORD RESPONSE............", response)

      if (!response.data.success) {
        throw new Error(response.data.message)
      }

      toast.success("Password Reset Successfully")
      navigate("/login")
    } catch (error) {
      console.log("RESETPASSWORD ERROR............", error)
      toast.error("Failed To Reset Password")
    }
    toast.dismiss(toastId)
    dispatch(setLoading(false))
  }
}

export function logout(navigate) {
  return async (dispatch) => {
    // End the server-side session so the account can be used elsewhere
    try {
      const token = localStorage.getItem("token")
      if (token) {
        await apiConnector("POST", LOGOUT_API, null, {
          Authorization: `Bearer ${token}`,
        })
      }
    } catch (error) {
      console.log("LOGOUT API ERROR............", error)
    }
    dispatch(setToken(null))
    dispatch(setUser(null))
    dispatch(resetCart())
    localStorage.removeItem("token")
    localStorage.removeItem("user")
    toast.success("Logged Out")
    navigate("/")
  }
}
