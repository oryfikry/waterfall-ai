"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SectionList } from "./SectionList";
import { SectionEditor } from "./SectionEditor";
import { ClarificationDialog } from "./ClarificationDialog";

interface Prd {
  id: number;
  title: string;
  status: "draft" | "in_review" | "approved";
  projectId: number;
  sections: Array<{
    id: number;
    title: string;
    contentMd: string;
    sortOrder: number;
  }>;
  clarifications: Array<{
    id: number;
    question: string;
    answer: string | null;
    sortOrder: number;
  }>;
}

export function PrdEditor({ prd, projectId }: { prd: Prd; projectId: number }) {
  const router = useRouter();
  const [sections, setSections] = useState(prd.sections);
  const [selectedSectionId, setSelectedSectionId] = useState(
    prd.sections[0]?.id ?? null,
  );
  const [status, setStatus] = useState(prd.status);
  const [showClarifications, setShowClarifications] = useState(
    prd.clarifications.some((c) => c.answer === null),
  );
  const [approving, setApproving] = useState(false);

  const selectedSection = sections.find((s) => s.id === selectedSectionId);

  async function handleSave(sectionId: number, title: string, contentMd: string) {
    const res = await fetch(`/api/prds/${prd.id}/sections/${sectionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, contentMd }),
      credentials: "include",
    });

    if (!res.ok) {
      const body = await res.json();
      alert(body.error?.message ?? "Failed to save section");
      return;
    }

    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, title, contentMd } : s)),
    );
    router.refresh();
  }

  async function handleApprove() {
    setApproving(true);
    const res = await fetch(`/api/prds/${prd.id}/approve`, {
      method: "POST",
      credentials: "include",
    });
    setApproving(false);

    if (!res.ok) {
      const body = await res.json();
      alert(body.error?.message ?? "Failed to approve PRD");
      return;
    }

    setStatus("approved");
    router.refresh();
  }

  async function handleClarificationsSubmit(answers: Record<number, string>) {
    const res = await fetch(`/api/prds/${prd.id}/clarify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: Object.entries(answers).map(([questionId, answer]) => ({
          questionId: Number(questionId),
          answer,
        })),
      }),
      credentials: "include",
    });

    if (!res.ok) {
      const body = await res.json();
      alert(body.error?.message ?? "Failed to submit answers");
      return;
    }

    const data = (await res.json()) as {
      sections: Array<{ id: number; title: string; contentMd: string; sortOrder: number }>;
    };
    setSections(data.sections);
    setSelectedSectionId(data.sections[0]?.id ?? null);
    setShowClarifications(false);
    router.refresh();
  }

  return (
    <div className="flex h-screen">
      <aside className="w-64 bg-white border-r overflow-y-auto p-4">
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="text-emerald-700 hover:underline text-sm"
        >
          ← Back to project
        </Link>
        <h1 className="text-xl font-bold mt-2 mb-4">{prd.title}</h1>
        <SectionList
          sections={sections}
          selectedId={selectedSectionId}
          onSelect={setSelectedSectionId}
        />
      </aside>

      <section className="flex-1 overflow-y-auto p-8">
        <div className="flex items-center justify-between mb-6">
          <span
            className={`px-3 py-1 rounded-full text-sm font-medium ${
              status === "approved"
                ? "bg-emerald-100 text-emerald-800"
                : status === "in_review"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-100 text-slate-800"
            }`}
          >
            {status}
          </span>
          {status !== "approved" && (
            <button
              onClick={handleApprove}
              disabled={approving}
              className="px-4 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-50"
            >
              {approving ? "Approving..." : "Approve PRD"}
            </button>
          )}
        </div>

        {selectedSection ? (
          <SectionEditor
            key={selectedSection.id}
            section={selectedSection}
            readOnly={status === "approved"}
            onSave={handleSave}
          />
        ) : (
          <p className="text-slate-600">No sections yet.</p>
        )}
      </section>

      {showClarifications && (
        <ClarificationDialog
          clarifications={prd.clarifications}
          onSubmit={handleClarificationsSubmit}
        />
      )}
    </div>
  );
}
