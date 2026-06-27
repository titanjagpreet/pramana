import { NextResponse } from 'next/server';
import { verifyChainContinuity } from '@/lib/blockchainSimulator';

export async function POST(request: Request) {
  try {
    const { events } = await request.json();

    if (!Array.isArray(events)) {
      return NextResponse.json(
        { success: false, error: 'Invalid events data' },
        { status: 400 }
      );
    }

    const { valid, breakIndex } = verifyChainContinuity(
      events.map((event: {
        hash: string; prevHash: string; currHash: string
      }) => ({
        prevHash: event.prevHash,
        currHash: event.currHash ?? event.hash,
      })),
    );

    return NextResponse.json({
      success: true,
      verified: valid,
      breakIndex,
      eventCount: events.length,
    });
  } catch (error) {
    console.error('Error verifying chain:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}