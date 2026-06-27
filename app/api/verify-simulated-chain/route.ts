import { NextResponse } from 'next/server';
import { getEventHistory } from '@/lib/storage';
import { verifyChainContinuity } from '@/lib/blockchainSimulator';

export async function POST(request: Request) {
  try {
    const { batchId, events } = await request.json();

    let eventList = Array.isArray(events) ? events : [];

    if ((!eventList || eventList.length === 0) && batchId) {
      eventList = getEventHistory(batchId);
    }

    if (!eventList || eventList.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No events provided for verification' },
        { status: 400 },
      );
    }

    const continuity = verifyChainContinuity(
      eventList.map((event: { prevHash: string; currHash: string }) => ({
        prevHash: event.prevHash,
        currHash: event.currHash,
      })),
    );

    return NextResponse.json({ success: true, ...continuity, eventCount: eventList.length });
  } catch (error) {
    console.error('Error verifying simulated chain:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 },
    );
  }
}
