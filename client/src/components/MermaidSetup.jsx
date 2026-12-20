import { useEffect, useState } from "react"
import DOMPurify from "dompurify"
import mermaid from "mermaid"

mermaid.initialize({
  theme: "base",
  themeVariables: {
    primaryColor: "#ecefff",
    primaryTextColor: "#191f54",
    primaryBorderColor: "#525dcc",
    lineColor: "#525dcc",
    secondaryColor: "#ffeede",
  },
  startOnLoad: false,
  securityLevel: "strict",
  htmlLabels: false,
})
export default function MermaidSetup({ diagram }) {
  const [url, setUrl] = useState("")
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true,
      src
    async function render() {
      if (
        typeof diagram !== "string" ||
        diagram.length > 4000 ||
        !/^(graph |flowchart |sequenceDiagram|mindmap)/.test(diagram) ||
        /%%|<|\bclick\b|https?:/i.test(diagram)
      )
        throw new Error("Unsupported diagram")
      await mermaid.parse(diagram)
      const { svg } = await mermaid.render("study-" + crypto.randomUUID(), diagram)
      if (!active) return
      const safe = DOMPurify.sanitize(svg, {
        USE_PROFILES: { svg: true, svgFilters: true },
        FORBID_TAGS: ["foreignObject", "image", "a", "script"],
      })
      src = URL.createObjectURL(new Blob([safe], { type: "image/svg+xml" }))
      setUrl(src)
    }
    render().catch(() => {
      if (active) setFailed(true)
    })
    return () => {
      active = false
      if (src) URL.revokeObjectURL(src)
    }
  }, [diagram])
  if (failed) return <pre className="whitespace-pre-wrap">{String(diagram)}</pre>
  return url ? (
    <img src={url} className="w-full max-h-[550px] object-contain" alt="Concept diagram" />
  ) : (
    <p>Drawing diagram…</p>
  )
}
