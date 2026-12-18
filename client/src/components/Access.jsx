import { Brand } from "./StudyHeader"
import { FiEye, FiEyeOff } from "react-icons/fi"
export function Password({ label, value, update, visible, toggle, existing = false }) {
  return (
    <label>
      {label}
      <span className="password">
        <input
          required
          type={visible ? "text" : "password"}
          autoComplete={existing ? "current-password" : "new-password"}
          placeholder={existing ? "Your password" : "At least 8 characters"}
          value={value}
          onChange={(e) => update(e.target.value)}
        />
        <button
          type="button"
          aria-label={(visible ? "Hide " : "Show ") + label}
          onClick={() => toggle(!visible)}
        >
          {visible ? <FiEyeOff /> : <FiEye />}
        </button>
      </span>
    </label>
  )
}
export default function Access({ title, children }) {
  return (
    <main className="access">
      <section>
        <Brand />
        <div>
          <h1>{title}</h1>
          {children}
        </div>
      </section>
      <aside aria-hidden="true" />
    </main>
  )
}
