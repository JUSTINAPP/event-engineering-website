import { LoginForm } from "@/components/admin/LoginForm";

export const metadata = { title: "Sign in" };
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const failed = "failed" in (await searchParams);
  return (
    <main className="admin__main admin__main--narrow">
      <h1>Staff sign in</h1>
      {failed && <p role="alert">That link has expired or was opened in a different browser. Please ask for a new one.</p>}
      <LoginForm />
    </main>
  );
}
