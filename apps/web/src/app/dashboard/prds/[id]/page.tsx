export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { PrdEditor } from "@/components/PrdEditor";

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

async function getPrd(id: string, cookieHeader: string): Promise<Prd> {
  const res = await fetch(
    `${process.env.API_INTERNAL_URL ?? "http://localhost:4000"}/api/prds/${id}`,
    { headers: { Cookie: cookieHeader }, cache: "no-store" },
  );
  if (res.status === 404) notFound();
  if (res.status === 401) redirect("/login");
  return res.json();
}

export default async function PrdPage({
  params,
}: {
  params: { id: string };
}) {
  const cookieStore = cookies();
  const prd = await getPrd(params.id, cookieStore.toString());

  return (
    <main className="min-h-screen">
      <PrdEditor prd={prd} projectId={prd.projectId} />
    </main>
  );
}
