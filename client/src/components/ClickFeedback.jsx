import { useEffect } from "react"

// One listener for links, native controls and buttons, including keyboard activation.
export default function ClickFeedback() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)")
    function click(e) {
      const target = e.target.closest?.("button,a,summary,input[type=checkbox]")
      if (!target || reduced.matches || target.disabled) return
      const bounds = target.getBoundingClientRect()
      const glow = document.createElement("i")
      glow.className = "click-wave"
      glow.setAttribute("aria-hidden", "true")
      glow.style.left = (e.detail ? e.clientX : bounds.left + bounds.width / 2) + "px"
      glow.style.top = (e.detail ? e.clientY : bounds.top + bounds.height / 2) + "px"
      ;(target.closest("dialog") || document.body).appendChild(glow)
      setTimeout(() => glow.remove(), 500)
    }
    document.addEventListener("click", click, true)
    return () => document.removeEventListener("click", click, true)
  }, [])
  return null
}
