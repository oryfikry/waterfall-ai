"use client";

import { useState } from "react";

interface Clarification {
  id: number;
  question: string;
  answer: string | null;
}

export function ClarificationDialog({
  clarifications,
  onSubmit,
}: {
  clarifications: Clarification[];
  onSubmit: (answers: Record<number, string>) => void;
}) {
  const [answers, setAnswers] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    for (const c of clarifications) {
      initial[c.id] = c.answer ?? "";
    }
    return initial;
  });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    await onSubmit(answers);
    setSubmitting(false);
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[80vh] overflow-y-auto p-6">
        <h2 className="text-xl font-bold mb-2">A few clarifying questions</h2>
        <p className="text-slate-600 mb-6">
          We need a bit more detail before generating your PRD.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {clarifications.map((c) => (
            <div key={c.id}>
              <label className="block font-medium mb-1">{c.question}</label>
              <input
                type="text"
                value={answers[c.id] ?? ""}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [c.id]: e.target.value }))
                }
                required
                className="w-full border p-2 rounded"
              />
            </div>
          ))}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-emerald-600 text-white py-2 rounded hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting ? "Generating..." : "Generate PRD"}
          </button>
        </form>
      </div>
    </div>
  );
}
