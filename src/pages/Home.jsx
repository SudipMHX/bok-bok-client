import { useRef } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../lib/gsap";

export default function Home() {
  const containerRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-hero-item]", {
          y: 22,
          opacity: 0,
          duration: 0.5,
          stagger: 0.09,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from("[data-hero-accent]", {
          scale: 0.8,
          opacity: 0,
          duration: 0.45,
          stagger: 0.1,
          delay: 0.2,
          ease: "back.out(1.4)",
          clearProps: "transform,opacity",
        });

        gsap.from("[data-demo-frame]", {
          y: 28,
          opacity: 0,
          duration: 0.55,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-demo-frame]",
            start: "top 85%",
            once: true,
          },
        });

        gsap.from("[data-feature-card]", {
          y: 24,
          opacity: 0,
          duration: 0.5,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-features-grid]",
            start: "top 85%",
            once: true,
          },
        });

        gsap.from("[data-cta-box]", {
          y: 24,
          opacity: 0,
          duration: 0.5,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-cta-box]",
            start: "top 88%",
            once: true,
          },
        });
      });
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className="min-h-screen flex flex-col items-center pb-16">
      <Helmet>
        <title>BokBok — Real-Time Chat Rooms</title>
        <meta
          name="description"
          content="BokBok lets you create and join real-time, expiring chat rooms instantly. No sign-up required — just pick a name and start chatting."
        />
        <link rel="canonical" href="https://bok-bok.vercel.app/" />
        <meta property="og:title" content="BokBok — Real-Time Chat Rooms" />
        <meta
          property="og:description"
          content="BokBok lets you create and join real-time, expiring chat rooms instantly. No sign-up required."
        />
        <meta property="og:url" content="https://bok-bok.vercel.app/" />
        <meta property="og:type" content="website" />
        <meta name="twitter:title" content="BokBok — Real-Time Chat Rooms" />
        <meta
          name="twitter:description"
          content="Create or join real-time, expiring chat rooms. No sign-up needed."
        />
      </Helmet>

      {/* Hero Section */}
      <section className="w-full max-w-5xl mx-auto px-2 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24 text-center relative">
        {/* Restrained Neubrutalist geometric accents */}
        <div
          data-hero-accent
          aria-hidden="true"
          className="hidden md:flex items-center justify-center w-12 h-12 bg-[#FF5252] border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)] absolute top-10 left-4 -rotate-6"
        >
          <span className="w-3 h-3 bg-[#FFEB3B] border-2 border-black" />
        </div>
        <div
          data-hero-accent
          aria-hidden="true"
          className="hidden md:flex items-center justify-center w-11 h-11 bg-[#2196F3] border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)] absolute top-16 right-6 rotate-6"
        >
          <span className="w-3 h-3 bg-white border-2 border-black" />
        </div>

        <div data-hero-item className="mb-6 flex justify-center">
          <span className="nb-badge bg-[#4CAF50] text-black border-black">
            <span className="w-2 h-2 bg-black inline-block" aria-hidden="true" />
            Real-Time Chat Rooms
          </span>
        </div>

        <h1
          data-hero-item
          className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight mb-6 leading-[1.08]"
        >
          <span className="inline-block bg-[#FFEB3B] text-black px-3 py-1 border-[3px] border-black shadow-[5px_5px_0px_var(--nb-shadow-color)] mr-2 mb-2">
            Connect &amp; Chat
          </span>
          <br className="hidden md:block" /> with seamless elegance.
        </h1>

        <p
          data-hero-item
          className="mt-6 text-base sm:text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed opacity-90"
        >
          Experience realtime messaging wrapped in a stunning, modern UI. BokBok
          brings your conversations to life with uncompromised style and speed.
        </p>

        <div
          data-hero-item
          className="flex flex-col sm:flex-row justify-center items-center gap-4"
        >
          <Link
            to="/about"
            className="nb-btn nb-btn-yellow px-8 py-4 text-base sm:text-lg w-full sm:w-auto"
          >
            Get Started Free
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.5}
              stroke="currentColor"
              className="w-5 h-5"
              aria-hidden="true"
            >
              <path
                strokeLinecap="square"
                strokeLinejoin="miter"
                d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
              />
            </svg>
          </Link>
          <a
            href="#demo"
            className="nb-btn nb-btn-white px-8 py-4 text-base sm:text-lg w-full sm:w-auto"
          >
            View Live Demo
          </a>
        </div>
      </section>

      {/* Live Demo Showcase Section */}
      <section id="demo" className="w-full max-w-5xl mx-auto px-2 sm:px-6 relative z-10">
        <div data-demo-frame className="nb-card-lg overflow-hidden">
          {/* Neubrutalist Browser Toolbar */}
          <div className="bg-[#FFEB3B] text-black border-b-[4px] border-black px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="w-3.5 h-3.5 bg-[#FF5252] border-2 border-black inline-block" />
              <span className="w-3.5 h-3.5 bg-white border-2 border-black inline-block" />
              <span className="w-3.5 h-3.5 bg-[#4CAF50] border-2 border-black inline-block" />
            </div>
            <div className="bg-white text-black border-2 border-black px-3 py-1 text-xs sm:text-sm font-mono font-bold truncate max-w-full">
              https://bok-bok.vercel.app/demo
            </div>
            <span className="nb-badge bg-[#2196F3] text-black border-black hidden sm:inline-flex">
              Live
            </span>
          </div>

          <div className="flex flex-col justify-center px-3 py-8 sm:px-6 md:py-12 bg-[var(--nb-bg)]">
            <div className="w-full max-w-2xl mx-auto flex flex-col gap-5 p-4 sm:p-6 md:p-8 nb-card">
              {/* Date Divider */}
              <div className="flex justify-center mb-1">
                <span className="nb-badge bg-[#FF9800] text-black border-black">
                  Today
                </span>
              </div>

              {/* Received Message (Left) */}
              <div className="chat chat-start">
                <div className="chat-image avatar items-end">
                  <div className="w-10 h-10 border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] overflow-hidden bg-white">
                    <img
                      alt="Obi-Wan Kenobi profile"
                      src="https://img.daisyui.com/images/profile/demo/kenobee@192.webp"
                    />
                  </div>
                </div>
                <div className="chat-header mb-1 text-xs sm:text-sm font-bold flex items-center gap-2">
                  <span>Obi-Wan Kenobi</span>
                  <time className="text-xs font-normal opacity-70">12:45 PM</time>
                </div>
                <div className="bg-white text-black border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)] text-sm sm:text-[15px] leading-relaxed px-4 py-3 max-w-md">
                  You were the Chosen One! It was said that you would destroy
                  the Sith, not join them!
                </div>
                <div className="chat-footer text-xs font-bold mt-1.5 opacity-75">
                  Delivered
                </div>
              </div>

              {/* Sent Message (Right) */}
              <div className="chat chat-end">
                <div className="chat-image avatar items-end">
                  <div className="w-10 h-10 border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] overflow-hidden bg-[#FFEB3B]">
                    <img
                      alt="Anakin profile"
                      src="https://img.daisyui.com/images/profile/demo/anakeen@192.webp"
                    />
                  </div>
                </div>
                <div className="chat-header mb-1 text-xs sm:text-sm font-bold flex flex-row-reverse items-center gap-2">
                  <span>Anakin</span>
                  <time className="text-xs font-normal opacity-70">12:46 PM</time>
                </div>
                <div className="bg-[#FFEB3B] text-black border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)] text-sm sm:text-[15px] leading-relaxed px-4 py-3 font-bold">
                  I hate you!
                </div>
                <div className="chat-footer text-xs font-bold mt-1.5 inline-flex items-center gap-1">
                  Seen
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    className="w-4 h-4 text-[#4CAF50] bg-black p-0.5"
                    aria-hidden="true"
                  >
                    <path d="M8.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L2.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093L8.95 4.992a.252.252 0 0 1 .02-.022zm-.92 5.14.92.92a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 1 0-1.091-1.028L9.477 9.417l-.485-.486-.943 1.179z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="mt-6 max-w-2xl w-full mx-auto">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Type here"
                  aria-label="Demo message input"
                  className="nb-input flex-1 px-4 py-3 text-sm font-normal"
                />
                <button type="button" className="nb-btn nb-btn-blue px-6 py-3 text-sm">
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="w-full max-w-5xl mx-auto px-2 sm:px-6 mt-24">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-bold mb-4">
            Why choose BokBok?
          </h2>
          <p className="opacity-80 max-w-xl mx-auto text-base sm:text-lg">
            Everything you need for a modern chatting experience, built right in.
          </p>
        </div>

        <div
          data-features-grid
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {/* Feature 1 */}
          <div
            data-feature-card
            className="nb-card-interactive p-6 flex flex-col items-center text-center"
          >
            <div className="w-14 h-14 bg-[#FFEB3B] text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] flex items-center justify-center mb-5">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-7 h-7"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-bold mb-2">Lightning Fast</h3>
            <p className="opacity-85 text-sm sm:text-base leading-relaxed">
              Messages are delivered instantly. Zero lag, zero waiting.
            </p>
          </div>

          {/* Feature 2 */}
          <div
            data-feature-card
            className="nb-card-interactive p-6 flex flex-col items-center text-center"
          >
            <div className="w-14 h-14 bg-[#2196F3] text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] flex items-center justify-center mb-5">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-7 h-7"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-bold mb-2">Secure &amp; Private</h3>
            <p className="opacity-85 text-sm sm:text-base leading-relaxed">
              Temporary, account-free rooms auto-delete along with all messages when they expire.
            </p>
          </div>

          {/* Feature 3 */}
          <div
            data-feature-card
            className="nb-card-interactive p-6 flex flex-col items-center text-center"
          >
            <div className="w-14 h-14 bg-[#FF5252] text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] flex items-center justify-center mb-5">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-7 h-7"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="M4.098 19.902a3.75 3.75 0 0 0 5.304 0l6.401-6.402M6.75 21A3.75 3.75 0 0 1 3 17.25l7.22-8.178a2 2 0 0 1 2.972 0l1.455 1.571a2 2 0 0 1 0 2.973L6.75 21ZM13.5 10.5l-2.5-2.5M16.5 7.5l-2.5-2.5M19.5 4.5l-2.5-2.5M21 7.5l-2.5-2.5M18 10.5l-2.5-2.5"
                />
              </svg>
            </div>
            <h3 className="text-xl font-bold mb-2">Stunning UI</h3>
            <p className="opacity-85 text-sm sm:text-base leading-relaxed">
              Carefully crafted design elements that look beautiful on any device.
            </p>
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="w-full max-w-5xl mx-auto px-2 sm:px-6 mt-24 mb-6 text-center">
        <div
          data-cta-box
          className="nb-card-lg bg-[#2196F3] text-black border-black p-8 sm:p-14"
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to start chatting?
          </h2>
          <p className="text-base sm:text-lg mb-8 max-w-2xl mx-auto font-normal">
            Join thousands of users experiencing the future of communication today.
          </p>
          <Link
            to="/contact"
            className="nb-btn nb-btn-yellow px-10 py-4 text-base sm:text-lg"
          >
            Contact Sales
          </Link>
        </div>
      </section>
    </div>
  );
}
