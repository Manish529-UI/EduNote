import { useState, useRef } from "react"
import { Link } from "react-router-dom"
import { useSelector } from "react-redux"
import { FiArrowRight, FiArrowUpRight, FiX, FiBookOpen } from "react-icons/fi"
import StudyHeader, { Brand } from "../components/StudyHeader"
import { hasSession } from "../services/api"
const examples = [
  [
    "Biology",
    "Photosynthesis",
    "Plants use light energy to turn carbon dioxide and water into sugars. Oxygen is released as water splits during the light reactions.",
    "Inside chloroplasts",
    "Light reactions in the thylakoid membranes produce ATP and NADPH. The Calvin cycle in the stroma uses both to convert carbon dioxide into organic molecules.",
    "Why does closing stomata slow photosynthesis?",
    "Closed stomata limit carbon dioxide uptake, so the Calvin cycle has less carbon to fix.",
  ],
  [
    "Physics",
    "Atomic structure",
    "An atom contains a tiny, positively charged nucleus surrounded by electrons. The nucleus holds nearly all of the mass.",
    "Counting particles",
    "Atomic number Z counts protons. Mass number A counts protons and neutrons. Subtract Z from A to find the neutron count.",
    "How many neutrons are in carbon-14?",
    "Carbon has 6 protons, so 14 − 6 = 8 neutrons. A neutral carbon-14 atom also has 6 electrons.",
  ],
  [
    "Mathematics",
    "Quadratic equations",
    "A quadratic equation has the form ax² + bx + c = 0, where a ≠ 0. Its real roots are the x-intercepts of the parabola.",
    "Predicting the roots",
    "Compute the discriminant b² − 4ac. A positive result gives two distinct real roots, zero gives one repeated root and a negative result gives no real roots.",
    "Solve x² − 5x + 6 = 0.",
    "The discriminant is 25 − 24 = 1. Factor to get (x − 2)(x − 3) = 0, so x = 2 or x = 3.",
  ],
]
function Sketch({ i }) {
  return (
    <svg viewBox="0 0 110 100" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      {
        [
          <g key="leaf" transform="rotate(23 55 50)">
            <path d="M54 98Q57 38 54 6M55 87Q-3 61 54 6Q110 58 55 87Z" />
            {[30, 42, 54, 66, 78].map((y, j) => (
              <path
                key={y}
                d={`M55 ${y}q-11 -4 -${11 + Math.min(j, 4 - j) * 6} -17M55 ${y}q11 -4 ${11 + Math.min(j, 4 - j) * 6} -17`}
              />
            ))}
          </g>,
          <g key="atom">
            {[0, 60, 120].map((a) => (
              <g key={a} transform={`rotate(${a} 55 50)`}>
                <ellipse cx="55" cy="50" rx="45" ry="16" />
                <circle cx="100" cy="50" r="3" fill="currentColor" />
              </g>
            ))}
            <circle cx="55" cy="50" r="6" fill="currentColor" />
          </g>,
          <g key="graph">
            <path d="M9 55H102l-6 -4m6 4-6 4M55 93V6l-4 6m4-6 4 6M16 12Q55 155 94 12" />
            <path strokeDasharray="3 4" d="M28 55V14M82 55V14M20 84H90" />
            <circle cx="55" cy="84" r="3" fill="currentColor" />
          </g>,
        ][i]
      }
    </svg>
  )
}
export default function Home() {
  const user = useSelector((s) => s.user.userData)
  const member = user || hasSession()
  const [sample, setSample] = useState(examples[0])
  const dialog = useRef()
  return (
    <>
      <StudyHeader />
      <main>
        <section className="hero">
          <img
            src="/valley.webp"
            srcSet="/valley-small.webp 780w, /valley.webp 1536w"
            sizes="(max-width: 780px) 100vw, 65vw"
            alt=""
            fetchPriority="high"
          />
          <div className="wrap">
            <div className="kicker">
              {user ? "Welcome back, " + user.name?.split(" ")[0] : "AI study companion"}
            </div>
            <h1>
              Exam notes,
              <br />
              <em>made for you.</em>
            </h1>
            <p>
              Turn any topic into clear study notes with worked examples, diagrams and a printable
              revision guide.
            </p>
            <div className="actions">
              <Link to={member ? "/notes" : "/register"} className="btn">
                {member ? "Create notes" : "Get started free"} <FiArrowRight />
              </Link>
              {member ? (
                <Link to="/history">
                  <FiBookOpen /> My library
                </Link>
              ) : (
                <a href="#samples">
                  <FiBookOpen /> See a sample
                </a>
              )}
            </div>
            <small>
              {user
                ? Math.floor(user.credits / 10) + " new notes available · Free PDF exports"
                : "50 free credits · 5 full notes · No card required"}
            </small>
          </div>
        </section>
        <section className="wrap shelf" id="samples">
          <div className="kicker">From the notebook</div>
          <h2>Explore sample notes</h2>
          <div className="trio">
            {examples.map((item, i) => (
              <button
                key={item[0]}
                className="sample"
                onClick={() => {
                  setSample(item)
                  dialog.current.showModal()
                }}
              >
                <Sketch i={i} />
                <small>{item[0]}</small>
                <h3>{item[1]}</h3>
                <span>
                  Read sample <FiArrowUpRight />
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="wrap shelf guide" id="guide">
          <h2>How it works</h2>
          <div className="trio">
            {[
              ["Choose a topic", "Add your class and exam to tailor the level of detail."],
              ["Study the steps", "Follow the solution, then test yourself with practice questions."],
              [
                "Come back to revise",
                "Reopen your notes or download a PDF anytime, even at zero credits.",
              ],
            ].map(([title, text], i) => (
              <div key={title}>
                <em>0{i + 1}</em>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>
        <dialog ref={dialog} className="reading" aria-label="Sample note">
          <button aria-label="Close sample" onClick={() => dialog.current.close()}>
            <FiX />
          </button>
          <small>{sample[0]} · Sample excerpt</small>
          <h2>{sample[1]}</h2>
          <p>{sample[2]}</p>
          <b>{sample[3]}</b>
          <p>{sample[4]}</p>
          <details>
            <summary>{sample[5]}</summary>
            {sample[6]}
          </details>
          <Link className="btn" to={member ? "/notes" : "/register"}>
            Create your own notes <FiArrowRight />
          </Link>
        </dialog>
      </main>
      <footer className="bar wrap">
        <Brand />
        <a href="#root">Back to top ↑</a>
      </footer>
    </>
  )
}
