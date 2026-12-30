import React from 'react';
import EventTypePage from '../components/marketplace/EventTypePage';

const CATEGORIES = [
  { name: "Conference Facilities", id: "conference_facilities" },
  { name: "Catering", id: "catering" },
  { name: "Car Rentals", id: "car_rentals" },
  { name: "Rapporteur Services", id: "rapporteur_services" },
  { name: "Music / MC", id: "music_karaoke_mc" },
  { name: "Décor", id: "decor_logistics" },
  { name: "Logistics", id: "logistics" },
];

export default function Conferences() {
  return (
    <EventTypePage 
      eventType="conference" 
      title="Conferences" 
      description="Professional services for your corporate events and conferences."
      categories={CATEGORIES}
    />
  );
}