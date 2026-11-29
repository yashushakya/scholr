import { useEffect, useRef, useState } from "react"
import { HiOutlineSparkles } from "react-icons/hi2"
import { useSelector } from "react-redux"
import { useNavigate } from "react-router-dom"

import { askDoubt } from "../../../services/operations/courseDoubtAPI"

const formatTime = (sec) => {
  const s = Math.floor(sec || 0)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, "0")
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`
}

// Rendered only inside the enrolled-student player page (ViewCourse).
// The server independently checks enrollment on every question.
export default function DoubtPanel({
  courseId,
  currentSubSectionId,
  onSeek,
}) {
  const { token } = useSelector((state) => state.auth)
  const { courseSectionData } = useSelector((state) => state.viewCourse)
  const navigate = useNavigate()

  const [question, setQuestion] = useState("")
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [messages, loading])

  const handleAsk = async (e) => {
    e.preventDefault()
    const text = question.trim()
    if (!text || loading) return

    const history = messages
      .filter((m) => !m.error)
      .map((m) => ({ role: m.role, content: m.content }))
    setMessages((prev) => [...prev, { role: "user", content: text }])
    setQuestion("")
    setLoading(true)
    const result = await askDoubt(courseId, text, history, token)
    setMessages((prev) => [
      ...prev,
      result.error
        ? { role: "assistant", content: result.error, error: true }
        : { role: "assistant", content: result.answer, sources: result.sources },
    ])
    setLoading(false)
  }

  const openSource = (source) => {
    if (source.subSectionId === currentSubSectionId) {
      onSeek?.(source.startSec)
      return
    }
    const section = courseSectionData.find((sec) =>
      sec.subSection.some((sub) => sub._id === source.subSectionId)
    )
    if (section) {
      navigate(
        `/view-course/${courseId}/section/${section._id}/sub-section/${source.subSectionId}`
      )
    }
  }

  return (
    <div className="mb-10 rounded-[4px] border border-[rgba(6,182,212,0.15)] p-6">
      <p className="flex items-center gap-2 text-2xl font-semibold text-[#f0f9ff]">
        <HiOutlineSparkles className="text-[#06b6d4]" />
        Ask a Doubt
      </p>
      <p className="mt-1 text-sm text-[#94a3b8]">
        Answers come from this course's lecture videos.
      </p>

      {messages.length > 0 && (
        <div className="mt-4 flex max-h-[420px] flex-col gap-3 overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`rounded-[4px] border p-3 text-sm ${
                m.role === "user"
                  ? "self-end border-[#06b6d4] bg-[#0c1a2e] text-[#f0f9ff]"
                  : m.error
                  ? "border-red-500/40 text-red-300"
                  : "border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] text-[#e2e8f0]"
              }`}
            >
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.sources?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {m.sources.slice(0, 3).map((s, j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => openSource(s)}
                      className="rounded-[4px] border border-[rgba(6,182,212,0.3)] px-2 py-1 text-xs text-[#06b6d4] hover:bg-[#06b6d4] hover:text-[#060d1a]"
                    >
                      {s.title || "Lecture"} · {formatTime(s.startSec)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {loading && <p className="text-sm text-[#94a3b8]">Thinking...</p>}
          <div ref={endRef} />
        </div>
      )}

      <form onSubmit={handleAsk} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={question}
          maxLength={500}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about anything covered in the lectures"
          className="flex-1 rounded-[4px] border border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] px-4 py-3 text-[#f0f9ff] outline-none placeholder:text-[#64748b] focus:border-[#06b6d4]"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="rounded-[4px] border border-[#06b6d4] bg-transparent px-5 py-2.5 text-sm font-semibold text-[#06b6d4] transition-all duration-150 hover:bg-[#06b6d4] hover:text-[#060d1a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Thinking..." : "Ask"}
        </button>
      </form>
    </div>
  )
}
