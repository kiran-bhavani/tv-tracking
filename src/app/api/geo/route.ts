import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const country = request.headers.get('x-vercel-ip-country') || 'US';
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
