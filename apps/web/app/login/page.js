import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border border-line border-t-4 border-t-wine bg-paper p-8">
        <h1 className="font-display text-2xl font-bold text-wine">Photocard Shop Manager</h1>
        <p className="mb-6 mt-1 text-sm text-muted">Sign in to your shop.</p>
        <LoginForm />
      </div>
    </main>
  );
}
