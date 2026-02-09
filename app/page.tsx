import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { hasEnvVars } from "@/lib/utils";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // If user is authenticated, redirect to dashboard
  if (user) {
    redirect('/protected');
  }

  return (
    <main className="min-h-screen flex flex-col items-center">
      <div className="flex-1 w-full flex flex-col gap-20 items-center">
        <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
          <div className="w-full max-w-5xl flex justify-between items-center p-3 px-5 text-sm">
            <div className="flex gap-5 items-center font-semibold">
              <Link href={"/"}>QuickTasks</Link>
            </div>
            {!hasEnvVars ? (
              <div className="text-red-500 text-sm">Setup required</div>
            ) : (
              <Suspense>
                <AuthButton />
              </Suspense>
            )}
          </div>
        </nav>

        <div className="flex-1 flex flex-col gap-20 max-w-5xl p-5">
          <div className="flex flex-col gap-8 items-center text-center">
            <h1 className="text-4xl font-bold">Welcome to QuickTasks</h1>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-2xl">
              A modern, collaborative task management app built with Next.js and Supabase.
              Organize your tasks, share with your team, and stay productive.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 border rounded-lg">
              <h3 className="text-lg font-semibold mb-2">📋 Task Management</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Create, edit, and organize tasks in groups with drag-and-drop functionality.
              </p>
            </div>
            <div className="p-6 border rounded-lg">
              <h3 className="text-lg font-semibold mb-2">🤝 Collaboration</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Share task groups with team members and work together in real-time.
              </p>
            </div>
            <div className="p-6 border rounded-lg">
              <h3 className="text-lg font-semibold mb-2">📱 Offline Support</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Full PWA with offline functionality - work anywhere, anytime.
              </p>
            </div>
          </div>

          <div className="text-center">
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Get started by signing in to access your tasks and collaborate with your team.
            </p>
          </div>
        </div>

        <footer className="w-full flex items-center justify-center border-t mx-auto text-center text-xs gap-8 py-16">
          <p>Built with Next.js and Supabase</p>
          <ThemeSwitcher />
        </footer>
      </div>
    </main>
  );
}