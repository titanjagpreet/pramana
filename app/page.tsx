'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ArrowRight,
  BarChart3,
  Cpu,
  Factory,
  FileText,
  Globe2,
  Hash,
  Layers,
  Leaf,
  MapPin,
  QrCode,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';

const highlights = [
  {
    title: 'Verified origin records',
    description:
      'Each batch starts with farmer-entered crop data, GPS coordinates, harvest details, and certification references.',
    icon: Leaf,
  },
  {
    title: 'Hash-linked custody trail',
    description:
      'Every checkpoint points to the previous event hash, creating a clear tamper-evident record for the batch journey.',
    icon: Layers,
  },
  {
    title: 'Consumer-facing proof',
    description:
      'QR pages turn internal batch and product data into readable timelines, maps, hashes, and verification status.',
    icon: QrCode,
  },
];

const workflow = [
  {
    step: '01',
    title: 'Farm origination',
    copy:
      'Farmers record herb identity, quantity, harvest date, soil details, certification number, image link, and GPS location.',
    icon: Leaf,
  },
  {
    step: '02',
    title: 'Transport checkpoints',
    copy:
      'Transporters add pickup, movement, and quality-check events with vehicle details, checkpoints, and condition notes.',
    icon: Truck,
  },
  {
    step: '03',
    title: 'Manufacturing record',
    copy:
      'Manufacturers create a final product, add processing information, output quantity, report link, and factory location.',
    icon: Factory,
  },
  {
    step: '04',
    title: 'QR verification',
    copy:
      'Consumers scan the QR code to view the source batch, mapped journey, timeline, hashes, and verification result.',
    icon: User,
  },
];

const simulationStack = [
  {
    icon: Cpu,
    title: 'Simulator core',
    description: 'Generates pseudo transaction IDs and receipt-style logs for every recorded event.',
  },
  {
    icon: Hash,
    title: 'SHA-256 event hashes',
    description: 'Creates deterministic hashes from event payloads and previous hash references.',
  },
  {
    icon: FileText,
    title: 'Structured metadata',
    description: 'Keeps certificates, images, reports, and processing notes in a consistent event model.',
  },
  {
    icon: Globe2,
    title: 'Journey mapping',
    description: 'Plots event coordinates and connects checkpoints with a geographic route view.',
  },
];

const roleDashboards = [
  {
    title: 'Farmer dashboard',
    description: 'Batch creation, GPS capture, harvest metadata, batch QR code, and lifecycle progress.',
    icon: Leaf,
  },
  {
    title: 'Transporter dashboard',
    description: 'Batch lookup, transport event logging, quality checks, and checkpoint history.',
    icon: Truck,
  },
  {
    title: 'Manufacturer dashboard',
    description: 'Source batch search, product creation, processing event, and product QR generation.',
    icon: Factory,
  },
  {
    title: 'Consumer pages',
    description: 'Public batch and product pages with timeline, map, hashes, and verification badge.',
    icon: ShieldCheck,
  },
];

