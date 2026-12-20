import { useState, useRef } from "react"
import { Link } from "react-router-dom"
import { useSelector } from "react-redux"
import {
  FiArrowRight,
  FiArrowUpRight,
  FiX,
  FiBookOpen,
  FiPlus,
  FiCheck,
  FiPlayCircle,
  FiRefreshCw,
} from "react-icons/fi"
import StudyHeader, { Brand } from "../components/StudyHeader"
import { hasSession } from "../services/api"
import Notebook from "../scene/Notebook"
const samples = [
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
    "Biology",
    "Photosynthesis",
    "Plants use light energy to turn carbon dioxide and water into sugars. Oxygen is released as water splits during the light reactions.",
    "Inside chloroplasts",
    "Light reactions in the thylakoid membranes produce ATP and NADPH. The Calvin cycle in the stroma uses both to convert carbon dioxide into organic molecules.",
    "Why does closing stomata slow photosynthesis?",
    "Closed stomata limit carbon dioxide uptake, so the Calvin cycle has less carbon to fix.",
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
const questions = [
  [
    "What do I get for free?",
    "Your account starts with 50 credits. Each new guide uses 10 credits, including the examples, charts, diagrams and PDF export.",
  ],
  [
    "Can I keep my notes after I run out of credits?",
    "Yes. Your library stays available. Open an existing note, review its diagrams or export a PDF whenever you need it.",
  ],
  [
    "Can I use this for JEE, NEET or CBSE?",
    "Yes. Enter your class and exam with the topic. EduNote tailors the explanations and generates original practice questions. Check important facts against your textbook.",
  ],
  [
    "Do I need a subscription?",
    "No. Buy a one-time credit pack when you need more notes. There are no automatic renewals.",
  ],
]
function Sample({ item, close, next, member }) {
  const [answer, setAnswer] = useState(false)
  return (
    <div className="sample-page">
      <div className="row">
        <span className="kicker">{item[0]} · Sample</span>
        <button className="icon" aria-label="Close sample" onClick={close}>
          <FiX />
        </button>
      </div>
      <h2>{item[1]}</h2>
      <p>{item[2]}</p>
      <b>{item[3]}</b>
      <p>{item[4]}</p>
      <button className="flashcard" aria-pressed={answer} onClick={() => setAnswer(!answer)}>
        <span key={String(answer)}>
          <small>
            {answer ? "Answer" : "Test yourself"}
            <FiRefreshCw />
          </small>
          {answer ? item[6] : item[5]}
          <em>{answer ? "See question" : "Reveal answer"}</em>
        </span>
      </button>
      <div className="actions">
        <Link className="btn" to={member ? "/notes" : "/register"}>
          Create notes <FiArrowRight />
        </Link>
        <button className="textlink" onClick={next}>
          Next sample
        </button>
      </div>
    </div>
  )
}
export default function Home() {
  const user = useSelector((s) => s.user.userData)
  const member = user || hasSession()
  const [sample, setSample] = useState(-1)
  const dialog = useRef()
  function open(i) {
    setSample(i)
    dialog.current.showModal()
  }
  return (
    <>
      <StudyHeader />
      <main className="home">
        <section className="hero">
          <div className="wrap stage">
            <div className="pitch">
              <div className="eyebrow">
                <svg viewBox="0 0 24 24" width="20" fill="currentColor" aria-hidden="true">
                  <path d="M10 3Q11 12 20 13Q11 14 10 23Q9 14 0 13Q9 12 10 3M19 0Q19 5 24 5Q19 6 19 11Q18 6 13 5Q18 5 19 0" />
                </svg>
                {user ? "Welcome back, " + user.name?.split(" ")[0] : "AI-powered study notes"}
              </div>
              <h1>
                Better notes.
                <br />
                <em>
                  Less stress.
                  <svg viewBox="0 0 312 19" fill="none" aria-hidden="true">
                    <path
                      d="M3 16Q117 -1 305 7Q235 7 182 15"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </em>
              </h1>
              <p>
                Turn any topic into exam-ready notes with clear diagrams, solved examples and quick
                revision sheets.
              </p>
              <div className="actions">
                <Link className="btn" to={member ? "/notes" : "/register"}>
                  {member ? "Create notes" : "Get started free"}
                  <FiArrowRight />
                </Link>
                {member ? (
                  <Link className="outline" to="/history">
                    <FiBookOpen />
                    My library
                  </Link>
                ) : (
                  <button className="outline" onClick={() => open(0)}>
                    <FiPlayCircle />
                    View sample
                  </button>
                )}
              </div>
              <div className="perks">
                <span>
                  <FiCheck />
                  {user ? user.credits + " credits" : "50 free credits"}
                </span>
                <span>
                  <FiCheck />
                  {user ? "Free PDF exports" : "No card required"}
                </span>
              </div>
            </div>
            <Notebook samples={samples} open={open} />
          </div>
        </section>
        <section className="wrap shelf" id="samples">
          <div className="row">
            <h2>Sample notes</h2>
            <span>Pick a subject to look inside</span>
          </div>
          <div className="trio">
            {samples.map((item, i) => (
              <button key={item[0]} className="sample" onClick={() => open(i)}>
                <img width="150" height="150" src={"/covers/subject-" + i + ".webp"} alt="" />
                <small>{item[0]}</small>
                <h3>{item[1]}</h3>
                <span>
                  Read sample <FiArrowUpRight />
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="wrap guide" id="guide">
          <h2>How it works</h2>
          <div className="trio">
            {[
              ["Pick a topic", "Add your class and exam so the guide matches what you need to learn."],
              [
                "Work through it",
                "Follow each step with solved examples, diagrams and practice questions.",
              ],
              [
                "Revise anywhere",
                "Reopen your guide in the library or take a PDF with you to study offline.",
              ],
            ].map(([label, desc], i) => (
              <div key={label}>
                <span>0{i + 1}</span>
                <h3>{label}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="wrap faq" id="faq">
          <h2>Common questions</h2>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question} name="faq">
                <summary>
                  {question}
                  <FiPlus />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <dialog
          ref={dialog}
          className="reading"
          aria-label="Sample note"
          onClose={() => setSample(-1)}
          onClick={(e) => {
            if (e.target === dialog.current) dialog.current.close()
          }}
        >
          {sample >= 0 && (
            <Sample
              key={sample}
              item={samples[sample]}
              member={member}
              close={() => dialog.current.close()}
              next={() => {
                setSample((sample + 1) % samples.length)
                dialog.current.scrollTop = 0
              }}
            />
          )}
        </dialog>
      </main>
      <footer className="wrap bar">
        <Brand />
        <a href="#root">Back to top ↑</a>
      </footer>
    </>
  )
}
