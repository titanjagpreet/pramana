import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'fs';
import { join } from 'path';
import { randomBytes } from 'crypto';

const DATA_DIR = join(process.cwd(), 'data');
const META_DIR = join(DATA_DIR, 'meta');
const LOGS_DIR = join(DATA_DIR, 'logs');
const USERS_FILE = join(DATA_DIR, 'users.json');
const BATCHES_FILE = join(DATA_DIR, 'batches.json');
const PRODUCTS_FILE = join(DATA_DIR, 'products.json');

export type ActorRole = 'farmer' | 'transporter' | 'manufacturer';
export type EventType = 'COLLECTED' | 'PICKUP' | 'TRANSPORT' | 'QUALITY_CHECK' | 'PROCESSING';

export interface User {
  id: string;
  email: string;
  password: string;
  role: ActorRole;
  name: string;
  createdAt: string;
}

export interface GeoLocation {
  lat: number;
  lng: number;
  address?: string;
}

export interface EventMetadata {
  herbName?: string;
  quantity?: string;
  soilType?: string;
  vehicleId?: string;
  driverName?: string;
  productName?: string;
  factoryName?: string;
  certificateNo?: string;
  harvestImage?: string;
  reportFile?: string;
  remarks?: string;
  organicCertNo?: string;
  harvestDate?: string;
  checkpoint?: string;
  conditionNotes?: string;
  processingDetails?: string;
  outputQuantity?: string;
  expiryDate?: string;
}

export interface Event {
  id: string;
  batchId: string;
  actorRole: ActorRole;
  actorId: string;
  actorName: string;
  type: EventType;
  geoLocation: GeoLocation;
  timestamp: string;
  metadata: EventMetadata;
  prevHash: string;
  currHash: string;
  txnHash: string;
}

export interface Batch {
  batchId: string;
  createdBy: string;
  createdAt: string;
  currentStage: EventType | 'INITIATED';
  events: Event[];
  productId?: string;
  herbName?: string;
  qrCode?: string;
}

export interface Product {
  productId: string;
  linkedBatch: string;
  name: string;
  manufacturer: string;
  createdAt: string;
  expiryDate?: string;
  finalImage?: string;
  totalEvents: number;
  finalHash: string;
  qrUrl: string;
  notes?: string;
  txnHash: string;
  reportFile?: string;
  processingDetails?: string;
  outputQuantity?: string;
}

type StoredBatch = any;
type StoredEvent = any;
type StoredProduct = any;

function ensureDirectory(path: string) {
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true });
  }
}

function ensureFile(path: string, fallback: unknown) {
  if (!existsSync(path)) {
    writeFileSync(path, JSON.stringify(fallback, null, 2));
  }
}

function initDataFiles() {
  if (typeof window !== 'undefined') return;

  try {
    ensureDirectory(DATA_DIR);
    ensureDirectory(META_DIR);
    ensureDirectory(LOGS_DIR);

    ensureFile(USERS_FILE, []);
    ensureFile(BATCHES_FILE, []);
    ensureFile(PRODUCTS_FILE, []);
  } catch (error) {
    console.error('Error initializing data files:', error);
  }
}

const chainStages: Record<EventType, EventType | 'INITIATED' | 'COMPLETED'> = {
  COLLECTED: 'COLLECTED',
  PICKUP: 'PICKUP',
  TRANSPORT: 'TRANSPORT',
  QUALITY_CHECK: 'QUALITY_CHECK',
  PROCESSING: 'PROCESSING',
};

function normalizeEvent(raw: StoredEvent, batchId: string): Event {
  if (!raw) {
    throw new Error('Cannot normalise undefined event');
  }

  const geo = raw.geoLocation || raw.geo || { lat: 0, lng: 0 };
  const metadata: EventMetadata = {
    herbName: raw.metadata?.herbName ?? raw.herbName ?? undefined,
    quantity: raw.metadata?.quantity ?? raw.quantity ?? undefined,
    soilType: raw.metadata?.soilType ?? undefined,
    vehicleId: raw.metadata?.vehicleId ?? undefined,
    driverName: raw.metadata?.driverName ?? undefined,
    productName: raw.metadata?.productName ?? undefined,
    factoryName: raw.metadata?.factoryName ?? undefined,
    certificateNo: raw.metadata?.certificateNo ?? undefined,
    harvestImage: raw.metadata?.harvestImage ?? raw.photo ?? undefined,
    reportFile: raw.metadata?.reportFile ?? undefined,
    remarks: raw.metadata?.remarks ?? raw.notes ?? undefined,
    organicCertNo: raw.metadata?.organicCertNo ?? undefined,
    harvestDate: raw.metadata?.harvestDate ?? undefined,
    checkpoint: raw.metadata?.checkpoint ?? undefined,
    conditionNotes: raw.metadata?.conditionNotes ?? undefined,
    processingDetails: raw.metadata?.processingDetails ?? undefined,
    outputQuantity: raw.metadata?.outputQuantity ?? undefined,
    expiryDate: raw.metadata?.expiryDate ?? undefined,
  };

  return {
    id: raw.id,
    batchId: raw.batchId ?? batchId,
    actorRole: raw.actorRole ?? raw.role ?? 'farmer',
    actorId: raw.actorId ?? '',
    actorName: raw.actorName ?? '',
    type: raw.type as EventType,
    geoLocation: {
      lat: typeof geo.lat === 'string' ? parseFloat(geo.lat) : geo.lat ?? 0,
      lng: typeof geo.lng === 'string' ? parseFloat(geo.lng) : geo.lng ?? 0,
      address: geo.address,
    },
    timestamp: raw.timestamp,
    metadata,
    prevHash: raw.prevHash ?? '',
    currHash: raw.currHash ?? raw.hash ?? '',
    txnHash: raw.txnHash ?? raw.transactionHash ?? '',
  };
}

