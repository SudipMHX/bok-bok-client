import { useRef } from "react";
import { Helmet } from "react-helmet-async";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../lib/gsap";

export default function Contact() {
  const containerRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-contact-hero]", {
          y: 18,
          opacity: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from("[data-contact-panel]", {
          y: 22,
          opacity: 0,
          duration: 0.5,
          stagger: 0.12,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className="min-h-screen flex flex-col items-center pb-16">
      <Helmet>
        <title>Contact — BokBok</title>
        <meta
          name="description"
          content="Get in touch with the BokBok team. Send us a message or reach out through our community support channels."
        />
        <link rel="canonical" href="https://bok-bok.vercel.app/contact" />
        <meta property="og:title" content="Contact — BokBok" />
        <meta
          property="og:description"
          content="Contact the BokBok team with questions, feature requests, or just to say hello."
        />
        <meta property="og:url" content="https://bok-bok.vercel.app/contact" />
        <meta name="robots" content="index, follow" />
      </Helmet>

      <section className="w-full max-w-6xl mx-auto px-2 sm:px-6 pt-12 md:pt-16">
        {/* Header Section */}
        <div className="text-center mb-12">
          <div data-contact-hero className="mb-4 flex justify-center">
            <span className="nb-badge bg-[#2196F3] text-black border-black">
              Support
            </span>
          </div>
          <h1
            data-contact-hero
            className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4"
          >
            Let's{" "}
            <span className="inline-block bg-[#FFEB3B] text-black px-3 py-0.5 border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)]">
              Connect
            </span>
          </h1>
          <p
            data-contact-hero
            className="text-base sm:text-lg md:text-xl opacity-85 max-w-2xl mx-auto leading-relaxed"
          >
            We'd love to hear from you. Whether you have a question, feature
            request, or just want to say hello, drop us a message.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Contact Info Cards */}
          <div data-contact-panel className="lg:col-span-5 flex flex-col gap-5">
            <div className="nb-card p-6 flex items-center gap-5">
              <div className="w-14 h-14 shrink-0 bg-[#FFEB3B] text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] flex items-center justify-center">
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
                    d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-bold mb-1">Email Us</h2>
                <a
                  href="mailto:hello@bok-bok.vercel.app"
                  className="font-bold underline decoration-2 underline-offset-2 hover:bg-[#FFEB3B] hover:text-black px-1 -ml-1 transition-colors break-all"
                >
                  hello@bok-bok.vercel.app
                </a>
              </div>
            </div>

            <div className="nb-card p-6 flex items-center gap-5">
              <div className="w-14 h-14 shrink-0 bg-[#2196F3] text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] flex items-center justify-center">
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
                    d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785A5.969 5.969 0 0 0 6 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337Z"
                  />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold mb-1">Community Support</h2>
                <p className="opacity-85 text-sm sm:text-base">
                  Join our public forum to get help from the team and other
                  members.
                </p>
              </div>
            </div>

            <div className="nb-card p-6 hidden lg:block">
              <h3 className="text-lg font-bold mb-4">Follow our updates</h3>
              <div className="flex gap-3">
                <button
                  type="button"
                  aria-label="Follow on X"
                  className="nb-btn nb-btn-yellow w-12 h-12"
                >
                  X
                </button>
                <button
                  type="button"
                  aria-label="Follow on LinkedIn"
                  className="nb-btn nb-btn-blue w-12 h-12"
                >
                  in
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Contact Form */}
          <div data-contact-panel className="lg:col-span-7">
            <div className="nb-card-lg p-6 sm:p-8">
              <form
                className="flex flex-col gap-5"
                onSubmit={(e) => e.preventDefault()}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="w-full">
                    <label
                      htmlFor="contact-name"
                      className="block font-bold text-sm mb-2"
                    >
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      placeholder="e.g. John Doe"
                      className="nb-input w-full px-4 py-3 text-sm sm:text-base"
                    />
                  </div>

                  <div className="w-full">
                    <label
                      htmlFor="contact-email"
                      className="block font-bold text-sm mb-2"
                    >
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      placeholder="john@example.com"
                      className="nb-input w-full px-4 py-3 text-sm sm:text-base"
                    />
                  </div>
                </div>

                <div className="w-full">
                  <label
                    htmlFor="contact-message"
                    className="block font-bold text-sm mb-2"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    className="nb-textarea w-full h-40 p-4 text-sm sm:text-base resize-none"
                    placeholder="How can we help?"
                  />
                </div>

                <button
                  type="submit"
                  className="nb-btn nb-btn-yellow px-8 py-4 text-base mt-2"
                >
                  Send Message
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
                      d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"
                    />
                  </svg>
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
