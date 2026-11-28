import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "../utils";
import { generateUniqueEventSlug } from "@/utils/eventSlug";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Image as ImageIcon, Calendar, CheckCircle2, AlertCircle } from "lucide-react";
import EventGalleryUpload from "@/components/events/EventGalleryUpload";
import LocationAutocomplete from "@/components/shared/LocationAutocomplete";
import CountrySelect from "@/components/shared/CountrySelect";
import ComingSoonCountryDialog from "@/components/shared/ComingSoonCountryDialog";
import { isLiveCountry } from "@/lib/countries";

// Unsent form contents are kept in this browser so a reload or a closed tab
// (common on phones after picking a photo) doesn't lose the event.
const DRAFT_KEY = "khareus:create-event-draft";
const readDraft = () => {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch { return null; }
};
const clearDraft = () => {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
};

const THEMES = ["Music", "Food & Drink", "Business", "Arts & Culture", "Sports", "Community", "Party", "Education", "Other"];

export default function CreateEvent() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState(null);
  
  const [draft] = useState(readDraft);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(null);
  const [formData, setFormData] = useState(() => draft?.formData || {
    title: "",
    country: "GH",
    organizer_name: "",
    description: "",
    image_url: "",
    gallery_images: [],
    location_address: "",
    is_paid: false,
    price: "",
    theme: "Other",
    event_date: "",
    is_recurring: false,
    recurrence_frequency: "weekly",
    recurrence_pattern: "",
    recurrence_end_date: ""
  });
  
  // Coordinates captured automatically from the selected location suggestion
  const [mapPosition, setMapPosition] = useState(() => draft?.mapPosition || null);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const isWaitlist = !isLiveCountry(formData.country);

  const [showRestored, setShowRestored] = useState(() => !!(draft?.formData?.title || draft?.formData?.location_address));

  // Keep a copy of the form while it's being filled in
  useEffect(() => {
    if (submitted) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ formData, mapPosition })); } catch { /* storage unavailable */ }
  }, [formData, mapPosition, submitted]);

  useEffect(() => {
    const checkAuth = async () => {
      const currentUser = await base44.auth.me().catch(() => null);
      if (!currentUser) {
        toast.error("Please log in to post an event");
        base44.auth.redirectToLogin(window.location.href);
        return;
      }
      
      // Check for required profile fields
      if (!currentUser.phone_number || !currentUser.profile_picture_url) {
        toast.info("Please complete your profile to publish events");
        navigate(`${createPageUrl("CompleteProfile")}?next=${encodeURIComponent(createPageUrl("CreateEvent"))}`);
        return;
      }

      setUser(currentUser);
    };
    checkAuth();
  }, [navigate]);

  const createEventMutation = useMutation({
    mutationFn: (data) => base44.entities.EventListing.create(data),
    onSuccess: (created, variables) => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      clearDraft();
      setIsLoading(false);
      if (!isLiveCountry(variables?.country)) {
        setComingSoonOpen(true);
        return;
      }
      // Stay on this page and confirm, instead of jumping away without a word
      setSubmitted(created || variables);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onError: (error) => {
      setIsLoading(false);
      const reason = error?.data?.message || error?.data?.detail || error?.message;
      setSubmitError(`Your event wasn't published${reason ? ` (${String(reason).slice(0, 160)})` : ""}. Your details are still here, so you can try again.`);
      toast.error("Failed to publish event");
    }
  });

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      toast.info("Uploading image...");
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData(prev => ({ ...prev, image_url: file_url }));
      toast.success("Image uploaded");
    } catch (error) {
      toast.error("Failed to upload image");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    if (!formData.title || !formData.location_address || !formData.event_date) {
      toast.error("Please fill in all required fields");
      return;
    }
    if (!user) {
      setSubmitError("We're still checking your account. Please wait a moment and press Publish again.");
      return;
    }
    
    setIsLoading(true);
    try {
    
    // Check for duplicates
    try {
        const duplicates = await base44.entities.EventListing.filter({ 
            title: formData.title, 
            event_date: formData.event_date 
        });

        if (duplicates && duplicates.length > 0) {
            // Check if it's not just the same event being edited (though this is create page, so likely new)
            toast.error("An event with this title and date already exists!");
            setSubmitError("An event with this title and date is already on Khareus, so this one wasn't published.");
            setIsLoading(false);
            return;
        }
    } catch (err) {
        console.error("Error checking duplicates", err);
    }

    const eventData = {
      ...formData,
      user_id: user.id,
      slug: await generateUniqueEventSlug(formData.title),
      price: formData.is_paid ? (parseFloat(formData.price) || 0) : 0,
      status: 'pending' // Explicitly set pending
    };

    if (mapPosition && Number.isFinite(mapPosition.lat) && Number.isFinite(mapPosition.lng)) {
      eventData.location_lat = mapPosition.lat;
      eventData.location_lng = mapPosition.lng;
    }

    createEventMutation.mutate(eventData);
    } catch (error) {
      setIsLoading(false);
      setSubmitError("Something went wrong before your event could be sent. Your details are still here, so you can try again.");
      console.error("Create event failed", error);
    }
  };

  const startAnother = () => {
    setSubmitted(null);
    setShowRestored(false);
    setMapPosition(null);
    setFormData({
      title: "", country: "GH", organizer_name: "", description: "", image_url: "", gallery_images: [],
      location_address: "", is_paid: false, price: "", theme: "Other", event_date: "", is_recurring: false,
      recurrence_frequency: "weekly", recurrence_pattern: "", recurrence_end_date: ""
    });
    window.scrollTo({ top: 0 });
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4">
        <Card className="max-w-xl mx-auto p-8 bg-white shadow-sm text-center space-y-4">
          <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto" />
          <h1 className="text-2xl font-bold text-slate-900">Your event was submitted</h1>
          <p className="text-slate-600">
            <strong>{submitted.title}</strong> is waiting for approval. It will appear on Public Events once our team approves it.
            Until then, you can see it on Public Events while you're signed in, marked "Pending".
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Button className="bg-gold hover:bg-gold-text" onClick={() => navigate(createPageUrl("PublicEvents"))}>
              Go to Public Events
            </Button>
            <Button variant="outline" onClick={startAnother}>Post another event</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-slate-900">Post an Event</h1>
          <p className="text-slate-600">Share your event with the community</p>
        </div>

        <Card className="p-6 bg-white shadow-sm">
          {showRestored && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <span>We kept the event you were working on, so you can carry on where you left off.</span>
              <button type="button" className="underline" onClick={() => { startAnother(); setShowRestored(false); }}>Start over</button>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Image Upload */}
            <div className="space-y-2">
              <Label>Event Cover Image</Label>
              <div className="flex items-center gap-4">
                {formData.image_url ? (
                  <div className="relative h-32 w-48 rounded-lg overflow-hidden border border-slate-200">
                    <img src={formData.image_url} alt="Preview" className="h-full w-full object-cover" />
                    <button 
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, image_url: "" }))}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1"
                    >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                  </div>
                ) : (
                  <div className="h-32 w-48 bg-slate-100 rounded-lg border-2 border-dashed border-slate-300 flex items-center justify-center">
                    <ImageIcon className="h-8 w-8 text-slate-400" />
                  </div>
                )}
                <div className="flex-1">
                    <Input 
                        type="file" 
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="cursor-pointer"
                    />
                    <p className="text-xs text-slate-500 mt-2">Recommended size: 1200x600px. Max 5MB.</p>
                    </div>
                    </div>
                    </div>

                    {/* Extra Photos */}
                    <EventGalleryUpload
                    value={formData.gallery_images}
                    onChange={(gallery_images) => setFormData(prev => ({ ...prev, gallery_images }))}
                    />

                    {/* Basic Info */}
            <div className="space-y-2">
              <Label>Event Title *</Label>
              <Input 
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Summer Jazz Festival"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Organizer Name</Label>
              <Input 
                value={formData.organizer_name}
                onChange={(e) => setFormData(prev => ({ ...prev, organizer_name: e.target.value }))}
                placeholder="e.g., Live Wire Productions"
              />
              <p className="text-xs text-slate-500">The person or organization hosting the event.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                    <Label>Category *</Label>
                    <Select 
                        value={formData.theme}
                        onValueChange={(val) => setFormData(prev => ({ ...prev, theme: val }))}
                    >
                        <SelectTrigger>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {THEMES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>Date & Time *</Label>
                    <div className="relative">
                        <Input 
                            type="datetime-local"
                            value={formData.event_date}
                            onChange={(e) => setFormData(prev => ({ ...prev, event_date: e.target.value }))}
                            required
                        />
                    </div>
                </div>
            </div>


            {/* Country */}
            <div className="space-y-2">
                <Label>Country *</Label>
                <CountrySelect
                    value={formData.country}
                    onChange={(country) => {
                        setFormData(prev => ({ ...prev, country, ...(country !== prev.country ? { location_address: "" } : {}) }));
                        if (country !== formData.country) setMapPosition(null);
                    }}
                    noun="event"
                    className="md:max-w-[340px]"
                />
            </div>

            {/* Location */}
            <div className="space-y-2">
                <Label>Location Address *</Label>
                <LocationAutocomplete
                    countryCode={formData.country}
                    value={formData.location_address}
                    onChange={(location_address) => setFormData(prev => ({ ...prev, location_address }))}
                    onSelect={(suggestion) => setMapPosition({ lat: parseFloat(suggestion.lat), lng: parseFloat(suggestion.lon) })}
                    placeholder={formData.country === "GH" ? "e.g., National Theatre, Accra, Ghana" : "Start typing the venue or address"}
                    required
                />
            </div>

            {/* Pricing */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
                <div className="flex items-center space-x-2">
                    <Switch 
                        id="paid-mode"
                        checked={formData.is_paid}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_paid: checked }))}
                    />
                    <Label htmlFor="paid-mode">This is a paid event</Label>
                </div>
                
                {formData.is_paid && (
                    <div className="w-full md:w-1/3">
                        <Label>Price</Label>
                        <div className="relative mt-1">
                            {!isWaitlist && <span className="absolute left-3 top-2 text-sm text-slate-400">GH₵</span>}
                            <Input 
                                type="number"
                                min="0"
                                step="0.01"
                                value={formData.price}
                                onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                                className={isWaitlist ? "" : "pl-12"}
                                placeholder="0.00"
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Recurring Event */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
                <div className="flex items-center space-x-2">
                    <Switch 
                        id="recurring-mode"
                        checked={formData.is_recurring}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_recurring: checked }))}
                    />
                    <Label htmlFor="recurring-mode">This is a recurring event</Label>
                </div>
                
                {formData.is_recurring && (
                    <div className="space-y-4 pl-4 border-l-2 border-gold/30">
                        <div className="space-y-2">
                            <Label>Frequency</Label>
                            <Select 
                                value={formData.recurrence_frequency}
                                onValueChange={(val) => setFormData(prev => ({ ...prev, recurrence_frequency: val }))}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="daily">Daily</SelectItem>
                                    <SelectItem value="weekly">Weekly</SelectItem>
                                    <SelectItem value="monthly">Monthly</SelectItem>
                                    <SelectItem value="custom">Custom</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {formData.recurrence_frequency === "custom" && (
                            <div className="space-y-2">
                                <Label>Custom Pattern</Label>
                                <Input 
                                    value={formData.recurrence_pattern}
                                    onChange={(e) => setFormData(prev => ({ ...prev, recurrence_pattern: e.target.value }))}
                                    placeholder="e.g., Every Monday and Wednesday, First Friday of each month"
                                />
                                <p className="text-xs text-slate-500">Describe when the event repeats</p>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label>End Date (Optional)</Label>
                            <Input 
                                type="datetime-local"
                                value={formData.recurrence_end_date}
                                onChange={(e) => setFormData(prev => ({ ...prev, recurrence_end_date: e.target.value }))}
                            />
                            <p className="text-xs text-slate-500">When does this recurring event series end?</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Description */}
            <div className="space-y-2">
                <Label>Description</Label>
                <Textarea 
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Tell people what your event is about..."
                    rows={5}
                />
            </div>

            <div className="pt-6 space-y-3">
                {submitError && (
                  <div role="alert" className="flex gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}
                <Button 
                    type="submit" 
                    className="w-full bg-gold hover:bg-gold-text"
                    disabled={createEventMutation.isPending || isLoading}
                >
                    {createEventMutation.isPending || isLoading ? (
                        <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Publishing...
                        </>
                    ) : "Publish Event"}
                </Button>
            </div>

          </form>
        </Card>
      </div>

      <ComingSoonCountryDialog
        open={comingSoonOpen}
        onOpenChange={setComingSoonOpen}
        countryCode={formData.country}
        kind="event"
        onDone={() => navigate(createPageUrl("PublicEvents"))}
      />
    </div>
  );
}