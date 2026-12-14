import { NextResponse } from "next/server";
import { getVisitorStatusSnapshot } from "@/lib/verify-service";

export async function GET(request: Request) {
  const result = await getVisitorStatusSnapshot(request);
  const response = NextResponse.json(result.body, {
    status: result.status,
    headers: {
      "Cache-Control": "no-store",
    },
  });

  if (result.cookieToSet) {
    response.cookies.set(result.cookieToSet);
  }

  return response;
}
