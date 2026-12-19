import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const raw = (request.headers.get('x-vercel-ip-country') || '').trim().toUpperCase();
  const country = /^[A-Z]{2}$/.test(raw) ? raw : 'US';
  return NextResponse.json(
    { countryCode: country },
    {
      status: 200,
      headers: {
        'Cache-Control': 'private, max-age=86400',
      },
    }
  );
}
