const bcrypt = require("bcryptjs")
const User = require("../models/User")
const OTP = require("../models/OTP")
const jwt = require("jsonwebtoken")
const otpGenerator = require("otp-generator")
const mailSender = require("../utils/mailSender")
const { passwordUpdated } = require("../mail/templates/passwordUpdate")
const Profile = require("../models/Profile")
const crypto = require("crypto")
const {
  validateIdentityDocument,
  uploadIdentityDocument,
  deleteIdentityDocument,
  removeTempFile,
} = require("../utils/identityDocument")
require("dotenv").config()

const SIGNUP_ACCOUNT_TYPES = ["Student", "Instructor"]

// Sessions auto-expire after 3 days (token, server record and cookie agree)
const SESSION_TTL_MS = 3 * 24 * 60 * 60 * 1000

// Short human-readable device label from a User-Agent string
const describeDevice = (ua = "") => {
  const browser =
    /Edg\//.test(ua) ? "Edge"
    : /OPR\//.test(ua) ? "Opera"
    : /Chrome\//.test(ua) ? "Chrome"
    : /Firefox\//.test(ua) ? "Firefox"
    : /Safari\//.test(ua) ? "Safari"
    : "Unknown browser"
  const os =
    /Windows/.test(ua) ? "Windows"
    : /Android/.test(ua) ? "Android"
    : /iPhone|iPad/.test(ua) ? "iOS"
    : /Mac OS/.test(ua) ? "macOS"
    : /Linux/.test(ua) ? "Linux"
    : "Unknown OS"
  return `${browser} on ${os}`
}

// Logout: end the current session so the account can be used on any device
exports.logout = async (req, res) => {
  try {
    await User.updateOne(
      { _id: req.user.id, activeSessionId: req.user.sid },
      { $unset: { activeSessionId: 1, activeSessionExpires: 1, activeSessionDevice: 1 } }
    )
    res.clearCookie("token")
    return res.status(200).json({ success: true, message: "Logged out" })
  } catch (error) {
    console.error(error)
    return res.status(500).json({ success: false, message: "Logout failed" })
  }
}

// Signup Controller for Registering USers

exports.signup = async (req, res) => {
  try {
    // Destructure fields from the request body
    const {
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
      accountType,
      contactNumber,
      otp,
    } = req.body
    // Check if All Details are there or not
    if (
      !firstName ||
      !lastName ||
      !email ||
      !password ||
      !confirmPassword ||
      !otp
    ) {
      return res.status(403).send({
        success: false,
        message: "All Fields are required",
      })
    }
    // Only Student and Instructor accounts can be created by signing up.
    // Admins are created with server/scripts/createAdmin.js.
    if (!SIGNUP_ACCOUNT_TYPES.includes(accountType)) {
      return res.status(400).json({
        success: false,
        message: "Account type must be Student or Instructor.",
      })
    }
    // Check if password and confirm password match
    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message:
          "Password and Confirm Password do not match. Please try again.",
      })
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email })
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists. Please sign in to continue.",
      })
    }

    // Find the most recent OTP for the email
    const response = await OTP.find({ email }).sort({ createdAt: -1 }).limit(1)
    console.log(response)
    if (response.length === 0) {
      // OTP not found for the email
      return res.status(400).json({
        success: false,
        message: "The OTP is not valid",
      })
    } else if (otp !== response[0].otp) {
      // Invalid OTP
      return res.status(400).json({
        success: false,
        message: "The OTP is not valid",
      })
    }

    // Instructors must provide an identity document; an admin approves it
    // before they can upload content.
    const isInstructor = accountType === "Instructor"
    let identityDocument
    if (isInstructor) {
      const file = req.files && req.files.identityDocument
      const check = validateIdentityDocument(file)
      if (!check.ok) {
        return res.status(400).json({ success: false, message: check.message })
      }
      try {
        identityDocument = await uploadIdentityDocument(file, check.format)
      } catch (error) {
        console.error("Identity document upload failed:", error)
        return res.status(500).json({
          success: false,
          message: "Could not upload the identity document. Please try again.",
        })
      }
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create the Additional Profile For User
    const profileDetails = await Profile.create({
      gender: null,
      dateOfBirth: null,
      about: null,
      contactNumber: null,
    })
    let user
    try {
      user = await User.create({
        firstName,
        lastName,
        email,
        contactNumber,
        password: hashedPassword,
        accountType: accountType,
        verificationStatus: isInstructor ? "pending" : "not_required",
        identityDocument,
        additionalDetails: profileDetails._id,
        image: `https://api.dicebear.com/5.x/initials/svg?seed=${firstName} ${lastName}`,
      })
    } catch (error) {
      // Don't leave an orphaned private document behind
      await deleteIdentityDocument(identityDocument)
      throw error
    }
    user.password = undefined

    return res.status(200).json({
      success: true,
      user,
      message: "User registered successfully",
    })
  } catch (error) {
    console.error(error)
    return res.status(500).json({
      success: false,
      message: "User cannot be registered. Please try again.",
    })
  } finally {
    // The ID document's temp copy must not stay on disk, whichever way
    // the request ended (no-op if the upload already removed it)
    removeTempFile(req.files && req.files.identityDocument)
  }
}

