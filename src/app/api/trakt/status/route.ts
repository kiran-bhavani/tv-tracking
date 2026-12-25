import { NextResponse } from 'next/server';

export async function GET() {
  const configured = Boolean(process.env.TRAKT_CLIENT_ID && process.env.TRAKT_CLIENT_SECRET);
  return NextResponse.json({
    configured,
    clientId: configured ? process.env.TRAKT_CLIENT_ID : null,
  });
}
