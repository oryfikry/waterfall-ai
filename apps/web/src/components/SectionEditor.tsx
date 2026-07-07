"use client";

import { useState } from "react";

interface Section {
  id: number;
  title: string;
  contentMd: string;
  sortOrder: number;
}

export function SectionEditor({
  section,
  readOnly,
  onSave,
}: {
  section: Section;
  readOnly: boolean;
  onSave: (id: number, title: string, contentMd: string) => void;
}) {
  const [title, setTitle] = useState(section.title);
  const [contentMd, setContentMd] = useState(section.contentMd);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await onSave(section.id, title, contentMd);
    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={readOnly}
        className="w-full text-2xl font-bold border-b border-slate-200 py-2 focus:outline-none focus:border-emerald-500 disabled:bg-transparent"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-slate-500 mb-1">
            Markdown
          </label>
          <textarea
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            disabled={readOnly}
            className="w-full h-[60vh] border p-4 rounded font-mono text-sm focus:outline-none focus:border-emerald-500 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-500 mb-1">
            Preview
          </label>
          <div className="w-full h-[60vh] border p-4 rounded overflow-y-auto prose prose-sm max-w-none">
            <MarkdownPreview content={contentMd} />
          </div>
        </div>
      </div>

      {!readOnly && (
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save section"}
        </button>
      )}
    </form>
  );
}

function MarkdownPreview({ content }: { content: string }) {
  const html = content
    .replace(/^### (.*$)/gim, "<h3>$1</h3>")
    .replace(/^## (.*$)/gim, "<h2>$1</h2>")
    .replace(/^# (.*$)/gim, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/gim, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/gim, "<em>$1</em>")
    .replace(/`([^`]+)`/gim, "<code>$1</code>")
    .replace(/\n/gim, "<br />");

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
