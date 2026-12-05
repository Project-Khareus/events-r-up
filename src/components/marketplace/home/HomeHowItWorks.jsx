const STEPS = {
  local: [
    { title: "Browse reviewed vendors", body: "Every listing is read by someone on our team before it goes live, so you only see real businesses." },
    { title: "Compare work and prices", body: "See photos of past events, the towns each vendor covers, and a starting price in cedis." },
    { title: "Message them directly", body: "Tap WhatsApp or request a quote. You deal with the vendor directly, with no middleman fees." },
  ],
  abroad: [
    { title: "Shortlist from abroad", body: "Browse vendors we've reviewed in Accra, Kumasi and beyond, on your own time zone." },
    { title: "See real work, priced in cedis", body: "Photos of past events and starting prices, so you can budget before you call home." },
    { title: "Plan it on WhatsApp", body: "Message vendors from wherever you live, request quotes, and keep everything in one chat." },
  ],
};

export default function HomeHowItWorks({ audience = "local" }) {
  const steps = STEPS[audience] || STEPS.local;
  return (
    <section className="bg-linen px-5 py-14 dark:bg-[#2A231D] md:px-10 md:py-20">
      <p className="text-[11.5px] font-medium uppercase tracking-[0.22em] text-gold-text dark:text-gold-dark">How Khareus works</p>
      <h2 className="mt-2 max-w-[640px] font-serif text-[34px] font-medium leading-[1.05] text-ink dark:text-[#F1E8E0] md:text-[48px]">
        From first idea to <em className="italic text-gold-text dark:text-gold-dark">booked</em>, in three steps.
      </h2>
      <ol className="mt-10 grid gap-8 md:mt-14 md:grid-cols-3 md:gap-10">
        {steps.map((step, index) => (
          <li key={step.title} className="border-t border-ink pt-5 dark:border-[rgba(241,232,224,0.5)]">
            <span className="font-serif text-[56px] italic leading-none text-gold dark:text-gold-dark">{index + 1}</span>
            <h3 className="mt-3 font-serif text-[24px] font-medium leading-tight text-ink dark:text-[#F1E8E0]">{step.title}</h3>
            <p className="mt-2 text-[14.5px] font-light leading-relaxed text-[rgba(59,50,43,0.72)] dark:text-[rgba(241,232,224,0.7)]">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
