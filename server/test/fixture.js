export const example = {
  definition:
    "Binary search finds a target in a sorted random access array by repeatedly halving the search interval.",
  principles: [
    "Sorting is necessary because each comparison discards an entire half. If the array is unsorted, a discarded value could still be the target.",
    "Loop invariant: if a match exists, at least one occurrence stays within the active interval. Initially all indices are included. Each comparison preserves this property.",
    "At most half of the candidates survive each iteration. Starting with n elements, after k probes there are at most floor(n / 2^k) remaining. Setting this below one yields logarithmic time.",
  ],
  steps: [
    "Set low to zero and high to length minus one.",
    "Compute mid as low plus floor((high - low) / 2) to avoid adding two large indices. If the middle value equals the target, return mid.",
    "If the middle value is smaller, set low to mid + 1. Otherwise set high to mid - 1. Stop when low exceeds high and report that the value is missing.",
  ],
  pitfalls: [
    "An empty range means no match.",
    "With duplicates, save a matching index and continue to its left if the question asks for the first occurrence. Returning immediately could give a later position.",
  ],
  examples: [
    {
      problem: "Find 5 in [1,3,5]",
      solution:
        "Compare 3 at index 1. Keep the right half. Now low and high are both 2. Index 2 contains 5, so return 2. Check the original array at index 2 to verify the result.",
    },
    {
      problem: "Find 2 in [1,3]",
      solution:
        "Compare 1 at index 0, then raise low to 1. Compare 3 at index 1, then lower high to 0. Because low is now greater than high, the range is empty and the target is absent.",
    },
  ],
  questions: {
    short: ["Why sort?", "Why halve?"],
    long: ["Derive the worst case.", "Trace the algorithm."],
    diagram: "Draw the interval updates.",
  },
  revision: ["Input", "Best case", "Worst case", "Space"].map((term, i) => ({
    term,
    recall: ["Sorted array", "O(1)", "O(log n)", "O(1) iterative"][i],
  })),
  diagram: {
    type: "flowchart",
    messages: ["Check midpoint", "Discard half"],
    labels: ["Check bounds", "Compare midpoint", "Narrow range"],
  },
  chart: {
    type: "bar",
    title: "Worst case comparisons",
    data: [
      { name: "Size 7", value: 3 },
      { name: "Size 15", value: 4 },
    ],
  },
}
export function fakeStream(groq, content = example) {
  const raw = JSON.stringify(content)
  const data = [raw.slice(0, 130), raw.slice(130)]
    .map(
      (text) =>
        "data: " +
        JSON.stringify(
          groq
            ? { choices: [{ delta: { content: text } }] }
            : { candidates: [{ content: { parts: [{ text }] } }] },
        ) +
        "\r\n\r\n",
    )
    .join("")
  return new Response(data)
}
