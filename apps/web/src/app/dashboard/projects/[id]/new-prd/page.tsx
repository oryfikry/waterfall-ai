"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewPrdPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/prds/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: Number(params.id),
        description,
      }),
      credentials: "include",
    });

    setLoading(false);

    if (!res.ok) {
      const body = await res.json();
      setError(body.error?.message ?? "Failed to create PRD");
      return;
    }

    const data = (await res.json()) as { id: number };
    router.push(`/dashboard/prds/${data.id}`);
  }

  return (
    <main className="max-w-2xl mx-auto p-8">
      <Link
        href={`/dashboard/projects/${params.id}`}
        className="text-emerald-700 hover:underline text-sm"
      >
        ← Back to project
      </Link>
      <h1 className="text-3xl font-bold mt-2 mb-6">Create new PRD</h1>

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded shadow space-y-4">
        <div>
          <label className="block font-medium mb-1">Product description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border p-3 rounded min-h-[200px]"
            placeholder="Describe your product idea in detail..."
            required
            minLength={30}
            maxLength={10000}
          />
          <p className="text-slate-500 text-sm mt-1">
            {description.length} / 10000 characters (minimum 30)
          </p>
        </div>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading || description.length < 30}
          className="w-full bg-emerald-600 text-white py-2 rounded hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Generating..." : "Generate PRD"}
        </button>
      </form>
    </main>
  );
}
