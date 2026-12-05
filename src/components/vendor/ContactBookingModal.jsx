import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowUpRight, Mail, Phone, Globe, MessageCircle, Calendar, Instagram, Facebook, Twitter, Linkedin } from "lucide-react";
import StartConversationButton from "../messaging/StartConversationButton";
import BookingForm from "../bookings/BookingForm";
import { parsePhoneNumbers } from "@/components/utils/whatsapp";

export default function ContactBookingModal({ vendor, trigger }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="fixed bottom-6 right-6 h-14 px-6 bg-gold hover:bg-gold-text rounded-full shadow-xl shadow-gold/20 z-40 flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            <span className="hidden sm:inline">Contact / Book</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        data-kh-panel
        className="max-h-[90vh] max-w-lg gap-0 overflow-y-auto rounded-none border-[rgba(59,50,43,0.18)] bg-cream p-0 text-ink sm:rounded-none dark:border-[rgba(241,232,224,0.16)] dark:text-[#F1E8E0]"
      >
        <div className="kente-band kente-band-thin" />
        <DialogHeader className="space-y-0 px-6 pb-2 pt-7 text-left">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-gold-text dark:text-gold-dark">Contact or book</p>
          <DialogTitle className="mt-2 pr-6 font-serif text-[30px] font-medium leading-[1.05] tracking-normal">
            Get in touch with <em className="italic text-gold-text dark:text-gold-dark">{vendor.business_name}</em>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="contact" className="px-6 pb-7">
          <TabsList className="mt-4 grid h-auto w-full grid-cols-2 rounded-none border-b border-[rgba(59,50,43,0.18)] bg-transparent p-0 dark:border-[rgba(241,232,224,0.16)]">
            {[
              { value: "contact", label: "Contact", Icon: Mail },
              { value: "booking", label: "Book", Icon: Calendar },
            ].map(({ value, label, Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="-mb-px flex items-center gap-2 rounded-none border-b-2 border-transparent bg-transparent px-2 py-3 text-[14px] font-normal text-[rgba(59,50,43,0.6)] shadow-none data-[state=active]:border-gold data-[state=active]:bg-transparent data-[state=active]:font-medium data-[state=active]:text-ink data-[state=active]:shadow-none dark:text-[rgba(241,232,224,0.6)] dark:data-[state=active]:border-gold-dark dark:data-[state=active]:text-[#F1E8E0]"
              >
                <Icon className="h-4 w-4" strokeWidth={1.6} />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="contact" className="mt-5 space-y-6">
            <div className="divide-y divide-[rgba(59,50,43,0.14)] border border-[rgba(59,50,43,0.18)] bg-linen dark:divide-[rgba(241,232,224,0.12)] dark:border-[rgba(241,232,224,0.16)] dark:bg-[#211B16]">
              {vendor.contact_email && (
                <ContactRow href={`mailto:${vendor.contact_email}`} Icon={Mail} label="Email" value={vendor.contact_email} />
              )}
              {parsePhoneNumbers(vendor.contact_phone).map((n, i, all) => (
                <ContactRow key={n.intl} href={`tel:${n.tel}`} Icon={Phone} label={all.length > 1 ? `Phone ${i + 1}` : "Phone"} value={n.display} numeric />
              ))}
              {vendor.website && (
                <ContactRow
                  href={vendor.website.startsWith("http") ? vendor.website : `https://${vendor.website}`}
                  external
                  Icon={Globe}
                  label="Website"
                  value={vendor.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                />
              )}
            </div>

            {socials(vendor).length > 0 && (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[rgba(59,50,43,0.6)] dark:text-[rgba(241,232,224,0.6)]">Follow their work</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {socials(vendor).map(({ name, href, icon }) => (
                    <a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={name}
                      className="flex h-11 w-11 items-center justify-center border border-[rgba(59,50,43,0.22)] text-ink transition-colors hover:border-gold hover:text-gold-text dark:border-[rgba(241,232,224,0.2)] dark:text-[#F1E8E0] dark:hover:border-gold-dark dark:hover:text-gold-dark"
                    >
                      {icon}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <StartConversationButton vendorId={vendor.id} vendorName={vendor.business_name} />
          </TabsContent>

          <TabsContent value="booking" className="mt-5">
            <BookingForm vendorId={vendor.id} vendorName={vendor.business_name} vendorUserId={vendor.user_id} compact />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
function ContactRow({ href, Icon, label, value, external, numeric }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-[#EFE4D8] dark:hover:bg-[#2A231D]"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2A231D] text-gold-dark dark:bg-[#3A3029]">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] uppercase tracking-[0.16em] text-[rgba(59,50,43,0.6)] dark:text-[rgba(241,232,224,0.6)]">{label}</span>
        <span className={`mt-0.5 block truncate text-[15px] text-ink dark:text-[#F1E8E0] ${numeric ? "tabular-nums" : ""}`}>{value}</span>
      </span>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-[rgba(59,50,43,0.4)] transition-colors group-hover:text-gold-text dark:text-[rgba(241,232,224,0.4)] dark:group-hover:text-gold-dark" />
    </a>
  );
}

const TIKTOK_ICON = (
  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 00-1-.05A6.33 6.33 0 005 20.1a6.34 6.34 0 0010.86-4.43v-7a8.16 8.16 0 004.77 1.52v-3.4a4.85 4.85 0 01-1-.1z"/>
  </svg>
);

function socials(vendor) {
  const handle = (v) => String(v).replace("@", "");
  const icon = (Icon) => <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} />;
  return [
    vendor.instagram && { name: "Instagram", href: `https://instagram.com/${handle(vendor.instagram)}`, icon: icon(Instagram) },
    vendor.tiktok && { name: "TikTok", href: `https://tiktok.com/@${handle(vendor.tiktok)}`, icon: TIKTOK_ICON },
    vendor.facebook && { name: "Facebook", href: vendor.facebook.startsWith("http") ? vendor.facebook : `https://facebook.com/${vendor.facebook}`, icon: icon(Facebook) },
    vendor.twitter && { name: "X (Twitter)", href: `https://twitter.com/${handle(vendor.twitter)}`, icon: icon(Twitter) },
    vendor.linkedin && { name: "LinkedIn", href: vendor.linkedin.startsWith("http") ? vendor.linkedin : `https://linkedin.com/in/${vendor.linkedin}`, icon: icon(Linkedin) },
  ].filter(Boolean);
}