function normalizeBatch(raw: StoredBatch): Batch {
  const batchId = raw.batchId ?? raw.id;
  const events = Array.isArray(raw.events)
    ? raw.events.map((event: StoredEvent) => normalizeEvent(event, batchId))
    : [];
  const latestStage = events.length ? events[events.length - 1].type : 'INITIATED';

  return {
    batchId,
    createdBy: raw.createdBy ?? '',
    createdAt: raw.createdAt ?? new Date().toISOString(),
    currentStage: raw.currentStage ?? (latestStage as EventType | 'INITIATED'),
    events,
    productId: raw.productId ?? raw.product?.id ?? undefined,
    herbName: raw.herbName ?? raw.metadata?.herbName ?? events[0]?.metadata?.herbName,
    qrCode: raw.qrCode,
  };
}

function normalizeProduct(raw: StoredProduct): Product {
  return {
    productId: raw.productId ?? raw.id,
    linkedBatch: raw.linkedBatch ?? raw.batchId,
    name: raw.name,
    manufacturer: raw.manufacturer ?? raw.createdBy ?? '',
    createdAt: raw.createdAt ?? new Date().toISOString(),
    expiryDate: raw.expiryDate,
    finalImage: raw.finalImage ?? raw.labelImage ?? '',
    totalEvents: raw.totalEvents ?? raw.eventsCount ?? 0,
    finalHash: raw.finalHash ?? raw.rootHash ?? '',
    qrUrl: raw.qrUrl ?? raw.qrCode ?? '',
    notes: raw.notes,
    txnHash: raw.txnHash ?? '',
    reportFile: raw.reportFile,
    processingDetails: raw.processingDetails,
    outputQuantity: raw.outputQuantity,
  };
}

export function getUsers(): User[] {
  initDataFiles();
  try {
    const data = readFileSync(USERS_FILE, 'utf8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export function saveUsers(users: User[]) {
  initDataFiles();
  writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

export function getUserByEmail(email: string): User | null {
  const users = getUsers();
  return users.find((u) => u.email === email) || null;
}

export function getUserById(id: string): User | null {
  const users = getUsers();
  return users.find((u) => u.id === id) || null;
}

export function getBatches(): Batch[] {
  initDataFiles();
  try {
    const data = readFileSync(BATCHES_FILE, 'utf8');
    const raw = JSON.parse(data);
    return Array.isArray(raw) ? raw.map(normalizeBatch) : [];
  } catch (error) {
    console.error('Failed to read batches:', error);
    return [];
  }
}

export function saveBatches(batches: Batch[]) {
  initDataFiles();
  const normalized = batches.map((batch) => ({
    ...batch,
    events: batch.events.map((event) => ({
      ...event,
      geoLocation: {
        lat: event.geoLocation.lat,
        lng: event.geoLocation.lng,
        address: event.geoLocation.address,
      },
    })),
  }));
  writeFileSync(BATCHES_FILE, JSON.stringify(normalized, null, 2));
}

export function getBatchById(batchId: string): Batch | null {
  const batches = getBatches();
  return batches.find((b) => b.batchId === batchId) || null;
}

export function getBatchesByUser(userId: string): Batch[] {
  const batches = getBatches();
  return batches.filter((b) => b.createdBy === userId);
}

export function getProducts(): Product[] {
  initDataFiles();
  try {
    const data = readFileSync(PRODUCTS_FILE, 'utf8');
    const raw = JSON.parse(data);
    return Array.isArray(raw) ? raw.map(normalizeProduct) : [];
  } catch (error) {
    console.error('Failed to read products:', error);
    return [];
  }
}

export function saveProducts(products: Product[]) {
  initDataFiles();
  writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2));
}

export function getProductById(productId: string): Product | null {
  const products = getProducts();
  return products.find((p) => p.productId === productId) || null;
}

export function getProductsByUser(userId: string): Product[] {
  const products = getProducts();
  return products.filter((p) => p.manufacturer === userId);
}

export function getEventHistory(batchId: string): Event[] {
  const batch = getBatchById(batchId);
  return batch ? batch.events : [];
}

export function appendEvent(batchId: string, event: Event): Batch | null {
  const batches = getBatches();
  const index = batches.findIndex((b) => b.batchId === batchId);
  if (index === -1) {
    return null;
  }

  const updatedBatch = { ...batches[index] };
  updatedBatch.events = [...updatedBatch.events, event];
  updatedBatch.currentStage = chainStages[event.type] ?? updatedBatch.currentStage;
  batches[index] = updatedBatch;
  saveBatches(batches);
  return updatedBatch;
}

export function simulateTransaction(_event: Event): string {
  return `0x${randomBytes(32).toString('hex')}`;
}

export function logTransactionReceipt(payload: Record<string, unknown>) {
  initDataFiles();
  const line = JSON.stringify({ timestamp: new Date().toISOString(), ...payload });
  appendFileSync(join(LOGS_DIR, 'simulated-transactions.log'), `${line}\n`);
}

export { META_DIR, LOGS_DIR };