import { LoginForm } from "@/components/admin/LoginForm";
import { SITE } from "@/lib/content/site";

export const metadata = { title: "Sign in" };
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const failed = "failed" in (await searchParams);
  return (
    <main className="admin__login">
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SITE.logo.src} width={SITE.logo.width} height={SITE.logo.height} alt={SITE.name} />
      </div>
      <section>
        <h1>Staff sign in</h1>
        {failed && (
          <p role="alert" className="admin__failed">
            That link has expired or was opened in a different browser. Please ask for a new one.
          </p>
        )}
        <LoginForm />
      </section>
    </main>
  );
}
