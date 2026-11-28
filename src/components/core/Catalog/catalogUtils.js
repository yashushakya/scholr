import GetAvgRating from "../../../utils/avgRating"

export const SORT_OPTIONS = [
  { value: "popular", label: "Most Popular" },
  { value: "new", label: "Newest" },
  { value: "rating", label: "Highest Rated" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
]

// The tabs above the grid are shortcuts for the first three sort options
export const SORT_TABS = SORT_OPTIONS.slice(0, 3)

export const PRICE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "free", label: "Free" },
  { value: "paid", label: "Paid" },
]

export const RATING_OPTIONS = [
  { value: 0, label: "Any rating" },
  { value: 3, label: "3.0 & up" },
  { value: 4, label: "4.0 & up" },
  { value: 4.5, label: "4.5 & up" },
]

export const DEFAULT_FILTERS = {
  q: "",
  sort: "popular",
  price: "all",
  rating: 0,
  tag: "",
}

// Reads filters from URL search params, falling back to defaults for bad values
export function readFilters(searchParams) {
  const sort = searchParams.get("sort")
  const price = searchParams.get("price")
  const rating = Number(searchParams.get("rating"))
  return {
    q: searchParams.get("q") || "",
    sort: SORT_OPTIONS.some((o) => o.value === sort) ? sort : DEFAULT_FILTERS.sort,
    price: PRICE_OPTIONS.some((o) => o.value === price) ? price : DEFAULT_FILTERS.price,
    rating: RATING_OPTIONS.some((o) => o.value === rating) ? rating : DEFAULT_FILTERS.rating,
    tag: searchParams.get("tag") || "",
  }
}

// Writes only non-default filters, so a plain catalog URL stays clean
export function writeFilters(filters) {
  const params = {}
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== DEFAULT_FILTERS[key] && value !== "") params[key] = String(value)
  })
  return params
}

export function hasActiveFilters(filters) {
  return (
    filters.q !== "" ||
    filters.price !== DEFAULT_FILTERS.price ||
    filters.rating !== DEFAULT_FILTERS.rating ||
    filters.tag !== ""
  )
}

const avg = (course) => GetAvgRating(course?.ratingAndReviews || [])
const students = (course) => course?.studentsEnroled?.length || 0
const created = (course) => new Date(course?.createdAt || 0).getTime()

// Popularity: enrolments first, then how well and how often it is rated
const popularity = (course) =>
  students(course) * 10 + avg(course) * (course?.ratingAndReviews?.length || 0)

const SORTERS = {
  popular: (a, b) => popularity(b) - popularity(a),
  new: (a, b) => created(b) - created(a),
  rating: (a, b) =>
    avg(b) - avg(a) ||
    (b?.ratingAndReviews?.length || 0) - (a?.ratingAndReviews?.length || 0),
  "price-asc": (a, b) => (a?.price || 0) - (b?.price || 0),
  "price-desc": (a, b) => (b?.price || 0) - (a?.price || 0),
}

export function applyFilters(courses, filters) {
  const q = filters.q.trim().toLowerCase()
  const tag = filters.tag.toLowerCase()

  return (courses || [])
    .filter((course) => {
      if (q) {
        const instructor = `${course?.instructor?.firstName || ""} ${course?.instructor?.lastName || ""}`
        const haystack = [
          course?.courseName,
          course?.courseDescription,
          instructor,
          ...(course?.tag || []),
        ]
          .join(" ")
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      const price = Number(course?.price) || 0
      if (filters.price === "free" && price !== 0) return false
      if (filters.price === "paid" && price === 0) return false
      if (filters.rating && avg(course) < filters.rating) return false
      if (tag && !(course?.tag || []).some((t) => t.toLowerCase() === tag)) return false
      return true
    })
    .sort(SORTERS[filters.sort] || SORTERS.popular)
}

// Most common tags across the courses, for the tag chips
export function getTopTags(courses, limit = 10) {
  const counts = new Map()
  ;(courses || []).forEach((course) => {
    new Set((course?.tag || []).map((t) => t.trim()).filter(Boolean)).forEach((t) => {
      const key = t.toLowerCase()
      const entry = counts.get(key) || { label: t, count: 0 }
      entry.count += 1
      counts.set(key, entry)
    })
  })
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((e) => e.label)
}

export function getCategoryStats(courses) {
  const list = courses || []
  const learners = list.reduce((sum, c) => sum + students(c), 0)
  const rated = list.filter((c) => c?.ratingAndReviews?.length)
  const avgRating = rated.length
    ? Math.round((rated.reduce((sum, c) => sum + avg(c), 0) / rated.length) * 10) / 10
    : 0
  return { courseCount: list.length, learners, avgRating }
}

export const toSlug = (name = "") => name.split(" ").join("-").toLowerCase()
