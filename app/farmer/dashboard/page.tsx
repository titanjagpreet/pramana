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
import { Leaf, Plus, QrCode, MapPin, Calendar, Eye, LogOut } from 'lucide-react';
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
  qrCode?: string;
  events: TraceEvent[];
  chainVerified?: boolean;
}

export default function FarmerDashboard() {
  const getStageProgress = (events: TraceEvent[]) => {
    const completed = stageOrder.filter((stage) => events.some((event) => event.type === stage)).length;
    return (completed / stageOrder.length) * 100;
  };
  const [user, setUser] = useState<any>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const router = useRouter();

  const [formData, setFormData] = useState({
    herbName: '',
    harvestDate: '',
    lat: '',
    lng: '',
    image: '',
    quantity: '',
    soilType: '',
    organicCertNo: '',
    remarks: ''
  });

  const [locationPermission, setLocationPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  useEffect(() => {
    // Get user from cookie
    const cookies = document.cookie.split(';');
    const userCookie = cookies.find(c => c.trim().startsWith('user-session='));
    if (userCookie) {
      const userData = JSON.parse(decodeURIComponent(userCookie.split('=')[1]));
      setUser(userData);
      fetchBatches(userData.id);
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

  const fetchBatches = async (userId: string) => {
    try {
      const response = await fetch(`/api/batches?userId=${userId}`);
      const data = await response.json();
      if (data.success) {
        const batchesWithStatus: Batch[] = await Promise.all(
          (data.batches as Batch[]).map(async (batch) => {
            try {
              const verifyResponse = await fetch('/api/verify-simulated-chain', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ events: batch.events }),
              });
              const verifyData = await verifyResponse.json();
              return {
                ...batch,
                chainVerified: verifyData.success ? verifyData.valid ?? verifyData.verified : false,
                currentStage: batch.currentStage ?? (batch.events[batch.events.length - 1]?.type ?? 'INITIATED'),
              };
            } catch (verificationError) {
              console.error('Error verifying batch chain:', verificationError);
              return {
                ...batch,
                chainVerified: false,
                currentStage: batch.currentStage ?? (batch.events[batch.events.length - 1]?.type ?? 'INITIATED'),
              };
            }
          }),
        );

        setBatches(batchesWithStatus);
      }
    } catch (error) {
      console.error('Error fetching batches:', error);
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
        setFormData(prev => ({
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

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          herbName: formData.herbName,
          harvestDate: formData.harvestDate,
          quantity: formData.quantity,
          soilType: formData.soilType,
          organicCertNo: formData.organicCertNo,
          image: formData.image,
          remarks: formData.remarks,
          lat: parseFloat(formData.lat),
          lng: parseFloat(formData.lng),
          userId: user.id,
        }),
      });

      const data = await response.json();

      if (data.success) {
        fetchBatches(user.id);
        setShowCreateForm(false);
        setFormData({
          herbName: '',
          harvestDate: '',
          lat: '',
          lng: '',
          image: '',
          quantity: '',
          soilType: '',
          organicCertNo: '',
          remarks: ''
        });
      } else {
        setError(data.error || 'Failed to create batch');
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
              <span className="rounded-full bg-emerald-100 p-3 text-emerald-600">
                <Leaf className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs tracking-[0.3em] uppercase text-emerald-600/80">Pramana Grower Studio</p>
                <h1 className="text-2xl font-semibold text-slate-900">Farmer Command Center</h1>
                <p className="text-sm text-slate-500">Authenticity begins with you, {user.name}.</p>
              </div>
            </div>
            <Button variant="outline" className="border-slate-300 text-slate-700 hover:bg-slate-100" onClick={handleLogout}>
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <Tabs defaultValue="batches" className="space-y-6">
          <TabsList>
            <TabsTrigger value="batches">My Batches</TabsTrigger>
            <TabsTrigger value="create">Create New Batch</TabsTrigger>
          </TabsList>

          <TabsContent value="batches">
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">Your Herb Batches</h2>
                  <p className="text-sm text-slate-500">Monitor lifecycle progression, chain health, and recent activity.</p>
                </div>
                <Badge variant="outline" className="border-slate-300 text-slate-700 px-3 py-1 text-sm uppercase tracking-wide bg-white">
                  {batches.length} Active Batches
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {batches.map((batch) => {
                  const firstEvent = batch.events[0];
                  const latestEvent = batch.events[batch.events.length - 1];
                  const metadata = firstEvent?.metadata ?? {};
                  const latestMetadata = latestEvent?.metadata ?? {};
                  const location = firstEvent?.geoLocation;
                  const lifecycleStage = stageOrder.includes(batch.currentStage as Stage)
                    ? (batch.currentStage as Stage)
                    : undefined;
                  const progressValue = getStageProgress(batch.events);

                  return (
                    <Card
                      key={batch.batchId}
                      className="overflow-hidden border border-slate-200 bg-white shadow-sm transition-transform hover:-translate-y-1"
                    >
                      <CardHeader className="space-y-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg font-semibold text-slate-900">
                            {batch.herbName || metadata.herbName || 'Herb Batch'}
                          </CardTitle>
                          <Badge variant={batch.chainVerified ? 'default' : 'destructive'}>
                            {batch.chainVerified ? 'Chain Verified' : 'Chain Alert'}
                          </Badge>
                        </div>
                        <CardDescription className="text-sm text-slate-600 space-y-1">
                          <div className="flex items-center text-slate-600">
                            <Calendar className="h-4 w-4 mr-2 text-emerald-500" />
                            Harvested:{' '}
                            {metadata.harvestDate
                              ? new Date(metadata.harvestDate).toLocaleDateString()
                              : new Date(batch.createdAt).toLocaleDateString()}
                          </div>
                          <div className="text-xs text-slate-500">
                            Organic Cert: {metadata.organicCertNo || 'N/A'}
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
                      <CardContent className="space-y-4">
                        <div className="space-y-2 text-sm text-slate-700">
                          <div className="flex items-center">
                            <MapPin className="h-4 w-4 mr-2 text-slate-500" />
                            {location
                              ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
                              : 'Location unavailable'}
                          </div>
                          <div>
                            <span className="font-medium">Quantity:</span> {metadata.quantity || 'N/A'}
                          </div>
                          <div>
                            <span className="font-medium">Soil Type:</span> {metadata.soilType || 'N/A'}
                          </div>
                          <div>
                            <span className="font-medium">Remarks:</span> {metadata.remarks || 'No remarks'}
                          </div>
                        </div>

                        {latestEvent && (
                          <div className="rounded-md border border-dashed border-emerald-200 p-3 text-xs text-slate-600 space-y-1 bg-emerald-50/40">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-slate-700">Latest Timeline Update</span>
                              <Badge variant="outline">{latestEvent.type}</Badge>
                            </div>
                            <div>
                              {new Date(latestEvent.timestamp).toLocaleString()} • {latestEvent.actorName}
                            </div>
                            {latestMetadata.remarks && <div>{latestMetadata.remarks}</div>}
                            <div className="font-mono text-[10px] text-slate-500 truncate">
                              Hash: {latestEvent.currHash}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2">
                          <div className="text-xs font-semibold text-slate-500 uppercase">Recent Event Logs</div>
                          <div className="space-y-1">
                            {batch.events
                              .slice(-3)
                              .reverse()
                              .map((event) => (
                                <div
                                  key={event.id}
                                  className="rounded border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-600"
                                >
                                  <div className="flex items-center justify-between">
                                    <span>{event.type}</span>
                                    <span className="font-mono text-[10px] text-slate-500">
                                      {event.txnHash.slice(0, 12)}…
                                    </span>
                                  </div>
                                  <div className="text-[11px]">
                                    {event.actorName} • {new Date(event.timestamp).toLocaleString()}
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>

                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-slate-300 text-slate-700 hover:bg-slate-100"
                            onClick={() => window.open(`/batch/${batch.batchId}`, '_blank')}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>

                          {batch.qrCode && (
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button size="sm" className="bg-emerald-500 hover:bg-emerald-400 text-white">
                                  <QrCode className="h-4 w-4 mr-1" />
                                  QR Code
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>
                                    QR Code for {batch.herbName || metadata.herbName || 'Herb Batch'}
                                  </DialogTitle>
                                </DialogHeader>
                                <div className="text-center">
                                  <img
                                    src={batch.qrCode}
                                    alt="Batch QR Code"
                                    className="mx-auto mb-4"
                                  />
                                  <p className="text-sm text-gray-600">
                                    Scan to view batch details and journey
                                  </p>
                                  <p className="mt-2 break-all text-xs text-gray-500">
                                    {typeof window !== 'undefined'
                                      ? `${window.location.origin}/batch/${batch.batchId}`
                                      : `/batch/${batch.batchId}`}
                                  </p>
                                </div>
                              </DialogContent>
                            </Dialog>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {batches.length === 0 && (
                <Card className="text-center py-12">
                  <CardContent>
                    <Leaf className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No batches yet</h3>
                    <p className="text-gray-600 mb-4">Start tracking your herbs by creating your first batch</p>
                    <Button onClick={() => setShowCreateForm(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create First Batch
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="create">
            <Card className="border border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Create New Herb Batch</CardTitle>
                <CardDescription>
                  Start tracking a new herb batch from collection to consumer
                </CardDescription>
              </CardHeader>
              <CardContent>
                {error && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <form onSubmit={handleCreateBatch} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="herbName">Herb Name</Label>
                      <Input
                        id="herbName"
                        value={formData.herbName}
                        onChange={(e) => setFormData((prev) => ({ ...prev, herbName: e.target.value }))}
                        required
                        placeholder="e.g., Ashwagandha"
                      />
                    </div>
                    <div>
                      <Label htmlFor="harvestDate">Harvest Date</Label>
                      <Input
                        id="harvestDate"
                        type="date"
                        value={formData.harvestDate}
                        onChange={(e) => setFormData((prev) => ({ ...prev, harvestDate: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="quantity">Quantity (kg)</Label>
                      <Input
                        id="quantity"
                        value={formData.quantity}
                        onChange={(e) => setFormData((prev) => ({ ...prev, quantity: e.target.value }))}
                        required
                        placeholder="e.g., 120"
                      />
                    </div>
                    <div>
                      <Label htmlFor="soilType">Soil Type</Label>
                      <Input
                        id="soilType"
                        value={formData.soilType}
                        onChange={(e) => setFormData((prev) => ({ ...prev, soilType: e.target.value }))}
                        required
                        placeholder="e.g., Sandy Loam"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="organicCertNo">Organic Certification No.</Label>
                    <Input
                      id="organicCertNo"
                      value={formData.organicCertNo}
                      onChange={(e) => setFormData((prev) => ({ ...prev, organicCertNo: e.target.value }))}
                      placeholder="Certification reference"
                    />
                  </div>

                  <div>
                    <Label htmlFor="image">Harvest Image URL</Label>
                    <Input
                      id="image"
                      value={formData.image}
                      onChange={(e) => setFormData((prev) => ({ ...prev, image: e.target.value }))}
                      placeholder="https://example.com/herb-image.jpg"
                    />
                  </div>

                  <div>
                    <Label>Location</Label>
                    <div className="flex space-x-2 mb-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={getCurrentLocation}
                        disabled={isGettingLocation}
                        className="flex-1"
                      >
                        <MapPin className="h-4 w-4 mr-2" />
                        {isGettingLocation ? 'Getting Location...' : 'Use Current Location'}
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="lat">Latitude</Label>
                        <Input
                          id="lat"
                          type="number"
                          step="any"
                          value={formData.lat}
                          onChange={(e) => setFormData(prev => ({ ...prev, lat: e.target.value }))}
                          required
                          placeholder="28.6139"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="lng">Longitude</Label>
                        <Input
                          id="lng"
                          type="number"
                          step="any"
                          value={formData.lng}
                          onChange={(e) => setFormData(prev => ({ ...prev, lng: e.target.value }))}
                          required
                          placeholder="77.2090"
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
                    <Label htmlFor="remarks">Remarks</Label>
                    <Textarea
                      id="remarks"
                      value={formData.remarks}
                      onChange={(e) => setFormData((prev) => ({ ...prev, remarks: e.target.value }))}
                      placeholder="Weather conditions, soil quality, harvesting method..."
                    />
                  </div>

                  <Button type="submit" disabled={loading} className="w-full bg-green-600 hover:bg-green-700">
                    {loading ? 'Creating...' : 'Create Batch & Generate QR Code'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
