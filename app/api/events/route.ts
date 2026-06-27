import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import {
  getBatchById,
  appendEvent,
  getUserById,
  Event,
  logTransactionReceipt,
} from '@/lib/storage';
import { generateTxnHash, linkToPrevHash, logSimulatedEvent } from '@/lib/blockchainSimulator';

const rolePermissions: Record<string, string[]> = {
  farmer: [],
  transporter: ['PICKUP', 'TRANSPORT', 'QUALITY_CHECK'],
  manufacturer: ['PROCESSING', 'QUALITY_CHECK'],
};

export async function POST(request: Request) {
  try {
    const {
      batchId,
      type,
      lat,
      lng,
      vehicleId,
      driverName,
      checkpoint,
      conditionNotes,
      image,
      remarks,
      userId,
    } = await request.json();

    if (!batchId || !type || lat === undefined || lng === undefined || !userId) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 },
      );
    }

    const user = getUserById(userId);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 },
      );
    }

    const permittedTypes = rolePermissions[user.role] ?? [];
    if (!permittedTypes.includes(type)) {
      return NextResponse.json(
        { success: false, error: 'Role not permitted to create this event type' },
        { status: 403 },
      );
    }

    const batch = getBatchById(batchId);
    if (!batch) {
      return NextResponse.json(
        { success: false, error: 'Batch not found' },
        { status: 404 },
      );
    }

    const timestamp = new Date().toISOString();
    const geoLocation = {
      lat: typeof lat === 'string' ? parseFloat(lat) : lat,
      lng: typeof lng === 'string' ? parseFloat(lng) : lng,
    };

    const lastEvent = batch.events[batch.events.length - 1];
    const prevHash = lastEvent ? lastEvent.currHash : '';

    const metadata = {
      vehicleId,
      driverName,
      checkpoint,
      conditionNotes,
      harvestImage: image,
      remarks,
    };

    const baseEvent = {
      batchId,
      actorRole: user.role,
      actorId: user.id,
      actorName: user.name,
      type,
      geoLocation,
      timestamp,
      metadata,
    };

    const { currHash } = linkToPrevHash(baseEvent, prevHash);
    const txnHash = generateTxnHash();

    const newEvent: Event = {
      id: uuidv4(),
      batchId,
      actorRole: user.role,
      actorId: user.id,
      actorName: user.name,
      type,
      geoLocation,
      timestamp,
      metadata,
      prevHash,
      currHash,
      txnHash,
    } as Event;

    const updatedBatch = appendEvent(batchId, newEvent);

    if (!updatedBatch) {
      return NextResponse.json(
        { success: false, error: 'Failed to append event to batch' },
        { status: 500 },
      );
    }

    logSimulatedEvent(newEvent, { stage: type });
    logTransactionReceipt({
      txnHash,
      batchId,
      actor: user.name,
      role: user.role,
      eventType: type,
    });

    return NextResponse.json({ success: true, batch: updatedBatch, event: newEvent });
  } catch (error) {
    console.error('Error adding event:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 },
    );
  }
}