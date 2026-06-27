import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import {
  getBatches,
  saveBatches,
  getBatchesByUser,
  getUserById,
  Batch,
  Event,
  logTransactionReceipt,
} from '@/lib/storage';
import { computeBatchRootHash } from '@/lib/crypto';
import { generateQRCode } from '@/lib/qr';
import { generateTxnHash, linkToPrevHash, logSimulatedEvent } from '@/lib/blockchainSimulator';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const batchId = searchParams.get('batchId');

    if (batchId) {
      const batches = getBatches();
      const batch = batches.find((b) => b.batchId === batchId);
      if (!batch) {
        return NextResponse.json(
          { success: false, error: 'Batch not found' },
          { status: 404 },
        );
      }
      return NextResponse.json({ success: true, batch });
    }

    if (userId) {
      const batches = getBatchesByUser(userId);
      return NextResponse.json({ success: true, batches });
    }

    const batches = getBatches();
    return NextResponse.json({ success: true, batches });
  } catch (error) {
    console.error('Error fetching batches:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const {
      herbName,
      harvestDate,
      lat,
      lng,
      quantity,
      soilType,
      organicCertNo,
      image,
      remarks,
      userId,
    } = await request.json();

    if (
      !herbName ||
      !harvestDate ||
      lat === undefined ||
      lng === undefined ||
      !quantity ||
      !soilType ||
      !userId
    ) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 },
      );
    }

    const user = getUserById(userId);
    if (!user || user.role !== 'farmer') {
      return NextResponse.json(
        { success: false, error: 'User not authorized to create batches' },
        { status: 403 },
      );
    }

    const batchId = uuidv4();
    const timestamp = new Date().toISOString();

    const geoLocation = {
      lat: typeof lat === 'string' ? parseFloat(lat) : lat,
      lng: typeof lng === 'string' ? parseFloat(lng) : lng,
    };

    const batchRootHash = computeBatchRootHash(herbName, geoLocation.lat, geoLocation.lng, timestamp, image || '');

    const metadata = {
      herbName,
      quantity,
      soilType,
      certificateNo: organicCertNo,
      harvestImage: image,
      remarks,
      organicCertNo,
      harvestDate,
    };

    const baseEvent = {
      batchId,
      actorRole: 'farmer' as const,
      actorId: userId,
      actorName: user.name,
      type: 'COLLECTED' as const,
      geoLocation,
      timestamp,
      metadata,
    };

    const { prevHash, currHash } = linkToPrevHash({ ...baseEvent, hashSeed: batchRootHash }, '');
    const txnHash = generateTxnHash();

    const initialEvent: Event = {
      id: uuidv4(),
      batchId,
      actorRole: 'farmer',
      actorId: userId,
      actorName: user.name,
      type: 'COLLECTED',
      geoLocation,
      timestamp,
      metadata,
      prevHash,
      currHash,
      txnHash,
    };

    const qrUrl = `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/batch/${batchId}`;
    const qrCode = await generateQRCode(qrUrl);

    const batch: Batch = {
      batchId,
      createdBy: userId,
      createdAt: timestamp,
      currentStage: 'COLLECTED',
      events: [initialEvent],
      herbName,
      qrCode,
    };

    const batches = getBatches();
    batches.push(batch);
    saveBatches(batches);

    logSimulatedEvent(initialEvent, { stage: 'COLLECTED' });
    logTransactionReceipt({
      txnHash,
      batchId,
      actor: user.name,
      role: user.role,
      eventType: 'COLLECTED',
    });

    return NextResponse.json({ success: true, batch });
  } catch (error) {
    console.error('Error creating batch:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 },
    );
  }
}