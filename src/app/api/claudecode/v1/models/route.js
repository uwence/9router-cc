import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    models: [
      { name: "claude-3-5-sonnet-latest",       display_name: "Claude 3.5 Sonnet",  description: "Most capable model for complex tasks" },
      { name: "claude-3-5-haiku-latest",          display_name: "Claude 3.5 Haiku",   description: "Fast, lightweight model" },
      { name: "claude-3-opus-latest",            display_name: "Claude 3 Opus",      description: "Highest capability model" },
      { name: "claude-3-sonnet-latest",           display_name: "Claude 3 Sonnet",    description: "Balanced capability and speed" },
    ],
  });
}
