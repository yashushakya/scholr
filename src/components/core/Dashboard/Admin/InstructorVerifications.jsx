import { useCallback, useEffect, useState } from "react"
import { useSelector } from "react-redux"

import {
  approveInstructor,
  fetchInstructorDocument,
  fetchInstructorsByStatus,
  rejectInstructor,
} from "../../../../services/operations/verificationAPI"
import ConfirmationModal from "../../../Common/ConfirmationModal"
import Tab from "../../../Common/Tab"

const TABS = [
  { id: 1, tabName: "Pending", type: "pending" },
  { id: 2, tabName: "Approved", type: "approved" },
  { id: 3, tabName: "Rejected", type: "rejected" },
]
const MAX_REASON_LENGTH = 500

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—"

// Admin page: review instructors' identity documents and approve or reject them
export default function InstructorVerifications() {
  const { token } = useSelector((state) => state.auth)
  const [status, setStatus] = useState("pending")
  const [instructors, setInstructors] = useState(null)
  const [selected, setSelected] = useState(null) // instructor being viewed
  const [doc, setDoc] = useState(null) // { url, format, expiresAt }
  const [loadingDocument, setLoadingDocument] = useState(false)
  const [confirmApprove, setConfirmApprove] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setInstructors(null)
    const result = await fetchInstructorsByStatus(token, status)
    setInstructors(result || [])
  }, [token, status])

  useEffect(() => {
    load()
    setSelected(null)
    setDoc(null)
  }, [load])

  const viewDocument = async (instructor) => {
    setSelected(instructor)
    setDoc(null)
    setLoadingDocument(true)
    const result = await fetchInstructorDocument(token, instructor._id)
    setDoc(result)
    setLoadingDocument(false)
  }

  const afterReview = async () => {
    setSelected(null)
    setDoc(null)
    await load()
  }

  const handleApprove = async (instructor) => {
    setBusy(true)
    const ok = await approveInstructor(token, instructor._id)
    setBusy(false)
    setConfirmApprove(null)
    if (ok) await afterReview()
  }

  const handleReject = async (e) => {
    e.preventDefault()
    if (!reason.trim()) return
    setBusy(true)
    const ok = await rejectInstructor(token, rejecting._id, reason.trim())
    setBusy(false)
    if (ok) {
      setRejecting(null)
      setReason("")
      await afterReview()
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#f0f9ff]">Verify Instructors</h1>
      <p className="mt-1 text-sm text-[#94a3b8]">
        Instructors can create courses only after you approve their identity
        document.
      </p>

      <Tab tabData={TABS} field={status} setField={setStatus} />

      {instructors === null ? (
        <div className="spinner"></div>
      ) : instructors.length === 0 ? (
        <p className="rounded-[4px] border border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] p-8 text-center text-sm text-[#94a3b8]">
          No {status} instructors.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-[4px] border border-[rgba(6,182,212,0.15)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#0c1a2e] text-xs uppercase tracking-wide text-[#94a3b8]">
              <tr>
                <th className="px-4 py-3">Instructor</th>
                <th className="px-4 py-3">Submitted</th>
                {status !== "pending" && <th className="px-4 py-3">Reviewed</th>}
                {status === "rejected" && <th className="px-4 py-3">Reason</th>}
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {instructors.map((instructor) => (
                <tr
                  key={instructor._id}
                  className={`border-t border-[rgba(6,182,212,0.08)] ${
                    selected?._id === instructor._id ? "bg-[rgba(6,182,212,0.05)]" : ""
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={instructor.image}
                        alt=""
                        className="h-8 w-8 rounded-full object-cover"
                      />
                      <div>
                        <p className="font-medium text-[#f0f9ff]">
                          {instructor.firstName} {instructor.lastName}
                        </p>
                        <p className="text-xs text-[#94a3b8]">{instructor.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#94a3b8]">
                    {formatDate(instructor.identityDocument?.uploadedAt)}
                  </td>
                  {status !== "pending" && (
                    <td className="px-4 py-3 text-[#94a3b8]">
                      {formatDate(instructor.reviewedAt)}
                    </td>
                  )}
                  {status === "rejected" && (
                    <td className="max-w-[240px] px-4 py-3 text-[#94a3b8]">
                      {instructor.rejectionReason}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {instructor.identityDocument?.uploadedAt && (
                        <button
                          type="button"
                          onClick={() => viewDocument(instructor)}
                          className="rounded-[4px] border border-[rgba(6,182,212,0.3)] px-3 py-1.5 text-xs font-semibold text-[#06b6d4] hover:border-[#06b6d4]"
                        >
                          View ID
                        </button>
                      )}
                      {status === "pending" && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmApprove(instructor)}
                            className="rounded-[4px] border border-[#22c55e] px-3 py-1.5 text-xs font-semibold text-[#22c55e] hover:bg-[#22c55e] hover:text-[#060d1a] disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setRejecting(instructor)
                              setReason("")
                            }}
                            className="rounded-[4px] border border-[#ef4444] px-3 py-1.5 text-xs font-semibold text-[#f87171] hover:bg-[#ef4444] hover:text-[#060d1a] disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Document preview */}
      {selected && (
        <div className="mt-8 rounded-[4px] border border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] p-4">
          <div className="mb-3 flex items-center justify-between gap-4">
            <p className="text-sm font-semibold text-[#f0f9ff]">
              Identity document — {selected.firstName} {selected.lastName}
            </p>
            <div className="flex items-center gap-3 text-xs">
              {doc && (
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-[#06b6d4] hover:underline"
                >
                  Open in new tab
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelected(null)
                  setDoc(null)
                }}
                className="text-[#94a3b8] hover:text-[#f0f9ff]"
              >
                Close
              </button>
            </div>
          </div>
          {loadingDocument ? (
            <div className="spinner"></div>
          ) : !doc ? (
            <p className="text-sm text-[#94a3b8]">The document could not be loaded.</p>
          ) : doc.format === "pdf" ? (
            <iframe
              title="Identity document"
              src={doc.url}
              className="h-[600px] w-full rounded-[4px] bg-white"
            />
          ) : (
            <img
              src={doc.url}
              alt={`Identity document of ${selected.firstName} ${selected.lastName}`}
              className="mx-auto max-h-[600px] rounded-[4px]"
            />
          )}
          {doc && (
            <p className="mt-2 text-xs text-[#64748b]">
              This private link expires at {formatDate(doc.expiresAt)}. Click
              View ID again to get a new one.
            </p>
          )}
        </div>
      )}

      {confirmApprove && (
        <ConfirmationModal
          modalData={{
            text1: `Approve ${confirmApprove.firstName} ${confirmApprove.lastName}?`,
            text2: "They will be able to create and publish courses right away.",
            btn1Text: busy ? "Approving..." : "Approve",
            btn2Text: "Cancel",
            btn1Handler: () => !busy && handleApprove(confirmApprove),
            btn2Handler: () => setConfirmApprove(null),
          }}
        />
      )}

      {rejecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-[rgba(6,13,26,0.85)]">
          <form
            onSubmit={handleReject}
            className="w-11/12 max-w-md rounded-[4px] border border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] p-6"
          >
            <p className="mb-2 text-lg font-semibold text-[#f0f9ff]">
              Reject {rejecting.firstName} {rejecting.lastName}?
            </p>
            <p className="mb-4 text-sm text-[#94a3b8]">
              The instructor sees this reason and can upload a new document.
            </p>
            <textarea
              required
              autoFocus
              value={reason}
              maxLength={MAX_REASON_LENGTH}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. The document is blurry; please upload a clear photo of the front side."
              className="form-style min-h-[110px] w-full"
            />
            <p className="mt-1 text-right text-xs text-[#64748b]">
              {reason.length}/{MAX_REASON_LENGTH}
            </p>
            <div className="mt-4 flex items-center gap-x-4">
              <button
                type="submit"
                disabled={busy || !reason.trim()}
                className="rounded-[4px] border border-[#ef4444] px-5 py-2.5 text-sm font-semibold text-[#f87171] transition-all duration-150 hover:bg-[#ef4444] hover:text-[#060d1a] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? "Rejecting..." : "Reject"}
              </button>
              <button
                type="button"
                onClick={() => setRejecting(null)}
                className="rounded-[4px] border border-[rgba(6,182,212,0.15)] px-5 py-2.5 text-sm font-semibold text-[#94a3b8] transition-all duration-150 hover:border-[#06b6d4] hover:text-[#06b6d4]"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
