import { Link, NavLink } from "react-router-dom"
import { useEffect, useRef, useState } from "react"
import { useSelector } from "react-redux"
import {
  FiArrowUpRight,
  FiPlus,
  FiLogOut,
  FiMoon,
  FiSun,
  FiMenu,
  FiX,
  FiHome,
  FiEdit3,
  FiBookOpen,
} from "react-icons/fi"
import { signOut, hasSession } from "../services/api"

export function Brand() {
  return (
    <Link to="/" className="brand">
      <img alt="" src="/book.svg" width="38" height="38" />
      EduNote
    </Link>
  )
}
export function Theme() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark")
  return (
    <button
      className="icon"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        const theme = dark ? "light" : "dark"
        document.documentElement.dataset.theme = theme
        setDark(!dark)
        try {
          localStorage.setItem("edunote-theme", theme)
        } catch {
          /* Private browsing */
        }
      }}
    >
      {dark ? <FiSun /> : <FiMoon />}
    </button>
  )
}
export default function StudyHeader({ showWarning = true }) {
  const user = useSelector((s) => s.user.userData)
  const [menu, setMenu] = useState(false)
  const nav = useRef()
  const account = useRef()
  useEffect(() => {
    function close(e) {
      if (e.type === "keydown" && e.key !== "Escape") return
      if (!nav.current?.contains(e.target) || e.type === "keydown") setMenu(false)
      if (account.current && (!account.current.contains(e.target) || e.type === "keydown"))
        account.current.open = false
    }
    document.addEventListener("pointerdown", close)
    document.addEventListener("keydown", close)
    return () => {
      document.removeEventListener("pointerdown", close)
      document.removeEventListener("keydown", close)
    }
  }, [])
  return (
    <header className="mast">
      <nav ref={nav} className="wrap bar">
        <Brand />
        {user ? (
          <>
            <div className="navlinks member">
              <NavLink to="/">
                <FiHome />
                Home
              </NavLink>
              <NavLink to="/notes">
                <FiEdit3 />
                Create
              </NavLink>
              <NavLink to="/history">
                <FiBookOpen />
                Library
              </NavLink>
            </div>
            <Theme />
            <Link to="/pricing" className="balance" aria-live="polite">
              {user.credits} credits <FiPlus />
            </Link>
            <details className="account" ref={account}>
              <summary aria-label="Account">{user.name?.[0]?.toUpperCase() || "E"}</summary>
              <div>
                <b>{user.name}</b>
                <p>{Math.floor(user.credits / 10)} new notes available</p>
                <button onClick={() => signOut().catch(() => location.reload())}>
                  <FiLogOut />
                  Sign out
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
            <div
              id="home-links"
              className={"navlinks guest" + (menu ? " expanded" : "")}
              onClick={() => setMenu(false)}
            >
              <a href="#root">Home</a>
              <a href="#samples">Sample notes</a>
              <a href="#guide">How it works</a>
              <a href="#faq">FAQ</a>
            </div>
            <Theme />
            <Link to="/auth" className="signin">
              Sign in
            </Link>
            <Link className="btn" to="/register">
              Start free <FiArrowUpRight />
            </Link>
            <button
              className="icon burger"
              aria-label="Menu"
              aria-controls="home-links"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <FiX /> : <FiMenu />}
            </button>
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
