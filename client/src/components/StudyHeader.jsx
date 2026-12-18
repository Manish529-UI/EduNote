import { Link } from "react-router-dom"
import { useSelector } from "react-redux"
export default function StudyHeader() {
  const credits = useSelector((state) => state.user.userData.credits)
  return (
    <header className="mb-8">
      <nav className="flex flex-wrap items-center gap-5 rounded-2xl bg-slate-950 px-6 py-5 text-white">
        <Link className="mr-auto font-bold text-xl" to="/">
          Edu<span className="text-indigo-300">Note</span>
        </Link>
        <Link to="/notes">Create</Link>
        <Link to="/history">Library</Link>
        <Link
          to="/pricing"
          aria-live="polite"
          className="rounded-full bg-indigo-500/25 px-4 py-2 text-sm"
        >
          {credits} credits · {Math.floor(credits / 10)} new notes ＋
        </Link>
      </nav>
      {credits <= 10 && (
        <p role="status" className="p-3 text-center text-amber-900 bg-amber-50">
          {credits < 10 ? "Top up for your next note." : "One new note left."} Saved notes and PDF
          exports stay free.{" "}
          <Link to="/pricing" className="underline">
            View top-ups
          </Link>
        </p>
      )}
    </header>
  )
}
