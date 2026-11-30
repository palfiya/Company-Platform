import { auth } from "./auth";

export default auth(request => {
  if (request.auth?.user) return;
  const signInUrl = new URL("/login", request.nextUrl.origin);
  signInUrl.searchParams.set("callbackUrl", request.nextUrl.pathname);
  return Response.redirect(signInUrl);
});

export const config = { matcher: ["/workspace/:path*", "/api/saved/:path*", "/api/applications/:path*", "/api/prep/:path*"] };
