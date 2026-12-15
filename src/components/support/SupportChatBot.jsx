import React, { useState, useRef, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { MessageCircle, X, Send, Loader2, Bot, User, AlertCircle, MapPin } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Link } from "react-router-dom";
import SupportWhatsAppLink from "./SupportWhatsAppLink";
import { formatPrice, getCurrencyByCode } from "@/components/utils/currency";

// A small, clickable result card for a vendor Kharis found for a "find me a photographer"
// style question — these come straight from supportChat's own real-listing lookup, never
// from the AI, so what's shown here is always a real, approved listing.
function ChatVendorResult({ vendor, onNavigate }) {
  const price = Number.isFinite(vendor.starting_price)
    ? formatPrice(vendor.starting_price, getCurrencyByCode(vendor.price_currency))
    : null;
  return (
    <Link
      to={vendor.url}
      onClick={onNavigate}
      className="flex items-center gap-2.5 bg-cream dark:bg-[#1B1714] border border-[rgba(59,50,43,0.16)] dark:border-[rgba(241,232,224,0.18)] px-2.5 py-2 hover:border-gold/60 transition-colors"
    >
      <div className="w-10 h-10 rounded-full overflow-hidden bg-linen dark:bg-[#221D19] border border-gold/30 flex-shrink-0">
        {vendor.image_url ? (
          <img src={vendor.image_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm font-serif text-ink/40 dark:text-[#F1E8E0]/40">
            {vendor.business_name?.[0]?.toUpperCase()}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink dark:text-[#F1E8E0] truncate">{vendor.business_name}</p>
        <div className="flex items-center justify-between gap-2">
          {vendor.location && (
            <p className="text-[12px] text-ink/60 dark:text-[#F1E8E0]/60 truncate min-w-0 flex items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{vendor.location}</span>
            </p>
          )}
          {price && (
            <span className="text-[12px] text-gold-text dark:text-gold-dark font-medium shrink-0 whitespace-nowrap">
              from {price}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function SupportChatBot() {
  const [open, setOpen] = useState(false);
  const [showPromo, setShowPromo] = useState(false);
  // Hide the chat button while the cookie banner is on screen so they don't overlap
  const [consentDecided, setConsentDecided] = useState(() => {
    try { return !!localStorage.getItem('cookie_consent'); } catch { return true; }
  });
  useEffect(() => {
    const onChange = () => setConsentDecided(true);
    window.addEventListener('cookie-consent-change', onChange);
    return () => window.removeEventListener('cookie-consent-change', onChange);
  }, []);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "👋 Hi! I'm Kharis, your Khareus support assistant. How can I help you today?" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [escalated, setEscalated] = useState(false);
  const [whatsappUrl, setWhatsappUrl] = useState(null);
  const [showEscalate, setShowEscalate] = useState(false);
  const bottomRef = useRef(null);
  const sessionId = useRef(`session_${Date.now()}_${Math.random().toString(36).slice(2)}`);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // The "How can we help?" bubble only appears on larger screens, after the
  // cookie choice is made, and once per visit, so it never stacks with the
  // cookie banner or covers content on phones.
  useEffect(() => {
    let timer;
    const maybeShow = () => {
      try {
        if (window.innerWidth < 768) return;
        if (!localStorage.getItem('cookie_consent')) return;
        if (sessionStorage.getItem('chat_promo_seen')) return;
      } catch { return; }
      clearTimeout(timer);
      timer = setTimeout(() => {
        setShowPromo(true);
        try { sessionStorage.setItem('chat_promo_seen', '1'); } catch { /* ignore */ }
      }, 3000);
    };
    maybeShow();
    window.addEventListener('cookie-consent-change', maybeShow);
    return () => { clearTimeout(timer); window.removeEventListener('cookie-consent-change', maybeShow); };
  }, []);

  // The bubble never lingers: it goes away by itself after a few seconds, as soon
  // as the visitor scrolls, or if the window becomes phone-sized.
  useEffect(() => {
    if (!showPromo) return;
    const hide = () => setShowPromo(false);
    const onResize = () => { if (window.innerWidth < 768) hide(); };
    const timer = setTimeout(hide, 6000);
    window.addEventListener('scroll', hide, { passive: true, once: true });
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', hide);
      window.removeEventListener('resize', onResize);
    };
  }, [showPromo]);

  // On phones the round chat button steps aside while the footer is on screen,
  // so it never sits on top of the footer links.
  const [footerInView, setFooterInView] = useState(false);
  useEffect(() => {
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const footer = document.querySelector('footer');
        setFooterInView(!!footer && footer.getBoundingClientRect().top < window.innerHeight);
      });
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);

  // `position: fixed` tracks the LAYOUT viewport, not the VISUAL one, so when the phone's
  // on-screen keyboard opens (typing in the chat input), window.innerHeight on iOS doesn't
  // shrink to match — the panel and round button stay anchored to where the bottom of the
  // screen *would* be without a keyboard, which is now behind it, and the panel's own fixed
  // height then overshoots upward past the real visible area. window.visualViewport reports
  // the actual visible area, so we measure the gap and shift both elements up to sit just
  // above the keyboard instead of recalculating the usual CSS (desktop never sees a gap).
  const [keyboardInset, setKeyboardInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const inset = window.innerHeight - vv.height - vv.offsetTop;
      setKeyboardInset(inset > 24 ? Math.round(inset) : 0);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  const sendMessage = async (e) => {
    e?.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    const newMessages = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);
    setLoading(true);

    try {
      const history = newMessages.slice(1); // exclude initial greeting
      const { data } = await base44.functions.invoke("supportChat", {
        message: userMessage,
        history: history.slice(-10),
        sessionId: sessionId.current
      });

      const reply = data.reply || "Sorry, I couldn't process that. Please try again.";
      setMessages(prev => [...prev, { role: "assistant", content: reply, vendors: data.vendors || [] }]);

      // Show the WhatsApp handoff whenever the assistant cannot resolve the request.
      const normalizedReply = reply.toLowerCase();
      const aiSuggestsEscalation = [
        'notify an admin',
        'unable to fully resolve',
        'unable to resolve',
        'cannot resolve',
        "can't resolve",
        'escalate'
      ].some((phrase) => normalizedReply.includes(phrase));
      const userMessageCount = newMessages.filter(m => m.role === "user").length;
      if (aiSuggestsEscalation || userMessageCount >= 5) {
        setShowEscalate(true);
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: "Something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  const handleEscalate = async () => {
    setLoading(true);
    try {
      const { data } = await base44.functions.invoke("supportChat", { notifyAdmin: true, sessionId: sessionId.current, history: messages.slice(1).slice(-10) });
      setWhatsappUrl(data?.whatsappUrl || null);
      setEscalated(true);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: data?.whatsappUrl
          ? "✅ An admin has been notified. You can continue this conversation on WhatsApp."
          : "✅ An admin has been notified and will join this chat shortly. You can also reach out via the **Messages** section."
      }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: "Failed to notify admin. Please try the Messages section directly." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Promo Tooltip */}
      {showPromo && !open && (
        <div className="fixed bottom-40 md:bottom-24 right-4 z-50 flex flex-col items-end">
          <div className="relative bg-linen dark:bg-[#221D19] rounded-none border border-[rgba(59,50,43,0.16)] dark:border-[rgba(241,232,224,0.18)] px-4 py-3 max-w-[220px] mb-2">
            <button
              onClick={() => setShowPromo(false)}
              className="absolute top-2 right-2 text-ink/50 hover:text-ink dark:text-[#C5B9AC] dark:hover:text-[#F1E8E0]"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-sm text-ink dark:text-[#F1E8E0] pr-4">
              <span className="font-medium text-base">How can we help?</span> Chat with us now
            </p>
            {/* Tail */}
            <div className="absolute -bottom-2 right-6 w-4 h-4 bg-linen dark:bg-[#221D19] border-r border-b border-[rgba(59,50,43,0.16)] dark:border-[rgba(241,232,224,0.18)] rotate-45" />
          </div>
        </div>
      )}

      {/* Floating Button. Normally positioned by the bottom-24/md:bottom-6 classes; while
          the keyboard is open (keyboardInset > 0) an inline bottom overrides them so it
          sits just above the keyboard instead of behind it. */}
      {(consentDecided || open) && <button
        onClick={() => { setOpen(o => !o); setShowPromo(false); }}
        className={`fixed bottom-24 md:bottom-6 right-4 z-50 w-14 h-14 rounded-full bg-ink hover:bg-ink-deep text-cream border border-[rgba(169,126,46,0.5)] flex items-center justify-center transition-[colors,opacity] ${footerInView && !open ? 'max-md:pointer-events-none max-md:opacity-0' : ''}`}
        style={keyboardInset ? { bottom: keyboardInset + 16 } : undefined}
        aria-label="Open Support Chat"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>}

      {/* Chat Window. Same override while the keyboard is open: pinned the same 64px above
          the round button, and shrunk to whatever height still fits above the keyboard and
          below a small top margin, instead of a fixed 480px that can run off both ends. */}
      {open && (
        <div
          className="fixed bottom-40 md:bottom-24 right-4 z-50 w-[350px] max-w-[calc(100vw-2rem)] bg-cream dark:bg-[#1B1714] rounded-none border border-[rgba(59,50,43,0.18)] dark:border-[rgba(241,232,224,0.18)] flex flex-col overflow-hidden"
          style={keyboardInset
            ? { bottom: keyboardInset + 80, height: Math.max(220, Math.min(480, window.innerHeight - keyboardInset - 152)) }
            // No gap measured: either no keyboard, or the iPhone app, where Capacitor's Keyboard
            // plugin (resize: "native") shrinks the whole web view so innerHeight and
            // visualViewport shrink together and keyboardInset stays 0. Either way the 480px
            // panel must never be taller than the space between the status bar and the
            // 160px (bottom-40) it sits above the bottom of the current viewport.
            : { height: '480px', maxHeight: 'calc(100dvh - 11rem - env(safe-area-inset-top, 0px))' }}
        >
          {/* Header */}
          <div className="bg-ink text-cream px-4 py-3 flex items-center gap-3 border-b border-gold/40">
            <div className="w-9 h-9 rounded-full bg-cream/10 border border-gold/40 flex items-center justify-center">
              <Bot className="h-5 w-5 text-gold-dark" />
            </div>
            <div>
              <p className="font-medium text-base leading-none mb-1">Kharis</p>
              <p className="text-[12px] text-cream/60">AI Assistant • Always here to help</p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-cream dark:bg-[#1B1714]">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "assistant" && (
                  <div className="w-7 h-7 rounded-full bg-linen dark:bg-[#221D19] border border-gold/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Bot className="h-4 w-4 text-gold-text dark:text-gold-dark" />
                  </div>
                )}
                <div className={`max-w-[80%] rounded-none px-3 py-2 text-sm ${
                  msg.role === "user"
                    ? "bg-ink text-cream"
                    : "bg-linen dark:bg-[#221D19] text-ink dark:text-[#F1E8E0] border border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)]"
                }`}>
                  {msg.role === "assistant" ? (
                    <>
                      <ReactMarkdown className="prose prose-sm max-w-none [&>p]:m-0 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                        {msg.content}
                      </ReactMarkdown>
                      {msg.vendors?.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {msg.vendors.map((vendor) => (
                            <ChatVendorResult key={vendor.id} vendor={vendor} onNavigate={() => setOpen(false)} />
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p>{msg.content}</p>
                  )}
                </div>
                {msg.role === "user" && (
                  <div className="w-7 h-7 rounded-full bg-ink flex items-center justify-center flex-shrink-0 mt-0.5">
                    <User className="h-4 w-4 text-cream" />
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex gap-2 justify-start">
                <div className="w-7 h-7 rounded-full bg-linen dark:bg-[#221D19] border border-gold/40 flex items-center justify-center flex-shrink-0">
                  <Bot className="h-4 w-4 text-gold-text dark:text-gold-dark" />
                </div>
                <div className="bg-linen dark:bg-[#221D19] border border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)] rounded-none px-3 py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-gold-text dark:text-gold-dark" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Escalation Banner */}
          {showEscalate && !escalated && (
            <div className="px-3 py-2 bg-linen dark:bg-[#221D19] border-t border-gold/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-ink/70 dark:text-[#F1E8E0]/70">
                <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
                <span>Not satisfied? Notify an admin.</span>
              </div>
              <button
                onClick={handleEscalate}
                disabled={loading || escalated}
                className="text-[13px] text-gold-text dark:text-gold-dark hover:text-ink dark:hover:text-[#F1E8E0] whitespace-nowrap"
              >
                Notify Admin
              </button>
            </div>
          )}

          <SupportWhatsAppLink href={escalated ? whatsappUrl : null} />

          {/* Input */}
          <form onSubmit={sendMessage} className="p-3 border-t border-[rgba(59,50,43,0.18)] dark:border-[rgba(241,232,224,0.18)] bg-cream dark:bg-[#1B1714] flex gap-2">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask Kharis anything about Khareus..."
              className="flex-1 text-base md:text-sm border border-[rgba(59,50,43,0.18)] dark:border-[rgba(241,232,224,0.18)] rounded-none px-3 py-2 focus:outline-none focus:border-gold bg-linen dark:bg-[#221D19] text-ink dark:text-[#F1E8E0] placeholder:text-ink/40"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="w-10 h-10 rounded-none bg-ink hover:bg-ink-deep text-cream flex items-center justify-center disabled:opacity-40 transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}