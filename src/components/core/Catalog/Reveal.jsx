import React, { useEffect, useRef, useState } from "react"

// Fades its children in the first time they scroll into view
function Reveal({ children, className = "", as: Tag = "div" }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.1 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag ref={ref} className={`catalog-reveal ${visible ? "is-visible" : ""} ${className}`}>
      {children}
    </Tag>
  )
}

export default Reveal
