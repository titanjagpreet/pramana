import { randomBytes } from 'crypto';
import { generateHash } from './crypto';
import type { Event } from './storage';

export interface LinkedHashResult {
  prevHash: string;
  currHash: string;
}

export function generateTxnHash(): string {
  return `0x${randomBytes(32).toString('hex')}`;
}

export function linkToPrevHash(payload: Record<string, unknown>, prevHash: string): LinkedHashResult {
  const canonical = `${prevHash}|${JSON.stringify(payload)}`;
  const currHash = generateHash(canonical);
  return { prevHash, currHash };
}

export function verifyChainContinuity(events: Pick<Event, 'prevHash' | 'currHash'>[]): {
  valid: boolean;
  breakIndex?: number;
} {
  if (events.length <= 1) {
    return { valid: true };
  }

  for (let i = 1; i < events.length; i += 1) {
    if (events[i].prevHash !== events[i - 1].currHash) {
      return { valid: false, breakIndex: i };
    }
  }

  return { valid: true };
}

export function logSimulatedEvent(event: Event, extra?: Record<string, unknown>) {
  const payload = {
    timestamp: new Date().toISOString(),
    eventId: event.id,
    batchId: event.batchId,
    type: event.type,
    actorRole: event.actorRole,
    txnHash: event.txnHash,
    currHash: event.currHash,
    prevHash: event.prevHash,
    metadata: event.metadata,
    ...extra,
  };

  console.info('[SimulatedChain]', JSON.stringify(payload));
}
