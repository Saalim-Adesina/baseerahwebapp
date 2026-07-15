import { NextRequest, NextResponse } from "next/server";
import { getAuthState } from "@/lib/access-control.mjs";

export async function GET(request: NextRequest) {
  const state = await getAuthState(request);

  if (!state.authenticated || !state.user) {
    return NextResponse.json({ authenticated: false, paid: false, tier: "free" }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    paid: state.paid,
    tier: state.tier,
    testModeBypass: state.testModeBypass,
    user: {
      id: state.user.id,
      email: state.user.email || "",
    },
  });
}
