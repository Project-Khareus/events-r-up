import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";

/** A grid of a vendor's photos and videos that opens into a full-screen viewer. */
export default function PhotoGrid({ images = [], videos = [], businessName }) {
  const media = [...images.map((url) => ({ type: "image", url })), ...videos.map((url) => ({ type: "video", url }))];
  const [open, setOpen] = useState(null);

  useEffect(() => {
    if (open === null) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight") setOpen((i) => (i + 1) % media.length);
      if (event.key === "ArrowLeft") setOpen((i) => (i - 1 + media.length) % media.length);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, media.length]);

  if (!media.length) return null;
  const current = open !== null ? media[open] : null;
  // Six tiles fill the grid exactly (one large, five small); the last one opens the rest.
  const LIMIT = 6;
  const tiles = media.slice(0, LIMIT);
  const hidden = media.length - LIMIT;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3">
        {tiles.map((item, index) => (
          <button
            key={item.url}
            type="button"
            onClick={() => setOpen(index)}
            className={`group relative overflow-hidden bg-[#EFE4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A97E2E] dark:bg-[#2A231D] ${
              index === 0 && media.length > 2 ? "col-span-2 row-span-2 aspect-square sm:aspect-auto" : "aspect-square"
            } ${index === LIMIT - 1 ? "hidden sm:block" : ""}`}
            aria-label={`Open ${item.type} ${index + 1} of ${media.length}`}
          >
            {item.type === "video" ? (
              <>
                <video src={item.url} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                  <Play className="h-8 w-8 fill-white text-white" />
                </span>
              </>
            ) : (
              <img
                src={item.url}
                alt={`${businessName} — photo ${index + 1}`}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              />
            )}
            {/* Phones show five tiles, larger screens six; the last visible one counts the rest */}
            {hidden + 1 > 0 && index === LIMIT - 2 && media.length > LIMIT - 1 && (
              <span className="absolute inset-0 flex items-center justify-center bg-[rgba(42,35,29,0.72)] font-serif text-[30px] italic text-cream sm:hidden">
                +{media.length - (LIMIT - 2)} more
              </span>
            )}
            {hidden > 0 && index === LIMIT - 1 && (
              <span className="absolute inset-0 flex items-center justify-center bg-[rgba(42,35,29,0.72)] font-serif text-[30px] italic text-cream">
                +{hidden + 1} more
              </span>
            )}
          </button>
        ))}
      </div>

      {current && (
        <div role="dialog" data-lightbox aria-modal="true" aria-label={`${businessName} photos`} className="fixed inset-0 z-[100] flex flex-col bg-[rgba(20,16,13,0.96)] text-cream">
          <div className="flex items-center justify-between px-5 py-4">
            <span className="text-[13px] tabular-nums text-[rgba(248,241,235,0.7)]">
              {open + 1} / {media.length}
            </span>
            <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="rounded-full p-2 hover:bg-white/10">
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-8 md:px-24">
            {current.type === "video" ? (
              <video src={current.url} controls autoPlay className="max-h-[calc(100dvh-9rem)] max-w-full md:max-w-[min(100%,1000px)]" />
            ) : (
              <img src={current.url} alt="" className="max-h-[calc(100dvh-9rem)] max-w-full object-contain md:max-w-[min(100%,1000px)]" />
            )}
            {media.length > 1 && (
              <>
                <button type="button" onClick={() => setOpen((open - 1 + media.length) % media.length)} aria-label="Previous" className="absolute left-2 rounded-full bg-white/10 p-3 hover:bg-white/20 md:left-6">
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button type="button" onClick={() => setOpen((open + 1) % media.length)} aria-label="Next" className="absolute right-2 rounded-full bg-white/10 p-3 hover:bg-white/20 md:right-6">
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
