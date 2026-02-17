"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type Role = "student" | "instructor";

type ProfileRow = {
  role: Role | null;
};

export default function DashboardRedirectPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Checking your account...");

  useEffect(() => {
    const redirectByRole = async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        setMessage(userError.message);
        return;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle<ProfileRow>();

      if (profileError) {
        setMessage(profileError.message);
        return;
      }

      if (!profile) {
        const fallbackRole =
          user.user_metadata?.role === "instructor" ? "instructor" : "student";

        const { error: insertError } = await supabase
          .from("profiles")
          .insert({
            id: user.id,
            name: user.user_metadata?.name ?? null,
            role: fallbackRole,
          });

        if (insertError) {
          setMessage(insertError.message);
          return;
        }

        router.replace(fallbackRole === "instructor" ? "/instructor" : "/student");
        return;
      }

      const role = profile.role;

      if (role === "instructor") {
        router.replace("/instructor");
        return;
      }

      if (role === "student") {
        router.replace("/student");
        return;
      }

      setMessage("No role found for this user.");
    };

    redirectByRole();
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
      <p className="text-sm text-slate-300">{message}</p>
    </div>
  );
}
