import { useEffect, useRef, useState } from "react"
import { FiArrowLeft, FiArrowRight, FiPause, FiPlay } from "react-icons/fi"
export default function Notebook({ samples, open }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches)
  const stage = useRef(null)
  const motionOff = useRef(paused)
  useEffect(() => {
    motionOff.current = paused
    stage.current?.pause(paused)
  }, [paused])
  const canvas = useRef(null)
  const start = useRef(null)
  const current = useRef(0)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const node = canvas.current
    let cancelled = false
    const lost = () => {
      stage.current?.dispose()
      stage.current = null
      setReady(false)
    }
    node.addEventListener("webglcontextlost", lost)
    async function init() {
      // Keep the pre-rendered jacket until WebGL and both local typefaces are ready.
      if (!window.WebGL2RenderingContext || navigator.connection?.saveData) return
      const [{ mountStudio }] = await Promise.all([import("./studio"), document.fonts.ready])
      if (cancelled) return
      stage.current = mountStudio(node, current.current, motionOff.current)
      setReady(true)
    }
    init().catch(() => {
      if (!cancelled) lost()
    })
    return () => {
      cancelled = true
      node.removeEventListener("webglcontextlost", lost)
      stage.current?.dispose()
      stage.current = null
    }
  }, [])
  function select(i) {
    const next = (i + samples.length) % samples.length
    if (next === current.current) return
    current.current = next
    stage.current?.select(next)
    setIndex(next)
  }
  function move(e) {
    const bounds = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - bounds.left) / bounds.width) * 2 - 1
    const y = ((e.clientY - bounds.top) / bounds.height) * 2 - 1
    if (start.current && !start.current.released) {
      const dx = e.clientX - start.current.x,
        dy = e.clientY - start.current.y
      if (Math.hypot(dx, dy) > 6) start.current.dragged = true
      stage.current?.point((dx * 6) / bounds.width, (dy * 3) / bounds.height)
    } else stage.current?.point(x * 0.32, y * 0.35)
  }
  const reset = () => {
    stage.current?.point(0, 0)
  }
  const name = samples[index][0]
  const interactive = ready && !paused
  return (
    <div
      className="showcase"
      role="group"
      aria-label="Interactive notebooks"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault()
          select(index + (e.key === "ArrowRight" ? 1 : -1))
        }
      }}
    >
      <button
        className={interactive ? "model rotatable" : "model"}
        aria-label={"Read " + name + " sample"}
        aria-description="Use the left and right arrow keys to change subjects."
        title={interactive ? "Drag to rotate · Tap to read" : "Read " + name + " sample"}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={move}
        onPointerUp={() => {
          if (start.current) start.current.released = true
          reset()
        }}
        onPointerCancel={() => {
          start.current = null
          reset()
        }}
        onPointerLeave={reset}
        onClick={(e) => {
          if (e.detail === 0 || !start.current?.dragged) open(index)
          start.current = null
        }}
      >
        {!ready && <img src={"/covers/" + index + ".webp"} alt="" fetchPriority="high" />}
        <canvas ref={canvas} aria-hidden="true" style={{ opacity: ready ? 1 : 0 }} />
      </button>
      <div className="carousel">
        <button aria-label="Previous notebook" onClick={() => select(index - 1)}>
          <FiArrowLeft />
        </button>
        <button className="volume" onClick={() => open(index)} aria-live="polite">
          {name} <span>0{index + 1} / 03</span>
        </button>
        <button aria-label="Next notebook" onClick={() => select(index + 1)}>
          <FiArrowRight />
        </button>
        {ready && (
          <button
            className="play"
            aria-label={paused ? "Play animation" : "Pause animation"}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <FiPlay /> : <FiPause />}
          </button>
        )}
      </div>
    </div>
  )
}