// Login controller for authenticating users
exports.login = async (req, res) => {
  try {
    // Get email and password from request body
    const { email, password, forceLogout } = req.body

    // Check if email or password is missing
    if (!email || !password) {
      // Return 400 Bad Request status code with error message
      return res.status(400).json({
        success: false,
        message: `Please Fill up All the Required Fields`,
      })
    }

    // Find user with provided email
    // (emails are stored trimmed, so trim the input to match)
    const user = await User.findOne({ email: String(email).trim() }).populate(
      "additionalDetails"
    )

    // If user not found with provided email
    if (!user) {
      // Return 401 Unauthorized status code with error message
      return res.status(401).json({
        success: false,
        code: "EMAIL_NOT_FOUND",
        message: "No account found with this email. Please check it or sign up.",
      })
    }

    // Generate JWT token and Compare Password
    if (await bcrypt.compare(password, user.password)) {
      // Single-device login: if another live session exists, the user must
      // explicitly confirm (forceLogout) to end it from this device.
      // A session that has passed its expiry no longer counts as live.
      const hasLiveSession =
        user.activeSessionId &&
        user.activeSessionExpires &&
        user.activeSessionExpires > new Date()
      if (hasLiveSession && !forceLogout) {
        return res.status(409).json({
          success: false,
          code: "ALREADY_LOGGED_IN",
          message:
            "This account is already logged in on another device. Log out from that device to continue?",
          device: user.activeSessionDevice || "another device",
        })
      }

      const sessionId = crypto.randomUUID()
      const token = jwt.sign(
        { email: user.email, id: user._id, role: user.role, sid: sessionId },
        process.env.JWT_SECRET,
        { expiresIn: Math.floor(SESSION_TTL_MS / 1000) }
      )

      // Replacing activeSessionId invalidates the previous device's token.
      // Without forceLogout this is a compare-and-swap on the session we just
      // read, so two simultaneous logins can't both succeed.
      const filter = forceLogout
        ? { _id: user._id }
        : { _id: user._id, activeSessionId: user.activeSessionId || null }
      const result = await User.updateOne(filter, {
        activeSessionId: sessionId,
        activeSessionExpires: new Date(Date.now() + SESSION_TTL_MS),
        activeSessionDevice: describeDevice(req.headers["user-agent"]),
      })
      if (result.matchedCount === 0) {
        return res.status(409).json({
          success: false,
          code: "ALREADY_LOGGED_IN",
          message:
            "This account is already logged in on another device. Log out from that device to continue?",
          device: "another device",
        })
      }

      user.token = token
      user.password = undefined
      // Set cookie for token and return success response
      const options = {
        expires: new Date(Date.now() + SESSION_TTL_MS),
        httpOnly: true,
      }
      res.cookie("token", token, options).status(200).json({
        success: true,
        token,
        user,
        message: `User Login Success`,
      })
    } else {
      return res.status(401).json({
        success: false,
        code: "WRONG_PASSWORD",
        message: "Incorrect password. Please try again.",
      })
    }
  } catch (error) {
    console.error(error)
    // Return 500 Internal Server Error status code with error message
    return res.status(500).json({
      success: false,
      message: `Login Failure Please Try Again`,
    })
  }
}
// Send OTP For Email Verification
exports.sendotp = async (req, res) => {
  try {
    const { email } = req.body

    // Check if user is already present
    // Find user with provided email
    const checkUserPresent = await User.findOne({ email })
    // to be used in case of signup

    // If user found with provided email
    if (checkUserPresent) {
      // Return 401 Unauthorized status code with error message
      return res.status(401).json({
        success: false,
        message: `User is Already Registered`,
      })
    }

    var otp = otpGenerator.generate(6, {
      upperCaseAlphabets: false,
      lowerCaseAlphabets: false,
      specialChars: false,
    })
    const result = await OTP.findOne({ otp: otp })
    while (result) {
      otp = otpGenerator.generate(6, {
        upperCaseAlphabets: false,
      })
    }
    const otpPayload = { email, otp }
    const otpBody = await OTP.create(otpPayload)
    console.log("OTP Body", otpBody)
    res.status(200).json({
      success: true,
      message: `OTP Sent Successfully`,
      otp,
    })
  } catch (error) {
    console.log(error.message)
    return res.status(500).json({ success: false, error: error.message })
  }
}

// Controller for Changing Password
exports.changePassword = async (req, res) => {
  try {
    // Get user data from req.user
    const userDetails = await User.findById(req.user.id)

    // Get old password, new password, and confirm new password from req.body
    const { oldPassword, newPassword } = req.body

    // Validate old password
    const isPasswordMatch = await bcrypt.compare(
      oldPassword,
      userDetails.password
    )
    if (!isPasswordMatch) {
      // If old password does not match, return a 401 (Unauthorized) error
      return res
        .status(401)
        .json({ success: false, message: "The password is incorrect" })
    }

    // Update password
    const encryptedPassword = await bcrypt.hash(newPassword, 10)
    const updatedUserDetails = await User.findByIdAndUpdate(
      req.user.id,
      { password: encryptedPassword },
      { new: true }
    )

    // Send notification email
    try {
      const emailResponse = await mailSender(
        updatedUserDetails.email,
        "Password for your account has been updated",
        passwordUpdated(
          updatedUserDetails.email,
          `Password updated successfully for ${updatedUserDetails.firstName} ${updatedUserDetails.lastName}`
        )
      )
      console.log("Email sent successfully:", emailResponse.response)
    } catch (error) {
      // If there's an error sending the email, log the error and return a 500 (Internal Server Error) error
      console.error("Error occurred while sending email:", error)
      return res.status(500).json({
        success: false,
        message: "Error occurred while sending email",
        error: error.message,
      })
    }

    // Return success response
    return res
      .status(200)
      .json({ success: true, message: "Password updated successfully" })
  } catch (error) {
    // If there's an error updating the password, log the error and return a 500 (Internal Server Error) error
    console.error("Error occurred while updating password:", error)
    return res.status(500).json({
      success: false,
      message: "Error occurred while updating password",
      error: error.message,
    })
  }
}
