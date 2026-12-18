import { buildPrompt, parseNotes, responseJsonSchema } from "../utils/promptBuilder.js"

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
  const primaryGroq = env.GROQ_MODEL || "openai/gpt-oss-120b"
  const primaryGemini = env.GEMINI_MODEL || "gemini-3.5-flash-lite"
  const attempts = [
    {
      name: "Groq",
      models: [
        primaryGroq,
        primaryGroq === "openai/gpt-oss-120b" ? "openai/gpt-oss-20b" : "openai/gpt-oss-120b",
      ],
      key: env.GROQ_API_KEY,
      url: "https://api.groq.com/openai/v1/chat/completions",
      body: {
        messages: [{ role: "user", content: prompt }],
        stream: true,
        response_format: { type: "json_object" },
        temperature: 0.25,
        max_completion_tokens: 5500,
      },
    },
    {
      name: "Gemini",
      models: [
        primaryGemini,
        primaryGemini === "gemini-3.5-flash-lite" ? "gemini-3.6-flash" : "gemini-3.5-flash-lite",
      ],
      key: env.GEMINI_API_KEY,
      url: (model) =>
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(model) +
        ":streamGenerateContent?alt=sse",
      body: {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseJsonSchema,
          responseMimeType: "application/json",
          temperature: 0.25,
          maxOutputTokens: 6500,
        },
      },
    },
  ]
  const failures = []
  for (const provider of attempts) {
    const { name, key, models } = provider
    if (!key) continue
    const groq = name === "Groq"
    const budget = AbortSignal.timeout(groq ? 30000 : 45000)
    for (const [index, model] of models.entries()) {
      signal.throwIfAborted()
      if (budget.aborted) break
      const start = Date.now()
      const url = groq ? provider.url : provider.url(model)
      const body = groq ? { ...provider.body, model } : provider.body
      if (groq && model.startsWith("openai/gpt-oss-")) body.reasoning_effort = "low"
      emit({ type: "provider", name })
      try {
        const deadline = AbortSignal.any([
          signal,
          budget,
          index ? budget : AbortSignal.timeout(groq ? 21000 : 27000),
        ])
        const send = (payload) =>
          fetch(url, {
            method: "POST",
            body: JSON.stringify(payload),
            headers: {
              "Content-Type": "application/json",
              ...(groq ? { Authorization: "Bearer " + key } : { "x-goog-api-key": key }),
            },
            signal: deadline,
          })
        let response = await send(body)
        if (response.status === 400) {
          // Retry a rejected structured-output option once within the original time budget.
          await response.body?.cancel()
          const plain = structuredClone(body)
          if (groq) delete plain.response_format
          else delete plain.generationConfig.responseJsonSchema
          response = await send(plain)
        }
        const result = await consume(response, groq, emit)
        console.info({ provider: name, model, ms: Date.now() - start, status: "ok" })
        return result
      } catch (e) {
        signal.throwIfAborted()
        const reason = /^HTTP \d+$/.test(e.message)
          ? e.message
          : e.name === "TimeoutError"
            ? "timeout"
            : e.name === "TypeError"
              ? "network"
              : "output"
        failures.push(reason)
        console.warn({
          reason,
          fields: e.issues?.slice(0, 5).map((i) => [i.path.join("."), i.code]),
          check: [
            "Insufficient detail",
            "Repeated study material",
            "Missing sequence actions",
            "Duplicate nodes",
          ].includes(e.message)
            ? e.message
            : undefined,
          provider: name,
          model,
          ms: Date.now() - start,
          status: e.name,
          http: /^HTTP \d+$/.test(e.message) ? e.message : undefined,
        })
        // Switch models only for availability failures. Never retry credentials or quota errors here.
        if (!["HTTP 404", "HTTP 500", "HTTP 502", "HTTP 503", "HTTP 504", "timeout"].includes(reason))
          break
      }
    }
  }
  const hint = failures.includes("output")
    ? "The AI returned incomplete notes. Try again."
    : failures.includes("HTTP 429")
      ? "AI request limit reached. Please retry later."
      : failures.includes("timeout")
        ? "AI generation timed out. Please retry."
        : "AI service unavailable. Please contact support if this continues."
  throw Object.assign(new Error("Generation failed"), {
    status: 502,
    publicMessage: hint + " No credits spent.",
  })
}
