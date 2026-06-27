'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Leaf, MapPin, Calendar, CheckCircle, XCircle, Share2, QrCode } from 'lucide-react';
import Timeline from '@/components/timeline';
import TraceabilityMap from '@/components/ui/map';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface TraceEvent {
  id: string;
  type: string;
  actorName: string;
  actorRole: string;
  timestamp: string;
  geo?: { lat: number; lng: number };
  geoLocation?: { lat: number; lng: number };
  metadata?: Record<string, string | undefined>;
  currHash?: string;
  hash?: string;
  prevHash?: string;
  txnHash: string;
  notes?: string;
}

interface Batch {
  batchId: string;
  herbName?: string;
  createdAt: string;
  currentStage: string;
  events: TraceEvent[];
  qrCode?: string;
  chainVerified?: boolean;
}

export default function BatchDetails() {
  const { id } = useParams();
  const [batch, setBatch] = useState<Batch | null>(null);
  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [currentUrl, setCurrentUrl] = useState('');

  useEffect(() => {
    fetchBatch();
  }, [id]);

  useEffect(() => {
    setCurrentUrl(window.location.href);
  }, []);

  const fetchBatch = async () => {
    try {
      const response = await fetch(`/api/batches?batchId=${id}`);
      const data = await response.json();
      
      if (data.success) {
        setBatch(data.batch);
        // Verify the hash chain
        verifyChain(data.batch.events);
      } else {
        setError(data.error || 'Batch not found');
      }
    } catch (error) {
      setError('Failed to load batch details');
    } finally {
      setLoading(false);
    }
  };

  const verifyChain = async (events: any[]) => {
    try {
      const response = await fetch('/api/verify-chain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events }),
      });
      const data = await response.json();
      setVerified(data.verified);
    } catch (error) {
      console.error('Verification failed:', error);
      setVerified(false);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${batch?.herbName || batch?.events[0]?.metadata?.herbName || 'Herb Batch'} - Traceability`,
          text: `View the complete journey of ${
            batch?.herbName || batch?.events[0]?.metadata?.herbName || 'this batch'
          } from farm to you`,
          url: window.location.href,
        });
      } catch (error) {
        console.log('Share cancelled or failed');
      }
    } else {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Leaf className="h-12 w-12 text-green-600 mx-auto mb-4 animate-spin" />
          <p className="text-gray-600">Loading batch details...</p>
        </div>
      </div>
    );
  }

  if (error || !batch) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Batch Not Found</h1>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  const initialEvent = batch.events[0];
  const initialMetadata = initialEvent?.metadata ?? {};
  const originLocation = initialEvent?.geoLocation || initialEvent?.geo;
  const herbName = batch.herbName || initialMetadata.herbName || 'Herb Batch';
  const latestEvent = batch.events[batch.events.length - 1];
  const latestHash = latestEvent?.currHash || latestEvent?.hash;
  const batchTraceUrl = currentUrl || `/batch/${batch.batchId}`;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-green-600 to-blue-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div>
              <div className="flex items-center mb-4">
                <Leaf className="h-8 w-8 mr-3" />
                <Badge 
                  variant={verified ? "secondary" : "destructive"} 
                  className="text-sm"
                >
                  {verified ? (
                    <>
                      <CheckCircle className="h-4 w-4 mr-1" />
                      Verified Chain
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 mr-1" />
                      Chain Compromised
                    </>
                  )}
                </Badge>
              </div>
              
              <h1 className="text-4xl font-bold mb-4">{herbName}</h1>
              <p className="text-xl mb-6 opacity-90">
                {initialMetadata.remarks || 'Traceability overview for this Ayurvedic herb batch.'}
              </p>
              
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="flex items-center">
                  <Calendar className="h-5 w-5 mr-2" />
                  <span>Collected: {new Date(batch.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center">
                  <MapPin className="h-5 w-5 mr-2" />
                  <span>
                    {originLocation
                      ? `${originLocation.lat.toFixed(4)}, ${originLocation.lng.toFixed(4)}`
                      : 'Location unavailable'}
                  </span>
                </div>
              </div>
              
              <div className="flex space-x-4">
                <Button 
                  onClick={handleShare} 
                  variant="secondary"
                  className="bg-white text-green-600 hover:bg-gray-100"
                >
                  <Share2 className="h-4 w-4 mr-2" />
                  Share
                </Button>
                {copied && (
                  <span className="inline-flex items-center text-sm text-white/90">
                    Link copied to clipboard
                  </span>
                )}
                
                {batch.qrCode && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="secondary" className="bg-white text-blue-600 hover:bg-gray-100">
                        <QrCode className="h-4 w-4 mr-2" />
                        QR Code
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Share this Batch</DialogTitle>
                      </DialogHeader>
                      <div className="text-center">
                        <img 
                          src={batch.qrCode} 
                          alt="Batch QR Code"
                          className="mx-auto mb-4"
                        />
                        <p className="text-sm text-gray-600">
                          Scan to view this batch journey
                        </p>
                        <p className="mt-2 break-all text-xs text-gray-500">
                          {batchTraceUrl}
                        </p>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </div>
            
            {initialMetadata.harvestImage && (
              <div className="relative">
                <img 
                  src={initialMetadata.harvestImage}
                  alt={herbName}
                  className="w-full h-80 object-cover rounded-lg shadow-lg"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Timeline */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <Timeline events={batch.events} verified={verified} />
          </div>
          
          {/* Map */}
          <div>
            <Card className="mb-6 border border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Leaf className="h-5 w-5 mr-2 text-emerald-600" />
                  Source Batch Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm text-slate-600">
                  <div>
                    <span className="text-slate-500">Herb:</span> {herbName}
                  </div>
                  <div>
                    <span className="text-slate-500">Quantity:</span> {initialMetadata.quantity || 'N/A'}
                  </div>
                  <div>
                    <span className="text-slate-500">Soil Type:</span> {initialMetadata.soilType || 'N/A'}
                  </div>
                  <div>
                    <span className="text-slate-500">Organic Certification:</span>{' '}
                    {initialMetadata.organicCertNo || 'N/A'}
                  </div>
                  <div>
                    <span className="text-slate-500">Harvest Date:</span> {initialMetadata.harvestDate || 'N/A'}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <MapPin className="h-5 w-5 mr-2 text-blue-500" />
                  Journey Map
                </CardTitle>
              </CardHeader>
              <CardContent>
                <TraceabilityMap events={batch.events} className="h-96 w-full" />
              </CardContent>
            </Card>

            {/* Stats */}
            <Card className="mt-6 border border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Batch Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-emerald-500">{batch.events.length}</div>
                    <div className="text-sm text-slate-500">Total Events</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-blue-500">
                      {Math.round((Date.now() - new Date(batch.createdAt).getTime()) / (1000 * 60 * 60 * 24))}
                    </div>
                    <div className="text-sm text-slate-500">Days in Journey</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Blockchain Info */}
            <Card className="mt-6 border border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="text-slate-900">Blockchain Verification</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-slate-600">
                  <div className="flex justify-between">
                    <span className="text-sm">Network:</span>
                    <Badge variant="outline">Arbitrum (Simulated)</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Hash Algorithm:</span>
                    <span className="text-sm font-mono text-slate-700">SHA-256</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Chain Integrity:</span>
                    <Badge variant={verified ? 'default' : 'destructive'}>
                      {verified ? 'Verified' : 'Compromised'}
                    </Badge>
                  </div>
                  {latestHash && (
                    <div className="flex justify-between">
                      <span className="text-sm">Latest Hash:</span>
                      <span className="text-xs font-mono text-slate-600">{latestHash.substring(0, 24)}…</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
