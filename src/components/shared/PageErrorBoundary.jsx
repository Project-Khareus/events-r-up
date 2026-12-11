import React from "react";

// If a page crashes while drawing, show a way out instead of a blank white screen.
// Keyed on the path in Layout, so moving to another page clears it.
export default class PageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Page crashed:", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-5">
        <div className="max-w-md w-full text-center p-8 bg-linen dark:bg-[#2A231D] border border-[rgba(59,50,43,0.14)] dark:border-[rgba(241,232,224,0.16)]">
          <h1 className="font-serif text-[26px] text-ink dark:text-[#F1E8E0]">This page didn't load</h1>
          <p className="mt-2 text-[14px] font-light text-[rgba(59,50,43,0.62)] dark:text-[rgba(241,232,224,0.66)]">
            Something went wrong on our side. Please try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 w-full min-h-[48px] bg-ink dark:bg-[#F1E8E0] text-cream dark:text-[#211B16] text-[13px] font-medium"
          >
            Try again
          </button>
          <a href="/" className="mt-4 inline-block text-[13px] text-gold-text dark:text-gold-dark">Go to the homepage</a>
        </div>
      </div>
    );
  }
}
