import { Link, NavLink } from "react-router-dom"
import { useSelector } from "react-redux"
import { FiArrowUpRight, FiPlus, FiLogOut } from "react-icons/fi"
import { signOut, hasSession } from "../services/api"
export function Brand() {
  return (
    <Link to="/" className="brand">
      <img alt="" src="/book.svg" width="36" />
      EduNote
    </Link>
  )
}
export default function StudyHeader({ showWarning = true }) {
  const user = useSelector((s) => s.user.userData)
  return (
    <header className="mast">
      <nav className="wrap bar">
        <Brand />
        {user ? (
          <>
            <div className="navlinks">
              <NavLink to="/">Home</NavLink>
              <NavLink to="/notes">Create</NavLink>
              <NavLink to="/history">Library</NavLink>
            </div>
            <Link to="/pricing" className="balance" aria-live="polite">
              {user.credits} credits <FiPlus />
            </Link>
            <details className="account">
              <summary aria-label="Account">{user.name?.[0]?.toUpperCase() || "E"}</summary>
              <div>
                <b>{user.name}</b>
                <p>{Math.floor(user.credits / 10)} new notes available</p>
                <button onClick={() => signOut().catch(() => location.reload())}>
                  <FiLogOut /> Sign out
                </button>
              </div>
            </details>
          </>
        ) : hasSession() ? (
          <Link className="btn" to="/notes">
            My workspace
          </Link>
        ) : (
          <>
            <div className="navlinks">
              <a href="#samples">Sample notes</a>
              <a href="#guide">How it works</a>
            </div>
            <Link to="/auth">Sign in</Link>
            <Link className="btn" to="/register">
              Start free <FiArrowUpRight />
            </Link>
          </>
        )}
      </nav>
      {showWarning && user?.credits <= 10 && (
        <p role="status" className="warning">
          {user.credits < 10 ? "Top up for your next note." : "One new note left."} Saved notes and PDF
          exports stay free. <Link to="/pricing">View top-ups</Link>
        </p>
      )}
    </header>
  )
}
