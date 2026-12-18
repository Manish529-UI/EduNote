import { buildPrompt, parseNotes } from "../utils/promptBuilder.js"

async function consume(response, groq, emit) {
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error("HTTP " + response.status)
  }
  let buffer = "",
    raw = "",
    sent = false
  function line(value) {
    if (!value.startsWith("data:")) return
    const data = value.slice(5).trim()
    if (!data || data === "[DONE]") return
    const event = JSON.parse(data)
    if (event.error) throw new Error("Stream failed")
    const delta = groq
      ? event.choices?.[0]?.delta?.content
      : event.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought)
          .map((p) => p.text)
          .join("")
    if (typeof delta !== "string") return
    raw += delta
    if (raw.length > 64000) throw new Error("Output too large")
    // Only a bounded, complete plain-text field is shown before validation.
    if (!sent) {
      const match = raw.slice(0, 2300).match(/"definition"\s*:\s*("(?:[^"\\]|\\.)*")/)
      if (match) {
        emit({ type: "definition", text: JSON.parse(match[1]) })
        sent = true
      }
    }
  }
  for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
    buffer += part
    if (buffer.length > 256000) throw new Error("Event too large")
    const lines = buffer.split("\n")
    buffer = lines.pop()
    lines.forEach(line)
  }
  line(buffer)
  const parsed = parseNotes(raw)
  const { default: mermaid } = await import("mermaid")
  await mermaid.parse(parsed.diagram.data)
  return parsed
}

export async function generateContent(input, emit, signal) {
  const prompt = buildPrompt(input)
  const env = process.env
  const attempts = [
    {
      name: "Groq",
      key: env.GROQ_API_KEY,
      url: "https://api.groq.com/openai/v1/chat/completions",
      body: {
        model: env.GROQ_MODEL || "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
        stream: true,
        response_format: { type: "json_object" },
        temperature: 0.25,
        max_completion_tokens: 5500,
      },
    },
    {
      name: "Gemini",
      key: env.GEMINI_API_KEY,
      url:
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(env.GEMINI_MODEL || "gemini-flash-latest") +
        ":streamGenerateContent?alt=sse",
      body: {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.25,
          maxOutputTokens: 6500,
        },
      },
    },
  ]
  for (const { name, key, url, body } of attempts) {
    if (!key) continue
    signal.throwIfAborted()
    const start = Date.now()
    const groq = name === "Groq"
    emit({ type: "provider", name })
    try {
      const response = await fetch(url, {
        method: "POST",
        body: JSON.stringify(body),
        headers: {
          "Content-Type": "application/json",
          ...(groq ? { Authorization: "Bearer " + key } : { "x-goog-api-key": key }),
        },
        signal: AbortSignal.any([signal, AbortSignal.timeout(groq ? 30000 : 40000)]),
      })
      const result = await consume(response, groq, emit)
      console.info({ provider: name, ms: Date.now() - start, status: "ok" })
      return result
    } catch (e) {
      console.warn({
        provider: name,
        ms: Date.now() - start,
        status: e.name,
        http: /^HTTP \d+$/.test(e.message) ? e.message : undefined,
      })
    }
  }
  throw Object.assign(new Error("Generation failed"), { status: 502 })
}
