'use client';
import { useEffect, useState } from 'react';

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Array<{ id: string }>>([]);
  useEffect(() => {
    fetch('/api/bookings/me')
      .then((res) => res.json())
      .then(setBookings);
  }, []);
  return (
    <div>
      <h1>My Bookings</h1>
      <ul>{bookings.map((booking) => (<li key={booking.id}>Booking #{booking.id}</li>))}</ul>
    </div>
  );
}
