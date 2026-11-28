import React, { useCallback, useEffect, useMemo, useState } from "react"
import { HiMagnifyingGlass, HiXMark } from "react-icons/hi2"
import { useSelector } from "react-redux"
import { Link, useParams, useSearchParams } from "react-router-dom"

import Footer from "../components/Common/Footer"
import CatalogFilters from "../components/core/Catalog/CatalogFilters"
import {
  DEFAULT_FILTERS,
  SORT_TABS,
  applyFilters,
  getCategoryStats,
  getTopTags,
  readFilters,
  toSlug,
  writeFilters,
} from "../components/core/Catalog/catalogUtils"
import CourseCard, { CourseCardSkeleton } from "../components/core/Catalog/Course_Card"
import CourseSlider from "../components/core/Catalog/Course_Slider"
import Reveal from "../components/core/Catalog/Reveal"
import { apiConnector } from "../services/apiConnector"
import { categories } from "../services/apis"
import { getCatalogPageData } from "../services/operations/pageAndComponntDatas"
import Error from "./Error"

const SEARCH_DEBOUNCE_MS = 300
const container = "mx-auto box-content w-full max-w-maxContentTab px-4 lg:max-w-maxContent"

function CatalogSkeleton() {
  return (
    <div className="bg-[#060d1a]">
      <div className="border-b border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] px-4">
        <div className="mx-auto flex min-h-[300px] max-w-maxContentTab animate-pulse flex-col justify-center gap-4 lg:max-w-maxContent">
          <div className="h-3 w-48 rounded bg-[#13253f]" />
          <div className="h-8 w-72 rounded bg-[#13253f]" />
          <div className="h-4 w-full max-w-[600px] rounded bg-[#13253f]" />
          <div className="mt-2 h-11 w-full max-w-[520px] rounded-md bg-[#13253f]" />
        </div>
      </div>
      <div className={`${container} grid grid-cols-1 gap-6 py-12 md:grid-cols-2 lg:grid-cols-3`}>
        {Array.from({ length: 6 }).map((_, i) => (
          <CourseCardSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}

function Stat({ value, label }) {
  return (
    <div className="flex flex-col">
      <span className="text-xl font-bold text-[#f0f9ff]">{value}</span>
      <span className="text-xs uppercase tracking-wide text-[#94a3b8]">{label}</span>
    </div>
  )
}

function Catalog() {
  const { loading } = useSelector((state) => state.profile)
  const { catalogName } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [allCategories, setAllCategories] = useState([])
  const [catalogPageData, setCatalogPageData] = useState(null)
  const [categoryId, setCategoryId] = useState("")
  const [categoryNotFound, setCategoryNotFound] = useState(false)

  const filters = useMemo(() => readFilters(searchParams), [searchParams])
  const [searchInput, setSearchInput] = useState(filters.q)

  // Fetch all categories, then find the one in the URL
  useEffect(() => {
    setCategoryNotFound(false)
    setCategoryId("")
    setCatalogPageData(null)
    let cancelled = false
    ;(async () => {
      try {
        const res = await apiConnector("GET", categories.CATEGORIES_API)
        if (cancelled) return
        const list = res?.data?.data || []
        setAllCategories(list)
        const matchedCategory = list.find((ct) => toSlug(ct.name) === catalogName)
        if (!matchedCategory) {
          setCategoryNotFound(true)
          return
        }
        setCategoryId(matchedCategory._id)
      } catch (error) {
        console.log("Could not fetch Categories.", error)
        if (!cancelled) setCategoryNotFound(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [catalogName])

  useEffect(() => {
    if (!categoryId) return
    let cancelled = false
    ;(async () => {
      const res = await getCatalogPageData(categoryId)
      if (!cancelled) setCatalogPageData(res || { success: false })
    })()
    return () => {
      cancelled = true
    }
  }, [categoryId])

  const updateFilters = useCallback(
    (patch) => {
      setSearchParams(writeFilters({ ...filters, ...patch }), { replace: true })
    },
    [filters, setSearchParams]
  )

  // Keep the search box in step when the URL changes (e.g. switching category)
  useEffect(() => {
    setSearchInput(filters.q)
  }, [filters.q])

  // Debounce typing into the URL
  useEffect(() => {
    if (searchInput === filters.q) return
    const t = setTimeout(() => updateFilters({ q: searchInput }), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [searchInput, filters.q, updateFilters])

  const selectedCategory = catalogPageData?.data?.selectedCategory
  const differentCategory = catalogPageData?.data?.differentCategory
  const mostSellingCourses = catalogPageData?.data?.mostSellingCourses || []
  const allCourses = useMemo(() => selectedCategory?.courses || [], [selectedCategory])

  const visibleCourses = useMemo(() => applyFilters(allCourses, filters), [allCourses, filters])
  const topTags = useMemo(() => getTopTags(allCourses), [allCourses])
  const stats = useMemo(() => getCategoryStats(allCourses), [allCourses])

  if (categoryNotFound) return <Error />
  if (loading || !catalogPageData) return <CatalogSkeleton />
  if (!catalogPageData.success) return <Error />

  return (
    <div className="bg-[#060d1a]">
      {/* Hero */}
      <div className="relative overflow-hidden border-b border-[rgba(6,182,212,0.15)] bg-[#0c1a2e] px-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.18),transparent_65%)]"
        />
        <div className="catalog-fade-in relative mx-auto flex min-h-[300px] max-w-maxContentTab flex-col justify-center gap-4 py-10 lg:max-w-maxContent">
          <p className="text-sm text-[#94a3b8]">
            <Link to="/" className="hover:text-[#f0f9ff]">
              Home
            </Link>
            {" / Catalog / "}
            <span className="text-[#06b6d4]">{selectedCategory?.name}</span>
          </p>
          <h1 className="text-3xl font-bold text-[#f0f9ff] lg:text-4xl">{selectedCategory?.name}</h1>
          {selectedCategory?.description && (
            <p className="max-w-[870px] text-[#94a3b8]">{selectedCategory.description}</p>
          )}

          <div className="flex flex-wrap gap-8 pt-1">
            <Stat value={stats.courseCount} label={stats.courseCount === 1 ? "Course" : "Courses"} />
            <Stat value={stats.learners.toLocaleString()} label="Learners" />
            <Stat value={stats.avgRating ? `${stats.avgRating}★` : "—"} label="Avg rating" />
          </div>

          {allCourses.length > 0 && (
            <div className="relative mt-2 w-full max-w-[520px]">
              <HiMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-[#94a3b8]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={`Search ${selectedCategory?.name} courses, instructors, tags…`}
                aria-label="Search courses"
                className="w-full rounded-md border border-[rgba(6,182,212,0.2)] bg-[#060d1a] py-2.5 pl-10 pr-10 text-sm text-[#f0f9ff] placeholder-[#64748b] outline-none transition focus:border-[#06b6d4] focus:shadow-[0_0_0_3px_rgba(6,182,212,0.15)]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#f0f9ff]"
                >
                  <HiXMark />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Category switcher */}
      {allCategories.length > 1 && (
        <div className="border-b border-[rgba(6,182,212,0.1)] bg-[#081325]">
          <div className={`${container} flex gap-2 overflow-x-auto py-3`}>
            {allCategories.map((ct) => {
              const isActive = toSlug(ct.name) === catalogName
              return (
                <Link
                  key={ct._id}
                  to={`/catalog/${toSlug(ct.name)}`}
                  aria-current={isActive ? "page" : undefined}
                  className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition-colors ${
                    isActive
                      ? "border-[#06b6d4] bg-[#06b6d4] font-semibold text-[#060d1a]"
                      : "border-[rgba(6,182,212,0.2)] text-[#94a3b8] hover:border-[#06b6d4] hover:text-[#f0f9ff]"
                  }`}
                >
                  {ct.name}
                </Link>
              )
            })}
          </div>
        </div>
      )}

      {/* Section 1: this category, filterable */}
      <div className={`${container} py-12`}>
        <div className="mb-4 text-xl font-semibold text-[#f0f9ff]">Courses to get you started</div>

        {allCourses.length === 0 ? (
          <div className="rounded-md border border-dashed border-[rgba(6,182,212,0.25)] px-6 py-16 text-center">
            <p className="text-lg font-semibold text-[#f0f9ff]">No courses here yet</p>
            <p className="mt-1 text-sm text-[#94a3b8]">
              New {selectedCategory?.name} courses are on the way. Try another category above.
            </p>
          </div>
        ) : (
          <>
            <div className="my-4 flex border-b border-b-[rgba(6,182,212,0.15)] text-sm" role="tablist">
              {SORT_TABS.map((tab) => {
                const isActive = filters.sort === tab.value
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => updateFilters({ sort: tab.value })}
                    className={`-mb-px px-4 py-2 transition-colors ${
                      isActive
                        ? "border-b-2 border-[#06b6d4] font-semibold text-[#06b6d4]"
                        : "text-[#94a3b8] hover:text-[#f0f9ff]"
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <div className="mb-8">
              <CatalogFilters
                filters={filters}
                onChange={updateFilters}
                onClear={() =>
                  setSearchParams(writeFilters({ ...DEFAULT_FILTERS, sort: filters.sort }), {
                    replace: true,
                  })
                }
                tags={topTags}
                resultCount={visibleCourses.length}
                totalCount={allCourses.length}
              />
            </div>

            {visibleCourses.length > 0 ? (
              <CourseSlider Courses={visibleCourses} />
            ) : (
              <div className="rounded-md border border-dashed border-[rgba(6,182,212,0.25)] px-6 py-16 text-center">
                <p className="text-lg font-semibold text-[#f0f9ff]">No courses match your filters</p>
                <p className="mt-1 text-sm text-[#94a3b8]">Try a different search or clear the filters.</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Section 2: another category */}
      {differentCategory?.courses?.length > 0 && (
        <Reveal className={`${container} py-12`}>
          <div className="mb-4 flex items-center justify-between gap-4">
            <div className="text-xl font-semibold text-[#f0f9ff]">
              Top courses in {differentCategory.name}
            </div>
            <Link
              to={`/catalog/${toSlug(differentCategory.name)}`}
              className="whitespace-nowrap text-sm text-[#06b6d4] hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="py-4">
            <CourseSlider Courses={differentCategory.courses} />
          </div>
        </Reveal>
      )}

      {/* Section 3: most enrolled overall */}
      {mostSellingCourses.length > 0 && (
        <Reveal className={`${container} py-12`}>
          <div className="mb-4 text-xl font-semibold text-[#f0f9ff]">Frequently Bought</div>
          <div className="grid grid-cols-1 gap-6 py-4 lg:grid-cols-2">
            {mostSellingCourses.slice(0, 4).map((course, i) => (
              <CourseCard course={course} key={course?._id || i} Height={"h-[300px]"} />
            ))}
          </div>
        </Reveal>
      )}

      <Footer />
    </div>
  )
}

export default Catalog
