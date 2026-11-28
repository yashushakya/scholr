import React, { useMemo } from "react"
import { Link } from "react-router-dom"

import GetAvgRating from "../../../utils/avgRating"
import RatingStars from "../../Common/RatingStars"

const NEW_COURSE_DAYS = 30
const BESTSELLER_MIN_STUDENTS = 10

// Badge shown on the thumbnail, worked out from the course data
function getBadge(course) {
  const students = course?.studentsEnroled?.length || 0
  if (students >= BESTSELLER_MIN_STUDENTS) {
    return { label: "Bestseller", className: "bg-[#fbbf24] text-[#060d1a]" }
  }
  const ageDays = (Date.now() - new Date(course?.createdAt).getTime()) / 86400000
  if (ageDays <= NEW_COURSE_DAYS) {
    return { label: "New", className: "bg-[#06b6d4] text-[#060d1a]" }
  }
  return null
}

function Course_Card({ course, Height }) {
  const avgReviewCount = useMemo(
    () => GetAvgRating(course?.ratingAndReviews || []),
    [course]
  )
  const badge = getBadge(course)
  const students = course?.studentsEnroled?.length || 0
  const instructorName = [course?.instructor?.firstName, course?.instructor?.lastName]
    .filter(Boolean)
    .join(" ")

  return (
    <Link to={`/courses/${course._id}`} className="group block h-full">
      <div className="flex h-full flex-col overflow-hidden rounded-[6px] border border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] transition-all duration-300 group-hover:-translate-y-1 group-hover:border-[#06b6d4] group-hover:shadow-[0_12px_30px_-12px_rgba(6,182,212,0.45)]">
        <div className="relative overflow-hidden">
          <img
            src={course?.thumbnail}
            alt={course?.courseName || "Course thumbnail"}
            loading="lazy"
            className={`${Height} w-full object-cover transition-transform duration-500 group-hover:scale-105`}
          />
          {badge && (
            <span
              className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${badge.className}`}
            >
              {badge.label}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 px-3 py-3">
          <p
            className="overflow-hidden text-sm font-semibold text-[#f0f9ff] transition-colors group-hover:text-[#06b6d4]"
            style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}
          >
            {course?.courseName}
          </p>
          {instructorName && (
            <p className="text-xs text-[#94a3b8]">{instructorName}</p>
          )}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#06b6d4]">
              {avgReviewCount || 0}
            </span>
            <RatingStars Review_Count={avgReviewCount} Star_Size={16} />
            <span className="text-xs text-[#94a3b8]">
              ({course?.ratingAndReviews?.length || 0})
            </span>
          </div>
          <div className="mt-auto flex items-center justify-between pt-1">
            <p className="font-bold text-[#06b6d4]">
              {Number(course?.price) === 0 ? "Free" : `Rs. ${course?.price}`}
            </p>
            <span className="text-xs text-[#94a3b8]">
              {students} {students === 1 ? "student" : "students"}
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}

export function CourseCardSkeleton({ Height = "h-[250px]" }) {
  return (
    <div className="animate-pulse overflow-hidden rounded-[6px] border border-[rgba(6,182,212,0.1)] bg-[#0c1a2e]">
      <div className={`${Height} w-full bg-[#13253f]`} />
      <div className="flex flex-col gap-3 px-3 py-4">
        <div className="h-4 w-3/4 rounded bg-[#13253f]" />
        <div className="h-3 w-1/3 rounded bg-[#13253f]" />
        <div className="h-3 w-1/2 rounded bg-[#13253f]" />
        <div className="h-4 w-1/4 rounded bg-[#13253f]" />
      </div>
    </div>
  )
}

export default Course_Card
