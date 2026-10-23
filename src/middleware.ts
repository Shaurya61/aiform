import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: { signIn: "/login" },
});

// Fast redirect for signed-out visitors. Not the security boundary:
// every data access also checks ownership in src/lib/data.
export const config = {
  matcher: ["/app/:path*"],
};
