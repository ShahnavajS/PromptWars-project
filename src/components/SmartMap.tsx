import { useState, useEffect } from 'react';
import { GoogleMap, useJsApiLoader, Polygon, DirectionsRenderer, Marker } from '@react-google-maps/api';
import type { Zone } from '../types';

interface SmartMapProps {
  zones: Zone[];
  targetExit?: string;
  userPosition?: { lat: number; lng: number }; 
}

const STADIUM_CENTER = { lat: 37.403, lng: -121.969 }; // Levi's Stadium (example)

const zoneCoordinates: Record<string, {lat: number; lng: number}[]> = {
  'north-stand': [
    { lat: 37.404, lng: -121.970 }, { lat: 37.404, lng: -121.968 },
    { lat: 37.4035, lng: -121.968 }, { lat: 37.4035, lng: -121.970 }
  ],
  'south-stand': [
    { lat: 37.4025, lng: -121.970 }, { lat: 37.4025, lng: -121.968 },
    { lat: 37.402, lng: -121.968 }, { lat: 37.402, lng: -121.970 }
  ]
};

const mapContainerStyle = {
  width: '100%',
  height: '100%',
  borderRadius: '12px'
};

const options = {
  disableDefaultUI: true,
  mapId: 'STADIUM_MAP_ID', // Requires mapId for advanced styling
  styles: [ // Dark mode fallback if mapId isn't loaded
    { elementType: "geometry", stylers: [{ color: "#1d2c4d" }] },
    { elementType: "labels.text.fill", stylers: [{ color: "#8ec3b9" }] },
    { elementType: "labels.text.stroke", stylers: [{ color: "#1a3646" }] }
  ]
};

const LIBRARIES: ("places")[] = ["places"];

export default function SmartMap({ zones, targetExit, userPosition = { lat: 37.403, lng: -121.969 } }: SmartMapProps) {
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries: LIBRARIES
  });

  const [directions, setDirections] = useState<google.maps.DirectionsResult | null>(null);
  const [places, setPlaces] = useState<google.maps.places.PlaceResult[]>([]);

  useEffect(() => {
    if (isLoaded && window.google) {
      const isDemo = !import.meta.env.VITE_GOOGLE_MAPS_API_KEY || import.meta.env.VITE_GOOGLE_MAPS_API_KEY === 'demo-api-key';
      
      // Stop executing live Google APIs if we are in demo mode Without a real Key 
      if (isDemo) return;

      if (targetExit) {
        const directionsService = new window.google.maps.DirectionsService();
        const destination = zoneCoordinates[targetExit]?.[0] || STADIUM_CENTER;

        directionsService.route(
          {
            origin: userPosition,
            destination: destination,
            travelMode: window.google.maps.TravelMode.WALKING,
          },
          (result, status) => {
            if (status === window.google.maps.DirectionsStatus.OK && result) {
              setDirections(result);
            }
          }
        );
      }

      // Places API Matrix Integration for Food & Services
      const mapDummy = document.createElement('div');
      const placesService = new window.google.maps.places.PlacesService(mapDummy);
      placesService.nearbySearch({
        location: STADIUM_CENTER,
        radius: 200,
        type: 'restaurant'
      }, (results, status) => {
        if (status === window.google.maps.places.PlacesServiceStatus.OK && results) {
          setPlaces(results.slice(0, 5));
        }
      });
    }
  }, [isLoaded, targetExit, userPosition]);

  if (!isLoaded) return <div style={{height: '240px', background: '#0f172a', display: 'flex', alignItems: 'center', justifyContent:'center', color: '#64748b', borderRadius: '12px'}}>Loading Live Maps...</div>;

  return (
    <div style={{ height: '240px', width: '100%' }}>
      <GoogleMap
        mapContainerStyle={mapContainerStyle}
        zoom={17}
        center={STADIUM_CENTER}
        options={options}
      >
        {/* Nearby Services Display */}
        {places.map((place, i) => (place.geometry?.location) && (
          <Marker
            key={i}
            position={place.geometry.location}
            icon={{
              url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png'
            }}
            title={place.name}
          />
        ))}
        {/* Draw Live Density Polygons */}
        {zones.map((zone) => {
          if (!zoneCoordinates[zone.id]) return null;
          
          // Density color mapping logic
          let fillColor = '#10b981'; // safe green
          if (zone.density > 0.75) fillColor = '#ef4444'; // crowded red
          else if (zone.density > 0.5) fillColor = '#f59e0b'; // warning orange

          if (zone.lockdown) fillColor = '#7f1d1d'; // extreme red/dark

          return (
            <Polygon
              key={zone.id}
              paths={zoneCoordinates[zone.id]}
              options={{
                fillColor,
                fillOpacity: 0.4,
                strokeColor: fillColor,
                strokeOpacity: 0.8,
                strokeWeight: 2,
              }}
            />
          );
        })}

        {/* Dynamic Route */}
        {directions && targetExit && (
           <DirectionsRenderer 
             directions={directions} 
             options={{
               polylineOptions: {
                 strokeColor: '#3b82f6',
                 strokeWeight: 5
               },
               suppressMarkers: false
             }}
           />
        )}
      </GoogleMap>
    </div>
  );
}
