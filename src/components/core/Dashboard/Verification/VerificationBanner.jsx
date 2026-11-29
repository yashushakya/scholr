import { useRef, useState } from "react"
import { toast } from "react-hot-toast"
import { useDispatch, useSelector } from "react-redux"

import { uploadIdentityDocument } from "../../../../services/operations/verificationAPI"
import { ACCOUNT_TYPE } from "../../../../utils/constants"
import {
  IDENTITY_DOCUMENT_ACCEPT,
  checkIdentityDocument,
} from "../../../../utils/identityDocument"

export const isVerifiedInstructor = (user) =>
  user?.accountType === ACCOUNT_TYPE.INSTRUCTOR &&
  user?.verificationStatus === "approved"

const COPY = {
  pending: {
    title: "Your identity document is under review",
    body: "You can look around your dashboard, but you can't create or edit courses until an admin approves your document. We'll email you when it's reviewed.",
    action: "Replace document",
    tone: "border-[rgba(234,179,8,0.4)] bg-[rgba(234,179,8,0.08)]",
    titleColor: "text-[#facc15]",
  },
  rejected: {
    title: "Your identity document was not approved",
    body: "Upload a new document and an admin will review it again.",
    action: "Upload new document",
    tone: "border-[rgba(239,68,68,0.4)] bg-[rgba(239,68,68,0.08)]",
    titleColor: "text-[#f87171]",
  },
}

// Shown at the top of the dashboard to instructors who aren't approved yet
export default function VerificationBanner() {
  const { user } = useSelector((state) => state.profile)
  const { token } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const inputRef = useRef(null)
  const [uploading, setUploading] = useState(false)

  if (user?.accountType !== ACCOUNT_TYPE.INSTRUCTOR || isVerifiedInstructor(user)) {
    return null
  }

  const copy = COPY[user.verificationStatus]
  if (!copy) {
    // Accounts from before verification existed, until the migration runs
    return (
      <div className="mb-8 rounded-[4px] border border-[rgba(234,179,8,0.4)] bg-[rgba(234,179,8,0.08)] p-4 text-sm text-[#94a3b8]">
        <p className="font-semibold text-[#facc15]">Your account is not verified yet</p>
        <p className="mt-1">Please contact support to verify your instructor account.</p>
      </div>
    )
  }

  const handleFile = async (e) => {
    const file = e.target.files && e.target.files[0]
    e.target.value = ""
    if (!file) return
    const problem = checkIdentityDocument(file)
    if (problem) {
      toast.error(problem)
      return
    }
    setUploading(true)
    await dispatch(uploadIdentityDocument(token, file))
    setUploading(false)
  }

  return (
    <div className={`mb-8 rounded-[4px] border p-4 text-sm ${copy.tone}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className={`font-semibold ${copy.titleColor}`}>{copy.title}</p>
          {user.verificationStatus === "rejected" && user.rejectionReason && (
            <p className="mt-2 whitespace-pre-wrap text-[#f0f9ff]">
              <span className="text-[#94a3b8]">Reason: </span>
              {user.rejectionReason}
            </p>
          )}
          <p className="mt-1 text-[#94a3b8]">{copy.body}</p>
        </div>
        <div className="shrink-0">
          <input
            ref={inputRef}
            type="file"
            accept={IDENTITY_DOCUMENT_ACCEPT}
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current && inputRef.current.click()}
            className="rounded-[4px] border border-[#06b6d4] px-4 py-2 text-sm font-semibold text-[#06b6d4] transition-all duration-150 hover:bg-[#06b6d4] hover:text-[#060d1a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? "Uploading..." : copy.action}
          </button>
          <p className="mt-1 text-xs text-[#64748b]">JPG, PNG or PDF, up to 5 MB</p>
        </div>
      </div>
    </div>
  )
}
