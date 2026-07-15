import { NextRequest, NextResponse } from "next/server";
import { getClientPrincipal } from "@/lib/auth-context.mjs";

export async function GET(request: NextRequest) {
  const principal = getClientPrincipal(request.headers);

  if (!principal?.userId) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: principal.userId,
      name: principal.userDetails,
      roles: principal.userRoles || [],
    },
  });
}
