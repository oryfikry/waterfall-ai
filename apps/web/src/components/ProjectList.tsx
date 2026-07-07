"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Project {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
}

const POLL_INTERVAL_MS = 5_000;

async function fetchProjects(): Promise<Project[] | null> {
  const res = await fetch("/api/projects", {
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json();
}

export function ProjectList({
  initialProjects,
}: {
  initialProjects: Project[];
}) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const interval = setInterval(async () => {
      const fresh = await fetchProjects();
      if (fresh) setProjects(fresh);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
      credentials: "include",
    });
    setLoading(false);
    if (res.ok) {
      const data = await res.json();
      setProjects([
        {
          ...data,
          description,
          createdAt: new Date().toISOString(),
        },
        ...projects,
      ]);
      setName("");
      setDescription("");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={createProject}
        className="bg-white p-4 rounded shadow space-y-3"
      >
        <h2 className="font-semibold">Create project</h2>
        <input
          type="text"
          placeholder="Project name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full border p-2 rounded"
          required
        />
        <textarea
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full border p-2 rounded"
        />
        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="bg-emerald-600 text-white px-4 py-2 rounded hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create project"}
        </button>
      </form>

      {projects.length === 0 ? (
        <p className="text-slate-600">No projects yet.</p>
      ) : (
        <ul className="space-y-3">
          {projects.map((p) => (
            <li key={p.id} className="bg-white p-4 rounded shadow hover:bg-slate-50">
              <Link href={`/dashboard/projects/${p.id}`} className="block">
                <h3 className="font-semibold text-lg">{p.name}</h3>
                {p.description && (
                  <p className="text-slate-600 text-sm mt-1">{p.description}</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
