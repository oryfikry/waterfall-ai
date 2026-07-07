import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold">The Waterfall AI</h1>
      <p className="text-lg text-slate-700 max-w-xl text-center">
        Generate agent-ready PRDs, break them into milestones and tasks, and
        let your AI agent execute them one step at a time.
      </p>
      <div className="flex gap-4">
        <Link
          href="/login"
          className="px-6 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700"
        >
          Sign in
        </Link>
        <Link
          href="/register"
          className="px-6 py-2 border border-emerald-600 text-emerald-700 rounded hover:bg-emerald-50"
        >
          Get started
        </Link>
      </div>
    </main>
  );
}
