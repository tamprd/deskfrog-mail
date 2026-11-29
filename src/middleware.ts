import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/** Keep the Supabase session fresh and gate /app behind sign-in. */
export async function middleware(req: NextRequest) {
  // Referral links (?ref=code) are remembered for 60 days so the sign-up can be credited.
  const ref = req.nextUrl.searchParams.get("ref");
  if (req.nextUrl.pathname === "/") {
    const res = NextResponse.next({ request: req });
    if (ref && /^[a-f0-9]{8}$/.test(ref)) res.cookies.set("df_ref", ref, { maxAge: 60 * 86400, sameSite: "lax", httpOnly: true, path: "/" });
    return res;
  }
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && (req.nextUrl.pathname.startsWith("/app") || req.nextUrl.pathname.startsWith("/editor"))) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = { matcher: ["/", "/app/:path*", "/admin/:path*", "/admin", "/editor/:path*", "/login"] };
