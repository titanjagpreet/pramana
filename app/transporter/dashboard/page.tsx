'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Truck, Search, Plus, Eye, LogOut, MapPin, Calendar } from 'lucide-react';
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
  chainVerified?: boolean;
}

export default function TransporterDashboard() {
  const [user, setUser] = useState<any>(null);
  const [searchBatchId, setSearchBatchId] = useState('');
  const [currentBatch, setCurrentBatch] = useState<Batch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showAddEvent, setShowAddEvent] = useState(false);
  const router = useRouter();

  const [eventData, setEventData] = useState({
    type: '',
    lat: '',
    lng: '',
    vehicleId: '',
    driverName: '',
    checkpoint: '',
    conditionNotes: '',
    image: '',
    remarks: '',
  });

  const [locationPermission, setLocationPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  const getStageProgress = (events: TraceEvent[]) => {
    const completed = stageOrder.filter((stage) => events.some((event) => event.type === stage)).length;
    return (completed / stageOrder.length) * 100;
  };

  const isPickup = eventData.type === 'PICKUP';
  const isTransport = eventData.type === 'TRANSPORT';
  const isQualityCheck = eventData.type === 'QUALITY_CHECK';

  useEffect(() => {
    // Get user from cookie
    const cookies = document.cookie.split(';');
    const userCookie = cookies.find(c => c.trim().startsWith('user-session='));
    if (userCookie) {
      const userData = JSON.parse(decodeURIComponent(userCookie.split('=')[1]));
      if (userData.role !== 'transporter') {
        router.push('/auth/login');
        return;
      }
      setUser(userData);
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
        setEventData(prev => ({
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

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBatch) return;

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: currentBatch.batchId,
          type: eventData.type,
          lat: parseFloat(eventData.lat),
          lng: parseFloat(eventData.lng),
          vehicleId: eventData.vehicleId,
          driverName: eventData.driverName,
          checkpoint: eventData.checkpoint,
          conditionNotes: eventData.conditionNotes,
          image: eventData.image,
          remarks: eventData.remarks,
          userId: user.id,
        }),
      });

      const data = await response.json();

      if (data.success) {
        const updatedBatch = data.batch as Batch;
        const verifyResponse = await fetch('/api/verify-simulated-chain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ events: updatedBatch.events }),
        });
        const verifyData = await verifyResponse.json();
        setCurrentBatch({
          ...updatedBatch,
          chainVerified: verifyData.success ? verifyData.valid ?? verifyData.verified : false,
          currentStage: updatedBatch.currentStage ?? (updatedBatch.events[updatedBatch.events.length - 1]?.type ?? 'INITIATED'),
        });
        setShowAddEvent(false);
        setEventData({
          type: '',
          lat: '',
          lng: '',
          vehicleId: '',
          driverName: '',
          checkpoint: '',
          conditionNotes: '',
          image: '',
          remarks: '',
        });
      } else {
        setError(data.error || 'Failed to add event');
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
              <span className="rounded-full bg-sky-100 p-3 text-sky-600">
                <Truck className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs tracking-[0.3em] uppercase text-sky-600/80">Logistics LiveOps</p>
                <h1 className="text-2xl font-semibold text-slate-900">Transporter Control Tower</h1>
                <p className="text-sm text-slate-500">Keep the cold-chain unbroken, {user.name}.</p>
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
            {currentBatch && <TabsTrigger value="batch">Current Batch</TabsTrigger>}
          </TabsList>

          <TabsContent value="search">
            <Card className="border border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Search className="h-5 w-5 mr-2" />
                  Search for Batch
                </CardTitle>
                <CardDescription>
                  Enter the batch ID to track and add transport events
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
                    className="bg-sky-500 hover:bg-sky-400 text-white"
                  >
                    {loading ? 'Searching...' : 'Search'}
                  </Button>
                </div>

                {currentBatch &&
                  (() => {
                    const initialMetadata = currentBatch.events[0]?.metadata ?? {};
                    const latestEvent = currentBatch.events[currentBatch.events.length - 1];
                    const latestMetadata = latestEvent?.metadata ?? {};
                    const latestLocation = latestEvent?.geoLocation ?? currentBatch.events[0]?.geoLocation;
                    const lifecycleStage = stageOrder.includes(currentBatch.currentStage as Stage)
                      ? (currentBatch.currentStage as Stage)
                      : undefined;
                    const progressValue = getStageProgress(currentBatch.events);

                    return (
                      <div className="mt-6 p-6 rounded-xl border border-slate-200 bg-slate-100 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                          <div>
                            <h3 className="text-lg font-semibold text-slate-900">
                              {currentBatch.herbName || initialMetadata.herbName || 'Herb Batch'}
                            </h3>
                            <p className="text-sm text-slate-600">
                              Created {new Date(currentBatch.createdAt).toLocaleDateString()} ·{' '}
                              Quantity {initialMetadata.quantity || 'N/A'}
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
                            <MapPin className="h-4 w-4 mr-1 text-sky-500" />
                            {latestLocation
                              ? `${latestLocation.lat.toFixed(4)}, ${latestLocation.lng.toFixed(4)}`
                              : 'Location unavailable'}
                      </div>
                      <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-1 text-sky-500" />
                            Last Update: {new Date(latestEvent?.timestamp ?? currentBatch.createdAt).toLocaleString()}
                          </div>
                        </div>

                        <div className="rounded border border-sky-300 bg-white p-3 text-xs text-slate-600 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-700">Latest Checkpoint</span>
                            <Badge variant="outline">{latestEvent?.type || 'N/A'}</Badge>
                          </div>
                          <div>{latestMetadata.checkpoint || 'No checkpoint details'}</div>
                          {latestMetadata.conditionNotes && (
                            <div>Condition: {latestMetadata.conditionNotes}</div>
                          )}
                          <div className="font-mono text-[10px] text-slate-500 truncate">
                            Txn: {latestEvent?.txnHash}
                      </div>
                    </div>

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
                        variant="outline"
                            onClick={() => setShowAddEvent(true)}
                            className="border-sky-400 text-sky-600 hover:bg-sky-50"
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add Event
                      </Button>
                    </div>
                  </div>
                    );
                  })()}
              </CardContent>
            </Card>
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
                            <Calendar className="h-4 w-4 mr-2 text-sky-500" />
                            Created {new Date(currentBatch.createdAt).toLocaleString()}
                          </div>
                          <div className="text-xs text-slate-500">
                            Quantity: {initialMetadata.quantity || 'N/A'} • Soil: {initialMetadata.soilType || 'N/A'}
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
                        <div>
                          <span className="font-medium">Organic Cert:</span> {initialMetadata.organicCertNo || 'N/A'}
                        </div>
                        <div>
                          <span className="font-medium">Latest Vehicle:</span> {currentBatch.events[currentBatch.events.length - 1]?.metadata?.vehicleId || 'N/A'}
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs uppercase text-slate-500">Journey Snapshots</p>
                          {currentBatch.events.slice(-4).reverse().map((event) => (
                            <div key={event.id} className="border border-sky-200 rounded-md p-2 text-xs bg-sky-50">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-sky-600">{event.type}</span>
                                <span className="font-mono text-[10px] text-slate-500">{event.txnHash.slice(0, 12)}…</span>
                              </div>
                              <div>{event.metadata.checkpoint || 'No checkpoint info'}</div>
                              {event.metadata.conditionNotes && (
                                <div>Condition: {event.metadata.conditionNotes}</div>
                              )}
                              <div>{event.actorName} • {new Date(event.timestamp).toLocaleString()}</div>
                      </div>
                          ))}
                    </div>
                  </CardContent>
                </Card>

                    <Card className="border border-slate-200 bg-white shadow-sm">
                  <CardHeader>
                        <CardTitle>Event History</CardTitle>
                        <CardDescription>{currentBatch.events.length} events recorded</CardDescription>
                  </CardHeader>
                      <CardContent className="max-h-96 overflow-y-auto space-y-4">
                      {currentBatch.events.map((event, index) => (
                          <div key={event.id} className="border-l-4 border-sky-200 pl-4">
                            <div className="flex items-center justify-between mb-1 text-slate-700">
                              <span className="font-semibold text-sm">{event.type}</span>
                              <span className="text-xs text-slate-500">Step {index + 1}</span>
                            </div>
                            <div className="text-sm text-slate-600">{event.actorName}</div>
                            <div className="text-xs text-slate-500">
                              {new Date(event.timestamp).toLocaleString()}
                          </div>
                            <div className="mt-1 text-sm">
                              {event.metadata.checkpoint || event.metadata.remarks || 'No details provided'}
                            </div>
                            <div className="mt-1 text-xs font-mono text-slate-500">
                              Prev: {event.prevHash.slice(0, 16)}… • Curr: {event.currHash.slice(0, 16)}…
                            </div>
                        </div>
                      ))}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
              );
            })()}
        </Tabs>

        {/* Add Event Dialog */}
        <Dialog open={showAddEvent} onOpenChange={setShowAddEvent}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Transport Event</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddEvent} className="space-y-4">
              <div>
                <Label htmlFor="eventType">Event Type</Label>
                <Select value={eventData.type} onValueChange={(value) => setEventData(prev => ({ ...prev, type: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select event type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PICKUP">Pickup from Farmer</SelectItem>
                    <SelectItem value="TRANSPORT">In Transit</SelectItem>
                    <SelectItem value="QUALITY_CHECK">Quality Check</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Event Location</Label>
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="eventLat">Latitude</Label>
                  <Input
                    id="eventLat"
                    type="number"
                    step="any"
                    value={eventData.lat}
                    onChange={(e) => setEventData(prev => ({ ...prev, lat: e.target.value }))}
                    required
                    placeholder="28.6139"
                  />
                </div>
                <div>
                  <Label htmlFor="eventLng">Longitude</Label>
                  <Input
                    id="eventLng"
                    type="number"
                    step="any"
                    value={eventData.lng}
                    onChange={(e) => setEventData(prev => ({ ...prev, lng: e.target.value }))}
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

              {(isPickup || isTransport) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="vehicleId">Vehicle / Container ID</Label>
                    <Input
                      id="vehicleId"
                      value={eventData.vehicleId}
                      onChange={(e) => setEventData((prev) => ({ ...prev, vehicleId: e.target.value }))}
                      placeholder="e.g., AR-09H-2345"
                    />
                  </div>
                  <div>
                    <Label htmlFor="driverName">{isPickup ? 'Pickup Agent' : 'Driver / Custodian'}</Label>
                    <Input
                      id="driverName"
                      value={eventData.driverName}
                      onChange={(e) => setEventData((prev) => ({ ...prev, driverName: e.target.value }))}
                      placeholder="Name & badge ID"
                    />
                  </div>
                </div>
              )}

              <div>
                <Label htmlFor="checkpoint">
                  {isQualityCheck ? 'Inspection Point' : 'Checkpoint / Route Description'}
                </Label>
                <Input
                  id="checkpoint"
                  value={eventData.checkpoint}
                  onChange={(e) => setEventData((prev) => ({ ...prev, checkpoint: e.target.value }))}
                  placeholder={
                    isQualityCheck ? 'e.g., QC lab at transporter hub' : 'e.g., Warehouse inspection at Jaipur hub'
                  }
                />
              </div>

              <div>
                <Label htmlFor="conditionNotes">
                  {isQualityCheck ? 'Inspection Findings' : 'Condition Notes'}
                </Label>
                <Textarea
                  id="conditionNotes"
                  value={eventData.conditionNotes}
                  onChange={(e) => setEventData((prev) => ({ ...prev, conditionNotes: e.target.value }))}
                  placeholder={
                    isQualityCheck
                      ? 'Moisture, contaminant check, lot acceptance details...'
                      : 'Temperature, seal status, quality check notes...'
                  }
                />
              </div>

              {!isQualityCheck && (
                <div>
                  <Label htmlFor="eventImage">Evidence Image URL</Label>
                <Input
                  id="eventImage"
                  value={eventData.image}
                  onChange={(e) => setEventData((prev) => ({ ...prev, image: e.target.value }))}
                  placeholder="https://example.com/checkpoint.jpg"
                />
                </div>
              )}

              <div>
                <Label htmlFor="eventRemarks">Additional Remarks</Label>
                <Textarea
                  id="eventRemarks"
                  value={eventData.remarks}
                  onChange={(e) => setEventData((prev) => ({ ...prev, remarks: e.target.value }))}
                  placeholder={
                    isPickup
                      ? 'Pickup conditions, farmer handoff details...'
                      : isQualityCheck
                      ? 'Quality reference, samples collected...'
                      : 'Any other important notes...'
                  }
                />
              </div>

              <div className="flex space-x-2">
                <Button type="submit" disabled={loading} className="flex-1">
                  {loading ? 'Adding...' : 'Add Event'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowAddEvent(false)}>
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