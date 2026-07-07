export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";

interface Project {
  id: number;
  name: string;
  description: string | null;
}

interface Prd {
  id: number;
  title: string;
  status: "draft" | "in_review" | "approved";
  currentVersion: number;
  createdAt: string;
}

async function getProject(id: string, cookieHeader: string): Promise<Project> {
  const res = await fetch(
    `${process.env.API_INTERNAL_URL ?? "http://localhost:4000"}/api/projects/${id}`,
    { headers: { Cookie: cookieHeader }, cache: "no-store" },
  );
  if (res.status === 404) notFound();
  if (res.status === 401) redirect("/login");
  return res.json();
}

async function getPrds(id: string, cookieHeader: string): Promise<Prd[]> {
  const res = await fetch(
    `${process.env.API_INTERNAL_URL ?? "http://localhost:4000"}/api/projects/${id}/prds`,
    { headers: { Cookie: cookieHeader }, cache: "no-store" },
  );
  if (res.status === 401) redirect("/login");
  if (!res.ok) return [];
  return res.json();
}

export default async function ProjectPage({
  params,
}: {
  params: { id: string };
}) {
  const cookieStore = cookies();
  const cookieHeader = cookieStore.toString();
  const [project, prds] = await Promise.all([
    getProject(params.id, cookieHeader),
    getPrds(params.id, cookieHeader),
  ]);

  return (
    <main className="max-w-3xl mx-auto p-8">
      <div className="mb-8">
        <Link
          href="/dashboard"
          className="text-emerald-700 hover:underline text-sm"
        >
          ← Back to projects
        </Link>
        <h1 className="text-3xl font-bold mt-2">{project.name}</h1>
        {project.description && (
          <p className="text-slate-600 mt-1">{project.description}</p>
        )}
      </div>

      <div className="mb-6">
        <Link
          href={`/dashboard/projects/${params.id}/new-prd`}
          className="inline-block px-4 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700"
        >
          New PRD
        </Link>
      </div>

      <h2 className="text-xl font-semibold mb-4">PRDs</h2>
      {prds.length === 0 ? (
        <p className="text-slate-600">No PRDs yet.</p>
      ) : (
        <ul className="space-y-3">
          {prds.map((prd) => (
            <li key={prd.id} className="bg-white p-4 rounded shadow">
              <Link
                href={`/dashboard/prds/${prd.id}`}
                className="flex items-center justify-between"
              >
                <div>
                  <h3 className="font-semibold text-lg">{prd.title}</h3>
                  <p className="text-slate-500 text-sm">
                    Version {prd.currentVersion} ·{" "}
                    {new Date(prd.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-sm font-medium ${
                    prd.status === "approved"
                      ? "bg-emerald-100 text-emerald-800"
                      : prd.status === "in_review"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-800"
                  }`}
                >
                  {prd.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
