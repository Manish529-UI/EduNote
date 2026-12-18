import { useState, lazy, Suspense } from "react"
import StudyHeader from "../components/StudyHeader"
import TopicForm from "../components/TopicForm"
const FinalResult = lazy(() => import("../components/FinalResult"))
export default function Notes() {
  const [result, setResult] = useState(null)
  return (
    <main className="bg-slate-50 text-slate-900 min-h-screen p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <StudyHeader />
        <TopicForm setResult={setResult} />
        {result && (
          <Suspense fallback={<p>Opening note…</p>}>
            <p role="status" className="mt-6 text-indigo-800">
              {result.cached
                ? "From your library · No credits used"
                : "Saved to your library · 10 credits used"}
            </p>
            <FinalResult
              key={result.noteId}
              noteId={result.noteId}
              result={result.data}
              topic={result.topic}
            />
          </Suspense>
        )}
      </div>
    </main>
  )
}
