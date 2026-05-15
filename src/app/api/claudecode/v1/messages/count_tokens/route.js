import { NextResponse } from "next/server";

// Local token estimation — no upstream call
export async function POST(request) {
  try {
    const body = await request.json();
    const messages = body.messages || [];
    const system   = body.system   || "";

    // Rough estimation: ~4 chars per token
    const totalChars = messages.reduce((sum, m) => sum + (m.content?.length || 0), 0) + system.length;
    const estimated = Math.ceil(totalChars / 4);

    return NextResponse.json({
      input_tokens:  estimated,
      output_tokens: 0,
      total_tokens:  estimated,
    });
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
}
