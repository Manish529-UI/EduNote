import { lazy, Suspense, useState } from "react"
import Markdown from "react-markdown"
import { downloadPdf } from "../services/api"
const Mermaid = lazy(() => import("./MermaidSetup"))
const Charts = lazy(() => import("./RechartSetUp"))
const components = {
  h2: ({ children }) => <h2 className="font-bold text-xl text-indigo-800 mt-7 mb-3">{children}</h2>,
  h3: ({ children }) => <h3 className="font-semibold mt-4 mb-2">{children}</h3>,
  ul: ({ children }) => <ul className="list-disc ml-6 space-y-2">{children}</ul>,
  p: ({ children }) => <p className="mb-3">{children}</p>,
  img: () => null,
  a: ({ children }) => <span>{children}</span>,
}
export default function FinalResult({ result, topic, noteId }) {
  const [quick, setQuick] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [pdf, setPdf] = useState("")
  const full = typeof result === "string" ? result : result?.notes
  const questions = result?.questions
  return (
    <article className="my-5 p-5 md:p-8 rounded-2xl bg-white border border-gray-200 leading-relaxed space-y-6 break-words">
      <div className="flex flex-wrap gap-4 items-center">
        <h1 className="text-2xl font-bold mr-auto">{topic}</h1>
        {!!result?.revisionPoints?.length && (
          <button aria-pressed={quick} className="text-indigo-700" onClick={() => setQuick(!quick)}>
            {quick ? "Full notes" : "Quick revision"}
          </button>
        )}
        <button
          disabled={pdf === "busy"}
          className="bg-indigo-700 text-white rounded-lg px-4 py-2"
          onClick={async () => {
            setDownloaded(false)
            setPdf("busy")
            try {
              await downloadPdf(noteId)
              setDownloaded(true)
              setPdf("")
            } catch {
              setPdf("Please retry your download.")
            }
          }}
        >
          {pdf === "busy" ? "Preparing…" : "Download PDF"}
        </button>
      </div>
      {downloaded && <p role="status">PDF download started</p>}
      {pdf && pdf !== "busy" && <p role="alert">{pdf}</p>}
      {!quick && (
        <Markdown skipHtml components={components}>
          {typeof full === "string" ? full : "This older note has no text section."}
        </Markdown>
      )}
      <Suspense fallback={<p>Loading visuals…</p>}>
        {result.diagram?.data && (
          <section>
            <h2 className="font-bold mb-3">Concept diagram</h2>
            <Mermaid diagram={result.diagram.data} />
          </section>
        )}
        {result.charts?.length > 0 && <Charts charts={result.charts} />}
      </Suspense>
      {!quick && questions && (
        <section>
          <h2 className="font-bold text-xl text-indigo-800">
            {result.revision ? "PYQ-style practice" : "Practice questions"}
          </h2>
          {["short", "long"].map(
            (kind) =>
              Array.isArray(questions[kind]) && (
                <div key={kind}>
                  <h3 className="font-semibold mt-4 capitalize">{kind} answers</h3>
                  <ol className="list-decimal ml-5">
                    {questions[kind].map((q, i) => (
                      <li key={i}>{String(q)}</li>
                    ))}
                  </ol>
                </div>
              ),
          )}
          {questions.diagram && <p className="mt-3">{String(questions.diagram)}</p>}
        </section>
      )}
      {result.revisionPoints?.length > 0 && (
        <section>
          <h2 className="text-xl font-bold text-indigo-800 mb-4">Last-minute revision</h2>
          {Array.isArray(result.revision) ? (
            <table className="text-left w-full">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="p-3">Concept</th>
                  <th className="p-3">Recall</th>
                </tr>
              </thead>
              <tbody>
                {result.revision.map((row, i) => (
                  <tr key={i} className="odd:bg-indigo-50">
                    <th className="p-3 align-top">{row.term}</th>
                    <td className="p-3">{row.recall}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <ul>
              {result.revisionPoints.map((p, i) => (
                <li key={i}>{String(p)}</li>
              ))}
            </ul>
          )}
        </section>
      )}
    </article>
  )
}
