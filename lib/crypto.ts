import { createHash } from 'crypto';

export function generateHash(data: string): string {
  return createHash('sha256').update(data).digest('hex');
}

export function generateTxnHash(): string {
  const randomHex = Array.from({ length: 32 }, () => 
    Math.floor(Math.random() * 256).toString(16).padStart(2, '0')
  ).join('');
  return `0x${randomHex}`;
}

export function computeEventHash(
  prevHash: string,
  eventType: string,
  geo: { lat: number; lng: number },
  timestamp: string,
  actorId: string,
  notes: string
): string {
  const canonicalString = `${prevHash}|${eventType}|${geo.lat}|${geo.lng}|${timestamp}|${actorId}|${notes}`;
  return generateHash(canonicalString);
}

export function computeBatchRootHash(
  herbName: string,
  lat: number,
  lng: number,
  timestamp: string,
  imageUrl: string
): string {
  const canonicalString = `${herbName}|${lat}|${lng}|${timestamp}|${imageUrl}`;
  return generateHash(canonicalString);
}

export function verifyEventChain(events: any[]): boolean {
  if (events.length === 0) return true;
  
  for (let i = 1; i < events.length; i++) {
    const currentEvent = events[i];
    const prevEvent = events[i - 1];
    
    if (currentEvent.prevHash !== prevEvent.hash) {
      return false;
    }
  }
  
  return true;
}