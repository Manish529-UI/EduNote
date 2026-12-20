import React from "react"
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

function RechartSetUp({ charts }) {
  if (!Array.isArray(charts)) return null
  charts = charts.filter(
    (c) =>
      ["line", "bar", "pie"].includes(c?.type) &&
      typeof c.title === "string" &&
      Array.isArray(c.data) &&
      c.data.length >= 2 &&
      c.data.length <= 20 &&
      c.data.every((p) => typeof p?.name === "string" && Number.isFinite(p.value) && p.value >= 0),
  )
  if (!charts.length) return <p>Chart data unavailable.</p>
  const COLORS = ["#5967fa", "#a679fa", "#ff994d", "#ff6775", "#06b6d4"]

  const renderChart = (chart) => {
    switch (chart.type) {
      case "bar":
        return (
          <BarChart data={chart.data}>
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {chart.data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        )
      case "line":
        return (
          <LineChart data={chart.data}>
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="value" stroke="#5967fa" strokeWidth={3} />
          </LineChart>
        )
      case "pie":
        return (
          <PieChart>
            <Tooltip />
            <Pie data={chart.data} dataKey="value" nameKey="name" outerRadius={100} label>
              {chart.data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        )
      default:
        return (
          <BarChart data={chart.data}>
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {chart.data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        )
    }
  }

  return (
    <div className="plots space-y-8">
      {charts.map((chart, index) => (
        <div key={index} className="border border-gray-200 rounded-xl p-4 bg-white">
          <h4 className="font-semibold text-gray-800 mb-3">{chart.title}</h4>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              {renderChart(chart)}
            </ResponsiveContainer>
          </div>
          <ul className="flex flex-wrap gap-3 text-sm text-slate-700">
            {chart.data.map((p, i) => (
              <li key={i}>
                {p.name} · {p.value}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export default RechartSetUp
