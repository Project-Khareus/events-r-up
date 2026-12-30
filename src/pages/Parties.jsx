import React from 'react';
import EventTypePage from '../components/marketplace/EventTypePage';

const CATEGORIES = [
  { name: "Event Planner", id: "event_planner" },
  { name: "Event Venues", id: "event_grounds" },
  { name: "Beauty & Personal Care", id: "beauty_personal_care" },
  { name: "Décor", id: "decor_logistics" },
  { name: "Logistics", id: "logistics" },
  { name: "Photography & Videography", id: "photography_videography" },
  { name: "Design & Creatives", id: "design_creatives" },
  { name: "Catering", id: "catering" },
  { name: "Jewellery", id: "jewellery" },
  { name: "Music / Karaoke", id: "music_karaoke_mc" },
  { name: "Car Rentals", id: "car_rentals" },
  { name: "Babies & Baby Showers", id: "babies_baby_showers" },
];

export default function Parties() {
  return (
    <EventTypePage 
      eventType="parties" 
      title="Parties" 
      description="Plan unforgettable parties and celebrations."
      categories={CATEGORIES}
    />
  );
}