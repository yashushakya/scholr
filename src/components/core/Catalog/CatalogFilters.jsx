import React from "react"
import { HiXMark } from "react-icons/hi2"

import {
  PRICE_OPTIONS,
  RATING_OPTIONS,
  SORT_OPTIONS,
  hasActiveFilters,
} from "./catalogUtils"

const chipBase =
  "rounded-full border px-3 py-1 text-xs transition-colors duration-200 whitespace-nowrap"
const chipOn = "border-[#06b6d4] bg-[rgba(6,182,212,0.15)] text-[#06b6d4]"
const chipOff =
  "border-[rgba(6,182,212,0.15)] text-[#94a3b8] hover:border-[#06b6d4] hover:text-[#f0f9ff]"

const selectClass =
  "rounded-md border border-[rgba(6,182,212,0.2)] bg-[#0c1a2e] px-3 py-1.5 text-sm text-[#f0f9ff] outline-none focus:border-[#06b6d4]"

function CatalogFilters({ filters, onChange, onClear, tags, resultCount, totalCount }) {
  const active = hasActiveFilters(filters)

  return (
    <div className="flex flex-col gap-4 rounded-md border border-[rgba(6,182,212,0.12)] bg-[#0a1628] p-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* Price */}
        <div className="flex items-center gap-1 rounded-full border border-[rgba(6,182,212,0.15)] p-1">
          {PRICE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ price: opt.value })}
              aria-pressed={filters.price === opt.value}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filters.price === opt.value
                  ? "bg-[#06b6d4] text-[#060d1a]"
                  : "text-[#94a3b8] hover:text-[#f0f9ff]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Rating */}
        <label className="sr-only" htmlFor="catalog-rating">
          Minimum rating
        </label>
        <select
          id="catalog-rating"
          value={filters.rating}
          onChange={(e) => onChange({ rating: Number(e.target.value) })}
          className={selectClass}
        >
          {RATING_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.value ? `★ ${opt.label}` : opt.label}
            </option>
          ))}
        </select>

        {/* Sort */}
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="catalog-sort" className="text-xs text-[#94a3b8]">
            Sort by
          </label>
          <select
            id="catalog-sort"
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value })}
            className={selectClass}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tags */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => {
            const on = filters.tag.toLowerCase() === tag.toLowerCase()
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onChange({ tag: on ? "" : tag })}
                aria-pressed={on}
                className={`${chipBase} ${on ? chipOn : chipOff}`}
              >
                #{tag}
              </button>
            )
          })}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-[#94a3b8]">
        <span>
          Showing <span className="font-semibold text-[#f0f9ff]">{resultCount}</span> of{" "}
          {totalCount} courses
        </span>
        {active && (
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 text-[#06b6d4] hover:underline"
          >
            <HiXMark /> Clear filters
          </button>
        )}
      </div>
    </div>
  )
}

export default CatalogFilters
