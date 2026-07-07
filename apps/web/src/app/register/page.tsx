import { AuthForm } from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <AuthForm mode="register" />
    </main>
  );
}
