import React from "react";

export default function PillAvatar({ color = "#e2e8f0", shape = "round", size = "md" }) {
  const dims = size === "lg" ? "w-14 h-14" : "w-11 h-11";
  return (
    <div
      className={`${dims} rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {shape === "oval" ? (
        <div
          className="w-8 h-4 rounded-full border border-slate-400/60 shadow-inner flex items-center justify-center"
          style={{ backgroundColor: color }}
        >
          <div className="w-px h-3 bg-slate-400/60" />
        </div>
      ) : (
        <div
          className="w-6 h-6 rounded-full border border-slate-400/60 shadow-inner flex items-center justify-center"
          style={{ backgroundColor: color }}
        >
          <div className="w-4 h-px bg-slate-400/60" />
        </div>
      )}
    </div>
  );
}
