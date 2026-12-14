import { NextResponse } from "next/server";
import { processVerifyRequest } from "@/lib/verify-service";

export async function POST(request: Request) {
  const result = await processVerifyRequest(request);
  const response = NextResponse.json(result.body, {
    status: result.status,
    headers: {
      "Cache-Control": "no-store",
      ...(result.headers ?? {}),
    },
  });

  if (result.cookieToSet) {
    response.cookies.set(result.cookieToSet);
  }

  return response;
}
