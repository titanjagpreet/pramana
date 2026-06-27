'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Factory, Search, Package, QrCode, Eye, LogOut, MapPin, Calendar, Hash } from 'lucide-react';
import { useRouter } from 'next/navigation';

const stageOrder = ['COLLECTED', 'PICKUP', 'TRANSPORT', 'QUALITY_CHECK', 'PROCESSING'] as const;
type Stage = (typeof stageOrder)[number];

interface TraceEvent {
  id: string;
  batchId: string;
  actorRole: string;
  actorName: string;
  type: Stage;
  geoLocation: { lat: number; lng: number; address?: string };
  timestamp: string;
  metadata: Record<string, string | undefined>;
  prevHash: string;
  currHash: string;
  txnHash: string;
}

interface Batch {
  batchId: string;
  herbName?: string;
  createdAt: string;
  currentStage: Stage | 'INITIATED';
  events: TraceEvent[];
  productId?: string;
  qrCode?: string;
  chainVerified?: boolean;
}

interface Product {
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

export default function ManufacturerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [searchBatchId, setSearchBatchId] = useState('');
  const [currentBatch, setCurrentBatch] = useState<Batch | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showCreateProduct, setShowCreateProduct] = useState(false);
  const router = useRouter();

  const [productData, setProductData] = useState({
    productName: '',
    finalImage: '',
    processingDetails: '',
    qualityReport: '',
    lat: '',
    lng: '',
    outputQuantity: '',
    expiryDate: '',
    remarks: '',
  });

  const [locationPermission, setLocationPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  const getStageProgress = (events: TraceEvent[]) => {
    const completed = stageOrder.filter((stage) => events.some((event) => event.type === stage)).length;
    return (completed / stageOrder.length) * 100;
  };

  useEffect(() => {
    // Get user from cookie
    const cookies = document.cookie.split(';');
    const userCookie = cookies.find(c => c.trim().startsWith('user-session='));
    if (userCookie) {
      const userData = JSON.parse(decodeURIComponent(userCookie.split('=')[1]));
      if (userData.role !== 'manufacturer') {
        router.push('/auth/login');
        return;
      }
      setUser(userData);
      fetchProducts(userData.id);
    } else {
      router.push('/auth/login');
    }

    // Check geolocation permission
    if (navigator.permissions) {
      navigator.permissions.query({ name: 'geolocation' }).then((result) => {
        setLocationPermission(result.state === 'granted' ? 'granted' : result.state === 'denied' ? 'denied' : 'prompt');
      });
    }
  }, [router]);

  const fetchProducts = async (userId: string) => {
    try {
      const response = await fetch(`/api/products?userId=${userId}`);
      const data = await response.json();
      if (data.success) {
        setProducts(data.products);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const handleLogout = () => {
    document.cookie = 'user-session=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT';
    router.push('/auth/login');
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser');
      return;
    }

    setIsGettingLocation(true);
    setError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setProductData(prev => ({
          ...prev,
          lat: latitude.toString(),
          lng: longitude.toString()
        }));
        setLocationPermission('granted');
        setIsGettingLocation(false);
      },
      (error) => {
        console.error('Error getting location:', error);
        let errorMessage = 'Failed to get location';
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location access denied. Please enable location permissions.';
            setLocationPermission('denied');
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information unavailable.';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out.';
            break;
        }
        
        setError(errorMessage);
        setIsGettingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    );
  };

  const handleSearchBatch = async () => {
    if (!searchBatchId.trim()) {
      setError('Please enter a batch ID');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/batches?batchId=${searchBatchId}`);
      const data = await response.json();

      if (data.success) {
        const batch = data.batch as Batch;
        try {
          const verifyResponse = await fetch('/api/verify-simulated-chain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ events: batch.events }),
          });
          const verifyData = await verifyResponse.json();
          setCurrentBatch({
            ...batch,
            chainVerified: verifyData.success ? verifyData.valid ?? verifyData.verified : false,
            currentStage: batch.currentStage ?? (batch.events[batch.events.length - 1]?.type ?? 'INITIATED'),
          });
        } catch (verificationError) {
          console.error('Chain verification failed:', verificationError);
          setCurrentBatch({
            ...batch,
            chainVerified: false,
            currentStage: batch.currentStage ?? (batch.events[batch.events.length - 1]?.type ?? 'INITIATED'),
          });
        }
      } else {
        setError('Batch not found');
        setCurrentBatch(null);
      }
    } catch (error) {
      setError('Network error occurred');
      setCurrentBatch(null);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBatch) return;

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: currentBatch.batchId,
          productName: productData.productName,
          finalImage: productData.finalImage,
          processingDetails: productData.processingDetails,
          qualityReport: productData.qualityReport,
          userId: user.id,
          lat: parseFloat(productData.lat),
          lng: parseFloat(productData.lng),
          outputQuantity: productData.outputQuantity,
          expiryDate: productData.expiryDate,
          remarks: productData.remarks,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setProducts((prev) => [data.product, ...prev]);
        if (data.batch) {
          const verifyResponse = await fetch('/api/verify-simulated-chain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ events: data.batch.events }),
          });
          const verifyData = await verifyResponse.json();
          setCurrentBatch({
            ...data.batch,
            chainVerified: verifyData.success ? verifyData.valid ?? verifyData.verified : false,
            currentStage:
              data.batch.currentStage ?? (data.batch.events[data.batch.events.length - 1]?.type ?? 'INITIATED'),
          });
        }
        setShowCreateProduct(false);
        setProductData({
          productName: '',
          finalImage: '',
          processingDetails: '',
          qualityReport: '',
          lat: '',
          lng: '',
          outputQuantity: '',
          expiryDate: '',
          remarks: '',
        });
      } else {
        setError(data.error || 'Failed to create product');
      }
    } catch (error) {
      setError('Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center gap-4">
              <span className="rounded-full bg-violet-100 p-3 text-violet-600">
                <Factory className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs tracking-[0.3em] uppercase text-violet-600/80">Processing Quality Console</p>
                <h1 className="text-2xl font-semibold text-slate-900">Manufacturer Operations Center</h1>
                <p className="text-sm text-slate-500">Finalize batches with confidence, {user.name}.</p>
              </div>
            </div>
            <Button
              variant="outline"
              className="border-slate-300 text-slate-700 hover:bg-slate-100"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <Tabs defaultValue="search" className="space-y-6">
          <TabsList>
            <TabsTrigger value="search">Find Batch</TabsTrigger>
            <TabsTrigger value="products">My Products ({products.length})</TabsTrigger>
            {currentBatch && <TabsTrigger value="batch">Current Batch</TabsTrigger>}
          </TabsList>

          <TabsContent value="search">
            <Card className="border-slate-800 bg-slate-900/70 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center text-white">
                  <Search className="h-5 w-5 mr-2" />
                  Search for Batch to Process
                </CardTitle>
                <CardDescription className="text-slate-300">
                  Enter the batch ID to create final products from processed herbs
                </CardDescription>
              </CardHeader>
              <CardContent>
                {error && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <div className="flex flex-col sm:flex-row gap-4">
                  <Input
                    placeholder="Enter batch ID (e.g., abc123...)"
                    value={searchBatchId}
                    onChange={(e) => setSearchBatchId(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    onClick={handleSearchBatch}
                    disabled={loading}
                    className="bg-violet-500 hover:bg-violet-400 text-white"
                  >
                    {loading ? 'Searching...' : 'Search'}
                  </Button>
                </div>

                {currentBatch &&
                  (() => {
                    const initialMetadata = currentBatch.events[0]?.metadata ?? {};
                    const latestEvent = currentBatch.events[currentBatch.events.length - 1];
                    const lifecycleStage = stageOrder.includes(currentBatch.currentStage as Stage)
                      ? (currentBatch.currentStage as Stage)
                      : undefined;
                    const progressValue = getStageProgress(currentBatch.events);
                    return (
                      <div className="mt-6 p-6 space-y-4 rounded-xl border border-slate-200 bg-slate-100">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                          <div>
                            <h3 className="text-lg font-semibold text-slate-900">
                              {currentBatch.herbName || initialMetadata.herbName || 'Herb Batch'}
                            </h3>
                            <p className="text-sm text-slate-600">
                              Created {new Date(currentBatch.createdAt).toLocaleString()} • Quantity{' '}
                              {initialMetadata.quantity || 'N/A'}
                            </p>
                          </div>
                          <Badge variant={currentBatch.chainVerified ? 'default' : 'destructive'}>
                            {currentBatch.chainVerified ? 'Chain Verified' : 'Chain Alert'}
                          </Badge>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                            <span>Lifecycle Progress</span>
                            <span>{lifecycleStage ?? 'INITIATED'}</span>
                          </div>
                          <Progress value={progressValue} className="h-2 bg-slate-200" />
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4 text-sm text-slate-600 space-y-2 sm:space-y-0">
                          <div className="flex items-center">
                            <MapPin className="h-4 w-4 mr-1 text-violet-500" />
                            {initialMetadata.harvestDate
                              ? new Date(initialMetadata.harvestDate).toLocaleDateString()
                              : 'Harvest date unavailable'}
                          </div>
                          <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-1 text-violet-500" />
                            Latest Event: {new Date(latestEvent?.timestamp ?? currentBatch.createdAt).toLocaleString()}
                          </div>
                        </div>

                        {latestEvent && (
                          <div className="bg-white border border-violet-200 rounded-lg p-3">
                            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                              <span>Latest Hash (Product Root)</span>
                              <Badge variant="outline">{latestEvent.type}</Badge>
                            </div>
                            <div className="font-mono text-sm text-slate-700 truncate">{latestEvent.currHash}</div>
                            {latestEvent.metadata.processingDetails && (
                              <div className="text-xs text-slate-600 mt-1">
                                {latestEvent.metadata.processingDetails}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            className="bg-slate-200 hover:bg-slate-300 text-slate-700 border border-slate-300"
                            onClick={() => window.open(`/batch/${currentBatch.batchId}`, '_blank')}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View Details
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setShowCreateProduct(true)}
                            className="bg-violet-500 text-white hover:bg-violet-400"
                          >
                            <Package className="h-4 w-4 mr-1" />
                            Create Product
                          </Button>
                        </div>
                      </div>
                    );
                  })()}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="products">
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">Your Products</h2>
                  <p className="text-sm text-slate-500">Every product is minted with provenance and consumer-ready artifacts.</p>
                </div>
                <Badge variant="outline" className="border-slate-300 text-slate-700 px-3 py-1 text-sm uppercase tracking-wide bg-white">
                  {products.length} Products
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((product) => (
                  <Card
                    key={product.productId}
                    className="overflow-hidden border border-slate-200 bg-white shadow-sm transition-transform hover:-translate-y-1"
                  >
                    {product.finalImage && (
                      <img
                        src={product.finalImage}
                        alt={product.name}
                        className="w-full h-48 object-cover"
                      />
                    )}
                    <CardHeader className="space-y-3">
                      <CardTitle className="flex items-center justify-between text-slate-900">
                        {product.name}
                        <Badge variant="outline">
                          <Hash className="h-3 w-3 mr-1" />
                          Finalized
                        </Badge>
                      </CardTitle>
                      <CardDescription className="text-sm text-slate-600 space-y-1">
                        <div className="flex items-center text-slate-600">
                          <Calendar className="h-4 w-4 mr-2 text-violet-500" />
                          Created {new Date(product.createdAt).toLocaleDateString()}
                        </div>
                        {product.expiryDate && (
                          <div className="text-xs text-slate-500">
                            Expiry {new Date(product.expiryDate).toLocaleDateString()}
                          </div>
                        )}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-sm text-slate-600 space-y-1">
                        <div>Batch: {product.linkedBatch.substring(0, 10)}…</div>
                        <div>Txn: {product.txnHash.substring(0, 18)}…</div>
                        <div>Total Events: {product.totalEvents}</div>
                        <div className="font-mono text-xs text-slate-500">
                          Final Hash: {product.finalHash.substring(0, 24)}…
                        </div>
                      </div>
                      {product.processingDetails && (
                        <div className="text-xs text-slate-600 bg-violet-50 border border-violet-200 rounded p-3">
                          {product.processingDetails}
                        </div>
                      )}
                      <div className="text-xs text-slate-500 space-y-1">
                        <div>Output: {product.outputQuantity || 'N/A'}</div>
                        <div>Notes: {product.notes || 'No additional notes'}</div>
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-slate-300 text-slate-700 hover:bg-slate-100"
                          onClick={() => window.open(`/product/${product.productId}`, '_blank')}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Button>

                        {product.qrUrl && (
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button size="sm" className="bg-violet-500 hover:bg-violet-400 text-white">
                                <QrCode className="h-4 w-4 mr-1" />
                                QR Code
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>QR Code for {product.name}</DialogTitle>
                              </DialogHeader>
                              <div className="text-center">
                                {product.qrUrl.startsWith('data:image') && (
                                  <img src={product.qrUrl} alt="Product QR Code" className="mx-auto mb-4" />
                                )}
                                <p className="text-sm text-gray-600">
                                  Scan to view product details and full traceability
                                </p>
                                <p className="mt-2 break-all text-xs text-gray-500">
                                  {typeof window !== 'undefined'
                                    ? `${window.location.origin}/product/${product.productId}`
                                    : `/product/${product.productId}`}
                                </p>
                              </div>
                            </DialogContent>
                          </Dialog>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {products.length === 0 && (
                <Card className="text-center py-12 border border-slate-200 bg-white shadow-sm">
                  <CardContent>
                    <Package className="h-12 w-12 text-slate-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-slate-900 mb-2">No products yet</h3>
                    <p className="text-slate-500 mb-4">Create your first product from a processed batch</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          {currentBatch &&
            (() => {
              const initialMetadata = currentBatch.events[0]?.metadata ?? {};
              const lifecycleStage = stageOrder.includes(currentBatch.currentStage as Stage)
                ? (currentBatch.currentStage as Stage)
                : undefined;
              const progressValue = getStageProgress(currentBatch.events);
              return (
                <TabsContent value="batch">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card className="border border-slate-200 bg-white shadow-sm">
                      <CardHeader className="space-y-3">
                        <div className="flex items-center justify-between">
                          <CardTitle>
                            {currentBatch.herbName || initialMetadata.herbName || 'Herb Batch'}
                          </CardTitle>
                          <Badge variant={currentBatch.chainVerified ? 'default' : 'destructive'}>
                            {currentBatch.chainVerified ? 'Chain Verified' : 'Chain Alert'}
                          </Badge>
                        </div>
                        <CardDescription className="text-sm text-slate-600 space-y-1">
                          <div className="flex items-center text-slate-600">
                            <Calendar className="h-4 w-4 mr-2 text-violet-500" />
                            Created {new Date(currentBatch.createdAt).toLocaleString()}
                          </div>
                          <div className="text-xs text-slate-500">
                            Organic Cert: {initialMetadata.organicCertNo || 'N/A'}
                          </div>
                        </CardDescription>
                        <div>
                          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                            <span>Lifecycle Progress</span>
                            <span>{lifecycleStage ?? 'INITIATED'}</span>
                          </div>
                          <Progress value={progressValue} className="h-2 bg-slate-200" />
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 text-sm text-slate-600">
                        <div>Harvest Date: {initialMetadata.harvestDate || 'N/A'}</div>
                        <div>Quantity: {initialMetadata.quantity || 'N/A'}</div>
                        <div>Soil Type: {initialMetadata.soilType || 'N/A'}</div>
                        <div className="font-mono text-xs text-slate-500">
                          Last Hash: {currentBatch.events[currentBatch.events.length - 1]?.currHash ?? 'N/A'}
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border border-slate-200 bg-white shadow-sm">
                      <CardHeader>
                        <CardTitle>Processing Information</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 text-sm text-slate-600">
                        <div className="flex justify-between">
                          <span>Total Events</span>
                          <Badge>{currentBatch.events.length}</Badge>
                        </div>
                        <div className="flex justify-between">
                          <span>Journey Days</span>
                          <span>
                            {Math.max(
                              1,
                              Math.round(
                                (Date.now() - new Date(currentBatch.createdAt).getTime()) / (1000 * 60 * 60 * 24),
                              ),
                            )}
                          </span>
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs uppercase text-slate-500">Recent Events</p>
                          {currentBatch.events.slice(-4).reverse().map((event) => (
                            <div key={event.id} className="border border-violet-200 rounded p-2 text-xs bg-violet-50">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-violet-600">{event.type}</span>
                                <span className="font-mono text-[10px] text-slate-500">
                                  {event.txnHash.slice(0, 16)}…
                                </span>
                              </div>
                              <div>{event.actorName} • {new Date(event.timestamp).toLocaleString()}</div>
                              {event.metadata.processingDetails && <div>{event.metadata.processingDetails}</div>}
                              {event.metadata.remarks && <div>{event.metadata.remarks}</div>}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>
              );
            })()}
        </Tabs>

        {/* Create Product Dialog */}
        <Dialog open={showCreateProduct} onOpenChange={setShowCreateProduct}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Final Product</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div>
                <Label htmlFor="productName">Product Name</Label>
                <Input
                  id="productName"
                  value={productData.productName}
                  onChange={(e) => setProductData((prev) => ({ ...prev, productName: e.target.value }))}
                  required
                  placeholder="e.g., Ashwagandha Powder 100g"
                  className="bg-slate-900/80 border-slate-700 text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="outputQuantity">Output Quantity (kg)</Label>
                  <Input
                    id="outputQuantity"
                    value={productData.outputQuantity}
                    onChange={(e) => setProductData((prev) => ({ ...prev, outputQuantity: e.target.value }))}
                    placeholder="e.g., 80"
                    className="bg-slate-900/80 border-slate-700 text-slate-100"
                  />
                </div>
                <div>
                  <Label htmlFor="expiryDate">Expiry Date</Label>
                  <Input
                    id="expiryDate"
                    type="date"
                    value={productData.expiryDate}
                    onChange={(e) => setProductData((prev) => ({ ...prev, expiryDate: e.target.value }))}
                    className="bg-slate-900/80 border-slate-700 text-slate-100"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="finalImage">Final Product Image URL</Label>
                <Input
                  id="finalImage"
                  value={productData.finalImage}
                  onChange={(e) => setProductData((prev) => ({ ...prev, finalImage: e.target.value }))}
                  placeholder="https://example.com/product.jpg"
                  className="bg-slate-900/80 border-slate-700 text-slate-100"
                />
              </div>

              <div>
                <Label htmlFor="qualityReport">Quality Report URL</Label>
                <Input
                  id="qualityReport"
                  value={productData.qualityReport}
                  onChange={(e) => setProductData((prev) => ({ ...prev, qualityReport: e.target.value }))}
                  placeholder="https://example.com/report.pdf"
                  className="bg-slate-900/80 border-slate-700 text-slate-100"
                />
              </div>

              <div>
                <Label>Manufacturing Location</Label>
                <div className="flex space-x-2 mb-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={getCurrentLocation}
                    disabled={isGettingLocation}
                    className="flex-1 border-slate-300 text-slate-700 hover:bg-slate-100"
                  >
                    <MapPin className="h-4 w-4 mr-2" />
                    {isGettingLocation ? 'Getting Location...' : 'Use Current Location'}
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="productLat">Latitude</Label>
                    <Input
                      id="productLat"
                      type="number"
                      step="any"
                      value={productData.lat}
                      onChange={(e) => setProductData((prev) => ({ ...prev, lat: e.target.value }))}
                      required
                      placeholder="28.6139"
                      className="bg-slate-900/80 border-slate-700 text-slate-100"
                    />
                  </div>
                  <div>
                    <Label htmlFor="productLng">Longitude</Label>
                    <Input
                      id="productLng"
                      type="number"
                      step="any"
                      value={productData.lng}
                      onChange={(e) => setProductData((prev) => ({ ...prev, lng: e.target.value }))}
                      required
                      placeholder="77.2090"
                      className="bg-slate-900/80 border-slate-700 text-slate-100"
                    />
                  </div>
                </div>
                {locationPermission === 'denied' && (
                  <p className="text-sm text-red-600 mt-2">
                    Location access denied. Please enable location permissions in your browser settings or enter coordinates manually.
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="processingDetails">Processing Details</Label>
                <Textarea
                  id="processingDetails"
                  value={productData.processingDetails}
                  onChange={(e) => setProductData((prev) => ({ ...prev, processingDetails: e.target.value }))}
                  required
                  placeholder="Drying, grinding, mixing ratios, packaging steps..."
                  className="bg-slate-900/80 border-slate-700 text-slate-100"
                />
              </div>

              <div>
                <Label htmlFor="productRemarks">Additional Remarks</Label>
                <Textarea
                  id="productRemarks"
                  value={productData.remarks}
                  onChange={(e) => setProductData((prev) => ({ ...prev, remarks: e.target.value }))}
                  placeholder="Quality certifications, usage instructions, storage advice..."
                  className="bg-slate-900/80 border-slate-700 text-slate-100"
                />
              </div>

              <div className="flex space-x-2">
                <Button type="submit" disabled={loading} className="flex-1">
                  {loading ? 'Creating...' : 'Create Product & Generate QR'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowCreateProduct(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
