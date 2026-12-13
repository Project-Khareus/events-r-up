import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";

/** A grid of a vendor's photos and videos that opens into a full-screen viewer. */
export default function PhotoGrid({ images = [], videos = [], businessName }) {
  const media = [...images.map((url) => ({ type: "image", url })), ...videos.map((url) => ({ type: "video", url }))];
  const [open, setOpen] = useState(null);
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const touch = useRef(null);

  const close = () => setOpen(null);
  const next = () => setOpen((i) => (i + 1) % media.length);
  const prev = () => setOpen((i) => (i - 1 + media.length) % media.length);

  const onTouchStart = (event) => {
    if (event.touches.length !== 1) return;
    const t = event.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, axis: null };
  };
  const onTouchMove = (event) => {
    const start = touch.current;
    if (!start || event.touches.length !== 1) return;
    const t = event.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (!start.axis && Math.hypot(dx, dy) > 8) start.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (start.axis === "x" && media.length > 1) setDrag({ x: dx, y: 0, active: true });
    if (start.axis === "y" && dy > 0) setDrag({ x: 0, y: dy, active: true });
  };
  const onTouchEnd = () => {
    const start = touch.current;
    touch.current = null;
    if (start?.axis === "x" && Math.abs(drag.x) > 50) (drag.x < 0 ? next : prev)();
    if (start?.axis === "y" && drag.y > 100) close();
    setDrag({ x: 0, y: 0, active: false });
  };

  useEffect(() => {
    if (open === null) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") prev();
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
        <div
          role="dialog"
          data-lightbox
          aria-modal="true"
          aria-label={`${businessName} photos`}
          className="fixed inset-0 z-[100] flex flex-col bg-[#14100D] text-cream"
          style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {/* Top bar sits below the iPhone status bar, so the close button can always be tapped */}
          <div className="flex items-center justify-between px-3 py-2">
            <span className="pl-2 text-[14px] tabular-nums text-[rgba(248,241,235,0.8)]">
              {open + 1} / {media.length}
            </span>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 active:bg-white/30"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Swipe left/right to browse, swipe down or tap the dark area to close */}
          <div
            className="relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden md:px-24"
            onClick={(event) => {
              if (event.target === event.currentTarget) close();
            }}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <div
              className="flex max-h-full max-w-full items-center justify-center"
              style={{
                transform: `translate(${drag.x}px, ${drag.y}px)`,
                opacity: drag.y > 0 ? Math.max(0.4, 1 - drag.y / 400) : 1,
                transition: drag.active ? "none" : "transform 200ms ease, opacity 200ms ease",
              }}
            >
              {current.type === "video" ? (
                <video key={current.url} src={current.url} controls autoPlay playsInline className="max-h-[calc(100dvh-10rem)] max-w-full md:max-w-[min(100%,1000px)]" />
              ) : (
                <img key={current.url} src={current.url} alt="" draggable={false} className="max-h-[calc(100dvh-10rem)] max-w-full object-contain md:max-w-[min(100%,1000px)]" />
              )}
            </div>
            {media.length > 1 && (
              <>
                <button type="button" onClick={prev} aria-label="Previous" className="absolute left-6 hidden rounded-full bg-white/15 p-3 hover:bg-white/25 md:block">
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button type="button" onClick={next} aria-label="Next" className="absolute right-6 hidden rounded-full bg-white/15 p-3 hover:bg-white/25 md:block">
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>

          {/* Phones: clear previous/next buttons and dots below the photo, within thumb reach */}
          {media.length > 1 && (
            <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-2 md:hidden">
              <button type="button" onClick={prev} aria-label="Previous" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 active:bg-white/30">
                <ChevronLeft className="h-6 w-6" />
              </button>
              <div className="flex min-w-0 flex-wrap items-center justify-center gap-1.5" aria-hidden="true">
                {media.map((item, index) => (
                  <span
                    key={item.url}
                    className={`h-1.5 rounded-full transition-all ${index === open ? "w-4 bg-cream" : "w-1.5 bg-white/35"}`}
                  />
                ))}
              </div>
              <button type="button" onClick={next} aria-label="Next" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 active:bg-white/30">
                <ChevronRight className="h-6 w-6" />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
