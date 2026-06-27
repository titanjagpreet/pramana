'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Package, MapPin, Calendar, CheckCircle, XCircle, Share2, QrCode, Eye, Hash } from 'lucide-react';
import Timeline from '@/components/timeline';
import TraceabilityMap from '@/components/ui/map';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface Product {
  productId: string;
  linkedBatch?: string;
  batchId?: string;
  name: string;
  manufacturer: string;
  finalImage?: string;
  notes?: string;
  processingDetails?: string;
  outputQuantity?: string;
  reportFile?: string;
  finalHash: string;
  txnHash: string;
  createdAt: string;
  expiryDate?: string;
  qrUrl?: string;
}

interface TraceEvent {
  id: string;
  type: string;
  actorName: string;
  actorRole: string;
  timestamp: string;
  geo?: { lat: number; lng: number };
  geoLocation?: { lat: number; lng: number };
  metadata?: Record<string, string | undefined>;
  prevHash?: string;
  currHash?: string;
  hash?: string;
  txnHash: string;
  notes?: string;
}

interface Batch {
  batchId: string;
  herbName?: string;
  createdAt: string;
  events: TraceEvent[];
  currentStage: string;
}

export default function ProductDetails() {
  const { id } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [currentUrl, setCurrentUrl] = useState('');

  useEffect(() => {
    fetchProduct();
  }, [id]);

  useEffect(() => {
    setCurrentUrl(window.location.href);
  }, []);

  const fetchProduct = async () => {
    try {
      const response = await fetch(`/api/products?productId=${id}`);
      const data = await response.json();
      
      if (data.success) {
        const loadedProduct = data.product as Product;
        setProduct(loadedProduct);
        const sourceBatchId = loadedProduct.linkedBatch || loadedProduct.batchId;
        if (sourceBatchId) {
          await fetchBatch(sourceBatchId);
        }
      } else {
        setError(data.error || 'Product not found');
      }
    } catch (error) {
      setError('Failed to load product details');
    } finally {
      setLoading(false);
    }
  };

  const fetchBatch = async (batchId: string) => {
    try {
      const response = await fetch(`/api/batches?batchId=${batchId}`);
      const data = await response.json();
      
      if (data.success) {
        setBatch(data.batch);
        // Verify the hash chain
        verifyChain(data.batch.events);
      }
    } catch (error) {
      console.error('Failed to load batch details');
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
          title: `${product?.name} - Product Traceability`,
          text: `View the complete traceability of ${product?.name}`,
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
          <Package className="h-12 w-12 text-purple-600 mx-auto mb-4 animate-spin" />
          <p className="text-gray-600">Loading product details...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Product Not Found</h1>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  const batchInitialEvent = batch?.events?.[0];
  const batchMetadata = batchInitialEvent?.metadata ?? {};
  const batchLocation =
    batchInitialEvent?.geoLocation || batchInitialEvent?.geo || null;
  const productImage = product.finalImage;
  const productHash = product.finalHash || '';
  const qrImage = product.qrUrl?.startsWith('data:image') ? product.qrUrl : undefined;
  const productTraceUrl = currentUrl || `/product/${product.productId}`;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div>
              <div className="flex items-center mb-4">
                <Package className="h-8 w-8 mr-3" />
                <Badge 
                  variant={verified ? "secondary" : "destructive"} 
                  className="text-sm"
                >
                  {verified ? (
                    <>
                      <CheckCircle className="h-4 w-4 mr-1" />
                      Verified Provenance
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 mr-1" />
                      Chain Compromised
                    </>
                  )}
                </Badge>
              </div>
              
              <h1 className="text-4xl font-bold mb-4">{product.name}</h1>
              <p className="text-xl mb-6 opacity-90">
                {product.processingDetails || product.notes || 'Finalized Ayurvedic product details.'}
              </p>
              
              <div className="grid grid-cols-1 gap-4 mb-6">
                <div className="flex items-center">
                  <Calendar className="h-5 w-5 mr-2" />
                  <span>Manufactured: {new Date(product.createdAt).toLocaleDateString()}</span>
                </div>
                {product.expiryDate && (
                  <div className="flex items-center">
                    <Calendar className="h-5 w-5 mr-2" />
                    <span>Expiry: {new Date(product.expiryDate).toLocaleDateString()}</span>
                  </div>
                )}
                <div className="flex items-center">
                  <Hash className="h-5 w-5 mr-2" />
                  <span className="font-mono text-sm">
                    Final Hash: {productHash.substring(0, 16)}...
                  </span>
                </div>
              </div>
              
              <div className="flex space-x-4">
                <Button 
                  onClick={handleShare} 
                  variant="secondary"
                  className="bg-white text-purple-600 hover:bg-gray-100"
                >
                  <Share2 className="h-4 w-4 mr-2" />
                  Share
                </Button>
                {copied && (
                  <span className="inline-flex items-center text-sm text-white/90">
                    Link copied to clipboard
                  </span>
                )}
                
                {batch && (
                  <Button 
                    onClick={() => window.open(`/batch/${batch.batchId}`, '_blank')}
                    variant="secondary"
                    className="bg-white text-blue-600 hover:bg-gray-100"
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    View Source Batch
                  </Button>
                )}
                
                {(qrImage || productTraceUrl) && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="secondary" className="bg-white text-pink-600 hover:bg-gray-100">
                        <QrCode className="h-4 w-4 mr-2" />
                        QR Code
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Share this Product</DialogTitle>
                      </DialogHeader>
                      <div className="text-center">
                        {qrImage && (
                          <img 
                            src={qrImage} 
                            alt="Product QR Code"
                            className="mx-auto mb-4"
                          />
                        )}
                        <p className="text-sm text-gray-600">
                          Scan to view this product's complete traceability
                        </p>
                        <p className="mt-2 break-all text-xs text-gray-500">
                          {productTraceUrl}
                        </p>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </div>
            
            {productImage && (
              <div className="relative">
                <img 
                  src={productImage} 
                  alt={product.name}
                  className="w-full h-80 object-cover rounded-lg shadow-lg"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {batch && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Timeline */}
            <div>
              <Timeline events={batch.events} verified={verified} />
            </div>
            
            {/* Map and Info */}
            <div className="space-y-6">
              {/* Source Batch Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <MapPin className="h-5 w-5 mr-2" />
                    Source Batch Information
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div>
                      <span className="text-sm text-gray-600">Herb Name:</span>
                      <div className="font-semibold">
                        {batch.herbName || batchMetadata.herbName || 'Unknown'}
                      </div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Quantity:</span>
                      <div className="text-sm">{batchMetadata.quantity || 'N/A'}</div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Original Location:</span>
                      <div className="text-sm">
                        {batchLocation
                          ? `${batchLocation.lat.toFixed(4)}, ${batchLocation.lng.toFixed(4)}`
                          : 'Location unavailable'}
                      </div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Soil Type:</span>
                      <div className="text-sm">{batchMetadata.soilType || 'N/A'}</div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Organic Certification:</span>
                      <div className="text-sm">{batchMetadata.organicCertNo || 'N/A'}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Map */}
              <Card>
                <CardHeader>
                  <CardTitle>Journey Map</CardTitle>
                </CardHeader>
                <CardContent>
                  <TraceabilityMap 
                    events={batch.events}
                    className="h-96 w-full"
                  />
                </CardContent>
              </Card>

              {/* Product Stats */}
              <Card>
                <CardHeader>
                  <CardTitle>Product Information</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <div className="text-3xl font-bold text-purple-600">{batch.events.length}</div>
                      <div className="text-sm text-gray-600">Traced Events</div>
                    </div>
                    <div className="text-center">
                      <div className="text-3xl font-bold text-pink-600">
                        {Math.round((new Date(product.createdAt).getTime() - new Date(batch.createdAt).getTime()) / (1000 * 60 * 60 * 24))}
                      </div>
                      <div className="text-sm text-gray-600">Journey Days</div>
                    </div>
                  </div>
                  <div className="mt-4 space-y-1 text-sm text-gray-600">
                    <div>Output Quantity: {product.outputQuantity || 'N/A'}</div>
                    {product.reportFile && (
                      <div>
                        Quality Report:{' '}
                        <a href={product.reportFile} target="_blank" rel="noopener noreferrer" className="text-purple-600 underline">
                          View Report
                        </a>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Blockchain Info */}
              <Card className="bg-gradient-to-r from-purple-50 to-pink-50">
                <CardHeader>
                  <CardTitle className="text-purple-800">Blockchain Verification</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Network:</span>
                      <Badge variant="outline">Arbitrum (Simulated)</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Product NFT:</span>
                      <span className="text-xs font-mono">{product.txnHash ? `${product.txnHash.substring(0, 16)}...` : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Root Hash:</span>
                      <span className="text-xs font-mono">{productHash ? `${productHash.substring(0, 16)}...` : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Chain Integrity:</span>
                      <Badge variant={verified ? "default" : "destructive"}>
                        {verified ? "Verified" : "Compromised"}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Final Hash:</span>
                      <span className="text-xs font-mono">{productHash ? `${productHash.substring(0, 24)}...` : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Transaction Hash:</span>
                      <span className="text-xs font-mono">{product.txnHash ? `${product.txnHash.substring(0, 24)}...` : 'N/A'}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
