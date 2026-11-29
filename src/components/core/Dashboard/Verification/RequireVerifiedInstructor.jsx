import { useSelector } from "react-redux"

import { isVerifiedInstructor } from "./VerificationBanner"

// Wraps pages that create or edit course content. The server enforces the
// same rule; this just explains it instead of showing a form that will fail.
// The dashboard's VerificationBanner already says what to do next.
export default function RequireVerifiedInstructor({ children }) {
  const { user } = useSelector((state) => state.profile)

  if (isVerifiedInstructor(user)) return children

  return (
    <div className="rounded-[4px] border border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] p-8 text-center">
      <p className="text-lg font-semibold text-[#f0f9ff]">
        Course creation is locked
      </p>
      <p className="mt-2 text-sm text-[#94a3b8]">
        You can create and edit courses once an admin has approved your
        identity document.
      </p>
    </div>
  )
}
