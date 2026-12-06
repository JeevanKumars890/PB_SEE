import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, TrendingDown } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { exportDoctorPdfReport } from "../lib/pdfReport";

export default function ReportsPage() {
  const { activePatient, medicines, doseLogs, symptoms, interactions, adherenceRate } = useApp();

  const chartData = useMemo(() => {
    const byDate = {};
    doseLogs.forEach((d) => {
      if (!byDate[d.local_date]) {
        byDate[d.local_date] = { date: d.local_date.slice(5), taken: 0, missed: 0, skipped: 0, total: 0 };
      }
      if (d.status === "taken") byDate[d.local_date].taken += 1;
      if (d.status === "missed") byDate[d.local_date].missed += 1;
      if (d.status === "skipped") byDate[d.local_date].skipped += 1;
      if (["taken", "missed", "skipped"].includes(d.status)) byDate[d.local_date].total += 1;
    });

    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-10)
      .map(([, v]) => ({
        ...v,
        rate: v.total > 0 ? Math.round((v.taken / v.total) * 100) : 100,
      }));
  }, [doseLogs]);

  const nightMissedCount = doseLogs.filter(
    (d) => d.slot_label === "night" && d.status === "missed"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">
            Adherence Analytics & Doctor PDF Report
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Weekly trends for {activePatient?.full_name} — exportable as a clinical summary PDF.
          </p>
        </div>

        <button
          onClick={() =>
            exportDoctorPdfReport({
              patient: activePatient,
              medicines,
              doseLogs,
              symptoms,
              interactions,
              adherenceRate,
            })
          }
          className="btn-elder bg-teal-600 hover:bg-teal-700 text-white"
        >
          <Download className="w-5 h-5" />
          Export Doctor PDF Report
        </button>
      </div>

      {/* Automated Trend Alert */}
      {nightMissedCount > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-center gap-3 text-sm text-amber-900 dark:text-amber-200">
          <TrendingDown className="w-5 h-5 text-amber-600 shrink-0" />
          <span>
            <strong>Trend Insight:</strong> {nightMissedCount} evening/night dose(s) were missed
            recently. Shifting bedtime reminders 30 minutes earlier often improves evening adherence.
          </span>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-lg font-display font-bold">Daily Dose Breakdown (Taken vs Missed)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="taken" name="Taken" fill="#0d9488" radius={[6, 6, 0, 0]} />
                <Bar dataKey="missed" name="Missed" fill="#e11d48" radius={[6, 6, 0, 0]} />
                <Bar dataKey="skipped" name="Skipped" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-lg font-display font-bold">Adherence Score Trend (%)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="rate"
                  name="Adherence %"
                  stroke="#0d9488"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
