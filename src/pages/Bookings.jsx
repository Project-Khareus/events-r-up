import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PullToRefresh from "../components/shared/PullToRefresh";
import { Calendar, Filter, List, CalendarDays } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "../utils";
import BookingCard from "../components/bookings/BookingCard";
import CalendarView from "../components/bookings/CalendarView";
import { Skeleton } from "@/components/ui/skeleton";

export default function Bookings() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("list");
  // Vendors also book other vendors, so they can switch between requests made to their
  // business and bookings they made themselves. ?view=mine opens their own bookings.
  const { search } = useLocation();
  const [side, setSide] = useState(() => (new URLSearchParams(search).get("view") === "mine" ? "mine" : "business"));

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['bookings'],
    queryFn: async () => {
      const page = await base44.entities.Booking.list({ sort: '-created_date', limit: 100 });
      return page.items;
    },
    refetchInterval: 10000,
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendors'],
    queryFn: async () => {
      const page = await base44.entities.Vendor.list({ limit: 100 });
      return page.items;
    },
  });

  const myVendor = currentUser?.id ? vendors.find(v => v.user_id === currentUser.id || v.created_by_id === currentUser.id) : undefined;
  const hasListing = !!myVendor;
  // true while showing requests made to the user's business
  const isVendor = hasListing && side === "business";

  // Filter bookings based on user role
  const roleFilteredBookings = isVendor 
    ? bookings.filter(b => b.vendor_id === myVendor?.id)
    : bookings.filter(b => b.user_id === currentUser?.id);

  const filteredBookings = roleFilteredBookings.filter(booking => {
    if (statusFilter === "all") return true;
    return booking.status === statusFilter;
  });

  const stats = {
    pending: roleFilteredBookings.filter(b => b.status === "pending").length,
    confirmed: roleFilteredBookings.filter(b => b.status === "confirmed").length,
    declined: roleFilteredBookings.filter(b => b.status === "declined").length,
    completed: roleFilteredBookings.filter(b => b.status === "completed").length,
  };

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['bookings'] });
  };

  return (
    <PullToRefresh onRefresh={handleRefresh}><div className="min-h-screen bg-cream dark:bg-ink">
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-[13px] text-gold-text dark:text-gold-dark mb-3">{isVendor ? "Requests" : "Bookings"}</p>
            <h1 className="font-serif text-4xl md:text-5xl text-ink dark:text-[#F1E8E0]">
              {isVendor ? "Booking Requests" : "My Bookings"}
            </h1>
            <p className="mt-2 text-[rgba(59,50,43,0.7)] dark:text-[rgba(241,232,224,0.65)]">
              {isVendor ? "Manage incoming booking requests" : "View and track your booking requests"}
            </p>
          </div>
          
          {isVendor && (
            <div className="flex items-center gap-2 bg-white rounded-xl border border-slate-200 p-1">
              <Button
                variant={viewMode === "list" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("list")}
                className={viewMode === "list" ? "bg-gold" : ""}
              >
                <List className="h-4 w-4 mr-2" />
                List
              </Button>
              <Button
                variant={viewMode === "calendar" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("calendar")}
                className={viewMode === "calendar" ? "bg-gold" : ""}
              >
                <CalendarDays className="h-4 w-4 mr-2" />
                Calendar
              </Button>
            </div>
          )}
        </div>

        {hasListing && (
          <div role="tablist" aria-label="Which bookings" className="mb-8 inline-flex border border-[rgba(59,50,43,0.18)] dark:border-[rgba(241,232,224,0.16)]">
            {[
              { id: "business", label: "Requests to my business" },
              { id: "mine", label: "Bookings I made" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={side === tab.id}
                onClick={() => { setSide(tab.id); setStatusFilter("all"); }}
                className={`min-h-[44px] px-4 text-[13px] transition-colors ${side === tab.id ? "bg-ink text-cream dark:bg-[#F1E8E0] dark:text-[#211B16]" : "text-ink dark:text-[#F1E8E0] hover:bg-[rgba(169,126,46,0.08)]"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {viewMode === "calendar" && isVendor ? (
          <CalendarView bookings={filteredBookings} isVendor={isVendor} />
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[rgba(59,50,43,0.14)] border border-[rgba(59,50,43,0.14)] dark:bg-[rgba(241,232,224,0.12)] dark:border-[rgba(241,232,224,0.12)] mb-8">
              {[
                { label: "Pending", value: stats.pending, dot: "bg-amber-500" },
                { label: "Confirmed", value: stats.confirmed, dot: "bg-emerald-600" },
                { label: "Declined", value: stats.declined, dot: "bg-red-600" },
                { label: "Completed", value: stats.completed, dot: "bg-ink/40" },
              ].map(({ label, value, dot }) => (
                <div key={label} className="bg-linen dark:bg-[#221D19] p-4">
                  <p className="flex items-center gap-2 text-[13px] text-[rgba(59,50,43,0.7)] dark:text-[rgba(241,232,224,0.65)] mb-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${dot}`} aria-hidden="true" />{label}
                  </p>
                  <p className="font-medium text-3xl text-ink dark:text-[#F1E8E0] tabular-nums lining-nums">{value}</p>
                </div>
              ))}
            </div>

            {/* Filter */}
            <div className="flex items-center gap-3 mb-6">
              <Filter className="h-5 w-5 text-slate-500" />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-48 rounded-xl">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Bookings</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="quoted">Quotes received</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="declined">Declined</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Bookings List */}
            {isLoading ? (
              <div className="grid md:grid-cols-2 gap-6">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-64 rounded-2xl" />
                ))}
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="text-center py-16 px-6 bg-linen dark:bg-[#221D19] border border-[rgba(59,50,43,0.16)] dark:border-[rgba(241,232,224,0.14)]">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full border border-gold/40 mb-4">
                  <Calendar className="h-6 w-6 text-gold" />
                </div>
                <h3 className="font-medium text-2xl text-ink dark:text-[#F1E8E0] mb-2">
                  {statusFilter !== "all" ? `No ${statusFilter} bookings` : isVendor ? "No requests yet" : "No bookings yet"}
                </h3>
                <p className="text-[rgba(59,50,43,0.7)] dark:text-[rgba(241,232,224,0.65)] max-w-md mx-auto">
                  {statusFilter !== "all"
                    ? "Try another filter to see the rest of your bookings."
                    : isVendor
                      ? "When clients request your services, their bookings will appear here."
                      : "Find a vendor you love and send a booking request. You can track every request here."}
                </p>
                {statusFilter === "all" && !isVendor && (
                  <Link to={createPageUrl("VendorMarketplace")} className="mt-6 inline-flex items-center h-11 px-6 bg-gold hover:bg-gold-text text-cream text-xs transition-colors">
                    Find a vendor
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {filteredBookings.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    isVendor={isVendor}
                    currentUserId={currentUser?.id}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div></PullToRefresh>
  );
}