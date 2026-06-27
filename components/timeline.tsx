import { CheckCircle, MapPin, User, Clock, Hash } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface TimelineEvent {
  id: string;
  type: string;
  currHash?: string;
  hash?: string;
  prevHash?: string;
  geo?: { lat: number; lng: number; address?: string };
  geoLocation?: { lat: number; lng: number; address?: string };
  metadata?: Record<string, string | undefined>;
  photo?: string;
  notes?: string;
  timestamp: string;
  actorName: string;
  txnHash: string;
}

interface TimelineProps {
  events: TimelineEvent[];
  verified: boolean;
}

export default function Timeline({ events, verified }: TimelineProps) {
  const getEventColor = (type: string) => {
    switch (type) {
      case 'COLLECTED': return 'bg-green-500';
      case 'PICKUP': return 'bg-blue-500';
      case 'TRANSPORT': return 'bg-yellow-500';
      case 'PROCESSING': return 'bg-purple-500';
      case 'QUALITY_CHECK': return 'bg-indigo-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Journey Timeline</h2>
        <Badge variant={verified ? "default" : "destructive"} className="flex items-center gap-2">
          <CheckCircle className="h-4 w-4" />
          {verified ? 'Verified Chain' : 'Chain Compromised'}
        </Badge>
      </div>

      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-6 top-0 h-full w-0.5 bg-gray-200"></div>

        {events.map((event, index) => (
          <div key={event.id} className="relative flex items-start space-x-4 pb-8">
            {/* Event dot */}
            <div
              className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full ${getEventColor(
                event.type,
              )} shadow-lg`}
            >
              <CheckCircle className="h-6 w-6 text-white" />
            </div>

            {/* Event card */}
            <Card className="flex-1 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-lg">{event.type.replace('_', ' ')}</h3>
                  <Badge variant="outline" className="text-xs">
                    Step {index + 1}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                  <div className="flex items-center text-sm text-gray-600">
                    <User className="h-4 w-4 mr-2" />
                    {event.actorName}
                  </div>
                  <div className="flex items-center text-sm text-gray-600">
                    <Clock className="h-4 w-4 mr-2" />
                    {new Date(event.timestamp).toLocaleString()}
                  </div>
                  <div className="flex items-center text-sm text-gray-600">
                    <MapPin className="h-4 w-4 mr-2" />
                    {(() => {
                      const geo = event.geoLocation || event.geo;
                      return geo ? `${geo.lat.toFixed(4)}, ${geo.lng.toFixed(4)}` : 'Location unavailable';
                    })()}
                  </div>
                  <div className="flex items-center text-sm text-gray-600">
                    <Hash className="h-4 w-4 mr-2" />
                    <span className="font-mono text-xs">
                      {(event.currHash || event.hash || '').substring(0, 16)}...
                    </span>
                  </div>
                </div>

                {event.metadata?.checkpoint && (
                  <p className="text-sm text-gray-700 mb-1">Checkpoint: {event.metadata.checkpoint}</p>
                )}
                {event.metadata?.remarks && (
                  <p className="text-sm text-gray-700 mb-1">{event.metadata.remarks}</p>
                )}
                {event.metadata?.processingDetails && (
                  <p className="text-sm text-gray-700 mb-1">{event.metadata.processingDetails}</p>
                )}
                {event.notes && <p className="text-sm text-gray-700 mb-1">{event.notes}</p>}

                {event.photo && (
                  <img 
                    src={event.photo} 
                    alt={`${event.type} photo`}
                    className="w-full h-48 object-cover rounded-lg mb-3"
                  />
                )}

                <div className="bg-gray-50 rounded-lg p-3 text-xs font-mono">
                  <div className="mb-1">
                    <span className="text-gray-500">Blockchain Txn:</span> {event.txnHash}
                  </div>
                  <div className="mb-1">
                    <span className="text-gray-500">Event Hash:</span> {event.currHash || event.hash}
                  </div>
                  {event.prevHash && (
                    <div>
                      <span className="text-gray-500">Prev Hash:</span> {event.prevHash}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}