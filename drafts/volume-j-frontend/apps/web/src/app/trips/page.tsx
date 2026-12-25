'use client';
import { useEffect, useState } from 'react';

export default function TripsPage() {
  const [trips, setTrips] = useState<Array<{ id: string; reference: string; origin: string; destination: string }>>([]);
  useEffect(() => {
    fetch('/api/trips')
      .then((res) => res.json())
      .then(setTrips);
  }, []);
  return (
    <div>
      <h1>Trips</h1>
      <ul>{trips.map((trip) => (<li key={trip.id}>{trip.reference}: {trip.origin} -> {trip.destination}</li>))}</ul>
    </div>
  );
}
