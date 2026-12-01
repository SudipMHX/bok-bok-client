import { useRef } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../lib/gsap";

export default function About() {
  const containerRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-about-hero]", {
          y: 20,
          opacity: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from("[data-about-card]", {
          y: 24,
          opacity: 0,
          duration: 0.5,
          stagger: 0.12,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-about-list]",
            start: "top 85%",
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
        <title>About — BokBok</title>
        <meta
          name="description"
          content="Learn what BokBok is about — a frictionless, real-time public chat platform. No accounts, no barriers. Just open, expiring chat rooms."
        />
        <link rel="canonical" href="https://bok-bok.vercel.app/about" />
        <meta property="og:title" content="About — BokBok" />
        <meta
          property="og:description"
          content="A frictionless public chat platform. No sign-up, no barriers — just conversations."
        />
        <meta property="og:url" content="https://bok-bok.vercel.app/about" />
        <meta name="robots" content="index, follow" />
      </Helmet>

      <section className="w-full max-w-4xl mx-auto px-2 sm:px-6 pt-12 md:pt-20">
        <div className="text-center mb-14">
          <div data-about-hero className="mb-4 flex justify-center">
            <span className="nb-badge bg-[#FF9800] text-black border-black">
              Platform Story
            </span>
          </div>
          <h1
            data-about-hero
            className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-6"
          >
            About{" "}
            <span className="inline-block bg-[#FFEB3B] text-black px-3 py-0.5 border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)]">
              BokBok
            </span>
          </h1>
          <p
            data-about-hero
            className="text-base sm:text-lg md:text-xl opacity-85 max-w-2xl mx-auto leading-relaxed"
          >
            A frictionless, public digital square where communication flows freely. No accounts, no barriers.
          </p>
        </div>

        <div data-about-list className="space-y-8">
          <div
            data-about-card
            className="nb-card p-6 sm:p-10 flex flex-col md:flex-row items-center gap-6 sm:gap-8"
          >
            <div className="w-20 h-20 shrink-0 bg-[#FFEB3B] text-black border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)] flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-10 h-10"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold mb-3">Zero Friction Entry</h2>
              <p className="opacity-85 text-base sm:text-lg leading-relaxed">
                We believe that chatting shouldn't require answering a dozen questions or verifying your email. With BokBok, you simply choose a display name and dive straight into the conversation. It's that simple.
              </p>
            </div>
          </div>

          <div
            data-about-card
            className="nb-card p-6 sm:p-10 flex flex-col md:flex-row-reverse items-center gap-6 sm:gap-8"
          >
            <div className="w-20 h-20 shrink-0 bg-[#2196F3] text-black border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)] flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-10 h-10"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632l-.046-.012a3.001 3.001 0 0 1-.1-5.022L12 10.5l7.645 7.645ZM12 10.5v9"
                />
              </svg>
            </div>
            <div className="text-left md:text-right">
              <h2 className="text-2xl font-bold mb-3">The Public Square</h2>
              <p className="opacity-85 text-base sm:text-lg leading-relaxed">
                BokBok is designed to mimic a bustling town hall. There are no private one-on-one DMs. Everyone talks to everyone. It's a massive, shared group forum where ideas are broadcasted to the whole community.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-14 text-center">
          <Link to="/" className="nb-btn nb-btn-yellow px-10 py-4 text-base sm:text-lg">
            Join the Conversation
          </Link>
        </div>
      </section>
    </div>
  );
}
