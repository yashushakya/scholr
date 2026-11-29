import { useState } from "react"
import { toast } from "react-hot-toast"
import { AiOutlineEye, AiOutlineEyeInvisible } from "react-icons/ai"
import { useDispatch } from "react-redux"
import { useNavigate } from "react-router-dom"

import { sendOtp } from "../../../services/operations/authAPI"
import { setSignupData } from "../../../slices/authSlice"
import { ACCOUNT_TYPE } from "../../../utils/constants"
import {
  IDENTITY_DOCUMENT_ACCEPT,
  checkIdentityDocument,
  setPendingSignupDocument,
} from "../../../utils/identityDocument"
import Tab from "../../Common/Tab"

function SignupForm() {
  const navigate = useNavigate()
  const dispatch = useDispatch()

  // student or instructor
  const [accountType, setAccountType] = useState(ACCOUNT_TYPE.STUDENT)

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  })

  // Instructors only: government ID or similar, reviewed by an admin
  const [identityDocument, setIdentityDocument] = useState(null)

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const { firstName, lastName, email, password, confirmPassword } = formData

  // Handle input fields, when some value changes
  const handleOnChange = (e) => {
    setFormData((prevData) => ({
      ...prevData,
      [e.target.name]: e.target.value,
    }))
  }

  // Handle Form Submission
  const handleOnSubmit = (e) => {
    e.preventDefault()

    if (password !== confirmPassword) {
      toast.error("Passwords Do Not Match")
      return
    }
    // Instructors must attach an identity document for admin review
    const isInstructor = accountType === ACCOUNT_TYPE.INSTRUCTOR
    if (isInstructor) {
      const problem = checkIdentityDocument(identityDocument)
      if (problem) {
        toast.error(problem)
        return
      }
    }
    setPendingSignupDocument(isInstructor ? identityDocument : null)
    const signupData = {
      ...formData,
      accountType,
    }

    // Setting signup data to state
    // To be used after otp verification
    dispatch(setSignupData(signupData))
    // Send OTP to user for verification
    dispatch(sendOtp(formData.email, navigate))

    // Reset
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
    })
    setAccountType(ACCOUNT_TYPE.STUDENT)
    setIdentityDocument(null)
  }

  const handleDocumentChange = (e) => {
    const file = e.target.files && e.target.files[0]
    if (!file) {
      setIdentityDocument(null)
      return
    }
    const problem = checkIdentityDocument(file)
    if (problem) {
      toast.error(problem)
      e.target.value = ""
      setIdentityDocument(null)
      return
    }
    setIdentityDocument(file)
  }

  // data to pass to Tab component
  const tabData = [
    {
      id: 1,
      tabName: "Student",
      type: ACCOUNT_TYPE.STUDENT,
    },
    {
      id: 2,
      tabName: "Instructor",
      type: ACCOUNT_TYPE.INSTRUCTOR,
    },
  ]

  return (
    <div>
      {/* Tab */}
      <Tab
        tabData={tabData}
        field={accountType}
        setField={(type) => {
          setAccountType(type)
          // The file input unmounts on the Student tab, so forget its file
          setIdentityDocument(null)
        }}
      />
      {/* Form */}
      <form onSubmit={handleOnSubmit} className="flex w-full flex-col gap-y-4">
        <div className="flex gap-x-4">
          <label>
            <p className="mb-1 text-xs font-medium text-[#94a3b8]">
              First Name <sup className="text-pink-200">*</sup>
            </p>
            <input
              required
              type="text"
              name="firstName"
              value={firstName}
              onChange={handleOnChange}
              placeholder="Enter first name"
              className="form-style w-full"
            />
          </label>
          <label>
            <p className="mb-1 text-xs font-medium text-[#94a3b8]">
              Last Name <sup className="text-pink-200">*</sup>
            </p>
            <input
              required
              type="text"
              name="lastName"
              value={lastName}
              onChange={handleOnChange}
              placeholder="Enter last name"
              className="form-style w-full"
            />
          </label>
        </div>
        <label className="w-full">
          <p className="mb-1 text-xs font-medium text-[#94a3b8]">
            Email Address <sup className="text-pink-200">*</sup>
          </p>
          <input
            required
            type="text"
            name="email"
            value={email}
            onChange={handleOnChange}
            placeholder="Enter email address"
            className="form-style w-full"
          />
        </label>
        <div className="flex gap-x-4">
          <label className="relative">
            <p className="mb-1 text-xs font-medium text-[#94a3b8]">
              Create Password <sup className="text-pink-200">*</sup>
            </p>
            <input
              required
              type={showPassword ? "text" : "password"}
              name="password"
              value={password}
              onChange={handleOnChange}
              placeholder="Enter Password"
              className="form-style w-full !pr-10"
            />
            <span
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-[38px] z-[10] cursor-pointer"
            >
              {showPassword ? (
                <AiOutlineEyeInvisible fontSize={24} className="text-[#94a3b8] hover:text-[#06b6d4] transition-colors" />
              ) : (
                <AiOutlineEye fontSize={24} className="text-[#94a3b8] hover:text-[#06b6d4] transition-colors" />
              )}
            </span>
          </label>
          <label className="relative">
            <p className="mb-1 text-xs font-medium text-[#94a3b8]">
              Confirm Password <sup className="text-pink-200">*</sup>
            </p>
            <input
              required
              type={showConfirmPassword ? "text" : "password"}
              name="confirmPassword"
              value={confirmPassword}
              onChange={handleOnChange}
              placeholder="Confirm Password"
              className="form-style w-full !pr-10"
            />
            <span
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute right-3 top-[38px] z-[10] cursor-pointer"
            >
              {showConfirmPassword ? (
                <AiOutlineEyeInvisible fontSize={24} className="text-[#94a3b8] hover:text-[#06b6d4] transition-colors" />
              ) : (
                <AiOutlineEye fontSize={24} className="text-[#94a3b8] hover:text-[#06b6d4] transition-colors" />
              )}
            </span>
          </label>
        </div>
        {accountType === ACCOUNT_TYPE.INSTRUCTOR && (
          <label className="w-full">
            <p className="mb-1 text-xs font-medium text-[#94a3b8]">
              Identity Document <sup className="text-pink-200">*</sup>
            </p>
            <input
              required
              type="file"
              name="identityDocument"
              accept={IDENTITY_DOCUMENT_ACCEPT}
              onChange={handleDocumentChange}
              className="form-style w-full text-sm text-[#94a3b8] file:mr-3 file:cursor-pointer file:rounded-[4px] file:border file:border-[#06b6d4] file:bg-transparent file:px-3 file:py-1 file:text-[#06b6d4]"
            />
            <p className="mt-1 text-xs text-[#64748b]">
              A government-issued ID (JPG, PNG or PDF, up to 5 MB). An admin
              reviews it before you can publish courses. It is stored privately.
            </p>
          </label>
        )}
        <button
          type="submit"
          className="mt-6 w-full border border-[#06b6d4] text-[#06b6d4] bg-transparent hover:bg-[#06b6d4] hover:text-[#060d1a] py-2.5 rounded-[4px] font-semibold text-sm transition-all duration-150"
        >
          Create Account
        </button>
      </form>
    </div>
  )
}

export default SignupForm