const stats = [
  { label: 'Supply-chain roles', value: '3 + consumer' },
  { label: 'Event types', value: '5 stages' },
  { label: 'Verification mode', value: 'SHA-256' },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-stone-50 text-slate-900">
      <header className="border-b border-stone-200 bg-stone-50/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-emerald-700 text-white">
              <Leaf className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-semibold leading-none">Pramana</p>
              <p className="mt-1 text-xs text-slate-500">Ayurvedic traceability</p>
            </div>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-slate-600 md:flex">
            <a href="#workflow" className="hover:text-slate-950">Workflow</a>
            <a href="#dashboards" className="hover:text-slate-950">Dashboards</a>
            <a href="#verification" className="hover:text-slate-950">Verification</a>
          </nav>
          <Button asChild variant="outline" className="border-stone-300 bg-white text-slate-800 hover:bg-stone-100">
            <Link href="/auth/login">Sign in</Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="border-b border-stone-200 bg-[#f7f4ed]">
          <div className="mx-auto grid max-w-7xl gap-8 px-6 pb-10 pt-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:pb-12">
            <div>
              <div className="inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-white px-3 py-2 text-xs font-medium uppercase tracking-wide text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                Blockchain-inspired prototype
              </div>
              <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight text-slate-950 sm:text-5xl lg:text-[3.35rem]">
                Trace Ayurvedic herbs from farm records to product proof.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                Pramana gives farmers, transporters, and manufacturers a simple way to record batch events,
                link them with hashes, and publish a QR-verifiable journey for consumers.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="bg-emerald-800 text-white hover:bg-emerald-700">
                  <Link href="/auth/register" className="flex items-center gap-2">
                    Launch pilot <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="border-stone-300 bg-white text-slate-800 hover:bg-stone-100">
                  <Link href="/auth/login">Explore dashboards</Link>
                </Button>
              </div>

              <div className="mt-7 grid gap-3 sm:grid-cols-3">
                {stats.map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-stone-200 bg-white px-4 py-3">
                    <p className="text-xs uppercase tracking-wide text-slate-500">{stat.label}</p>
                    <p className="mt-2 text-xl font-semibold text-slate-950">{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-stone-200 bg-white shadow-sm">
              <div className="relative h-56 border-b border-stone-200 sm:h-64 lg:h-60">
                <img
                  src="https://images.unsplash.com/photo-1515586000433-45406d8e6662?auto=format&fit=crop&w=1100&q=80"
                  alt="Fresh medicinal herbs arranged for inspection"
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-4 top-4 rounded-md bg-white/90 px-3 py-2 text-xs font-medium text-slate-700 shadow-sm">
                  GPS harvest record attached
                </div>
              </div>
              <div className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-950">Ashwagandha Batch</p>
                    <p className="text-xs text-slate-500">COLLECTED - PICKUP - QUALITY_CHECK</p>
                  </div>
                  <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                    Verified
                  </span>
                </div>
                <div className="space-y-2.5">
                  {[
                    ['Farmer event', 'Harvest GPS and organic certificate recorded'],
                    ['Transport event', 'Vehicle and checkpoint condition added'],
                    ['Processing event', 'Final hash and product QR generated'],
                  ].map(([label, copy]) => (
                    <div key={label} className="flex gap-3 rounded-md border border-stone-200 bg-stone-50 p-2.5">
                      <span className="mt-1 h-2.5 w-2.5 rounded-full bg-emerald-700" />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{label}</p>
                        <p className="text-xs leading-5 text-slate-600">{copy}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-md bg-slate-950 px-4 py-2.5 font-mono text-xs text-slate-100">
                  txn 0x8ac9...d3c2 | SHA-256 chain valid
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto grid max-w-6xl gap-5 px-6 py-16 md:grid-cols-3">
            {highlights.map(({ title, description, icon: Icon }) => (
              <Card key={title} className="border-stone-200 bg-white shadow-none">
                <CardHeader>
                  <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-emerald-50 text-emerald-800">
                    <Icon className="h-5 w-5" />
                  </span>
                  <CardTitle className="text-lg text-slate-950">{title}</CardTitle>
                  <CardDescription className="leading-6 text-slate-600">
                    {description}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section id="workflow" className="border-y border-stone-200 bg-stone-50">
          <div className="mx-auto max-w-6xl px-6 py-18">
            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
              <div>
                <p className="text-sm font-medium uppercase tracking-wide text-emerald-800">Lifecycle workflow</p>
                <h2 className="mt-3 text-3xl font-semibold text-slate-950 sm:text-4xl">
                  The same supply-chain story, recorded by each responsible actor.
                </h2>
                <p className="mt-4 leading-7 text-slate-600">
                  The system keeps the process understandable: each role adds only the information they own,
                  while Pramana maintains the linked event history in the background.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {workflow.map(({ step, title, copy, icon: Icon }) => (
                  <div key={title} className="rounded-lg border border-stone-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">STEP {step}</span>
                      <Icon className="h-5 w-5 text-emerald-800" />
                    </div>
                    <h3 className="mt-4 text-lg font-semibold text-slate-950">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="dashboards" className="bg-white">
          <div className="mx-auto max-w-6xl px-6 py-18">
            <div className="max-w-3xl">
              <p className="text-sm font-medium uppercase tracking-wide text-emerald-800">Role-based dashboards</p>
              <h2 className="mt-3 text-3xl font-semibold text-slate-950 sm:text-4xl">
                Practical screens for daily supply-chain work.
              </h2>
              <p className="mt-4 leading-7 text-slate-600">
                The interface is organized around the real jobs in the chain: creating batches, recording movement,
                processing products, and making proof easy for consumers to inspect.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {roleDashboards.map(({ title, description, icon: Icon }) => (
                <Card key={title} className="border-stone-200 bg-white shadow-none">
                  <CardHeader className="flex-row items-start gap-4 space-y-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-stone-100 text-slate-800">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <CardTitle className="text-lg text-slate-950">{title}</CardTitle>
                      <CardDescription className="mt-2 leading-6 text-slate-600">
                        {description}
                      </CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="verification" className="border-y border-stone-200 bg-[#f4f0e7]">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-18 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-sm font-medium uppercase tracking-wide text-emerald-800">Verification layer</p>
              <h2 className="mt-3 text-3xl font-semibold text-slate-950 sm:text-4xl">
                Blockchain principles without forcing a live-chain dependency.
              </h2>
              <p className="mt-4 leading-7 text-slate-600">
                Pramana simulates blockchain behavior with transaction-like identifiers, linked hashes,
                QR issuance, and visible chain verification. It remains ready for future on-chain integration.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {simulationStack.map(({ icon: Icon, title, description }) => (
                <Card key={title} className="border-stone-200 bg-white/85 shadow-none">
                  <CardHeader>
                    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-slate-950 text-white">
                      <Icon className="h-5 w-5" />
                    </span>
                    <CardTitle className="text-lg text-slate-950">{title}</CardTitle>
                    <CardDescription className="leading-6 text-slate-600">
                      {description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-slate-950">
          <div className="mx-auto max-w-6xl px-6 py-16 text-white">
            <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <h2 className="text-3xl font-semibold">Start a traceability pilot with the current prototype.</h2>
                <p className="mt-3 max-w-2xl leading-7 text-slate-300">
                  Register a role, create a batch, add events, and open a public QR page to demonstrate
                  the complete farm-to-formulation journey.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="bg-white text-slate-950 hover:bg-stone-100">
                  <Link href="/auth/register">Create account</Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="border-slate-500 bg-transparent text-white hover:bg-white/10">
                  <Link href="/auth/login">Open workspace</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
