import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="pt-10">
      <div className="mb-8 text-center">
        <div aria-hidden className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-[28px] bg-peach text-4xl shadow-soft">
          📚
        </div>
        <h1 className="text-4xl font-semibold">Bookworm Buddies</h1>
        <p className="mt-2 text-ink-soft">Read together, one cozy chapter at a time.</p>
      </div>
      <Suspense>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
