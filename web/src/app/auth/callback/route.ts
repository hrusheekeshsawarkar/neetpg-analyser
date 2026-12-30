import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Only paths on this site, so a crafted link cannot send people elsewhere.
  const target = searchParams.get("next") ?? (await cookies()).get("after_sign_in")?.value ?? "/";
  const next = /^\/(?![/\\])/.test(target) ? target : "/";

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      await supabase.auth.exchangeCodeForSession(code);
    }
  }

  const response = NextResponse.redirect(`${origin}${next}`);
  response.cookies.delete("after_sign_in");
  return response;
}
