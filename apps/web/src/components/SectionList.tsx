"use client";

interface Section {
  id: number;
  title: string;
  contentMd: string;
  sortOrder: number;
}

export function SectionList({
  sections,
  selectedId,
  onSelect,
}: {
  sections: Section[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <nav className="space-y-1">
      <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-2">
        Sections
      </h2>
      {sections.map((section) => (
        <button
          key={section.id}
          onClick={() => onSelect(section.id)}
          className={`w-full text-left px-3 py-2 rounded text-sm ${
            section.id === selectedId
              ? "bg-emerald-100 text-emerald-900 font-medium"
              : "hover:bg-slate-100 text-slate-700"
          }`}
        >
          {section.title}
        </button>
      ))}
    </nav>
  );
}
