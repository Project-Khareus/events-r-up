import React from 'react';
import EventTypePage from '../components/marketplace/EventTypePage';

const CATEGORIES = [
  { name: "Caskets", id: "caskets" },
  { name: "Catering & Drinks", id: "catering_drinks" },
  { name: "Décor", id: "decor_logistics" },
  { name: "Logistics", id: "logistics" },
  { name: "Wreaths", id: "wreaths" },
  { name: "Car Rentals", id: "car_rentals" },
  { name: "Others", id: "others" },
];

export default function Funerals() {
  return (
    <EventTypePage 
      eventType="funeral" 
      title="Funerals" 
      description="Respectful and dignified services for memorial events."
      categories={CATEGORIES}
    />
  );
}