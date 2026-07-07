export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ProjectList } from "@/components/ProjectList";

async function getProjects() {
  const cookieStore = cookies();
  const res = await fetch(
    `${process.env.API_INTERNAL_URL ?? "http://localhost:4000"}/api/projects`,
    {
      headers: { Cookie: cookieStore.toString() },
      cache: "no-store",
    },
  );
  if (res.status === 401) return null;
  return res.json();
}

export default async function DashboardPage() {
  const projects = await getProjects();
  if (projects === null) redirect("/login");

  return (
    <main className="max-w-3xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">Your projects</h1>
      <ProjectList initialProjects={projects} />
    </main>
  );
}
