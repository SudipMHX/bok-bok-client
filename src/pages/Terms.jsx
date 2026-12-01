import { useRef } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../lib/gsap";

const Section = ({ title, children }) => (
  <section className="nb-card p-6 sm:p-7">
    <h2 className="text-xl font-bold mb-3">{title}</h2>
    <div className="opacity-85 leading-relaxed space-y-3 text-sm sm:text-base">
      {children}
    </div>
  </section>
);

export default function TermsAndConditions() {
  const containerRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-legal-header]", {
          y: 18,
          opacity: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from("[data-legal-body] > section", {
          y: 18,
          opacity: 0,
          duration: 0.4,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-legal-body]",
            start: "top 85%",
            once: true,
          },
        });
      });
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className="min-h-screen pb-16">
      <Helmet>
        <title>Terms & Conditions — BokBok</title>
        <meta
          name="description"
          content="Read BokBok's Terms and Conditions to understand the rules governing your use of our real-time chat platform."
        />
        <link rel="canonical" href="https://bok-bok.vercel.app/terms" />
        <meta name="robots" content="index, follow" />
      </Helmet>

      <div className="max-w-3xl mx-auto px-2 sm:px-6 pt-12 md:pt-16">
        {/* Header */}
        <div className="mb-10">
          <div data-legal-header className="mb-4">
            <span className="nb-badge bg-[#FFEB3B] text-black border-black">
              Legal
            </span>
          </div>
          <h1
            data-legal-header
            className="text-4xl md:text-5xl font-bold tracking-tight mb-4"
          >
            Terms &amp;{" "}
            <span className="inline-block bg-[#2196F3] text-black px-3 py-0.5 border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)]">
              Conditions
            </span>
          </h1>
          <p data-legal-header className="opacity-80 text-base sm:text-lg">
            Last updated: <span className="font-bold">March 13, 2026</span>
          </p>
        </div>

        {/* Body */}
        <div data-legal-body className="space-y-6">
          <Section title="1. Acceptance of Terms">
            <p>
              By accessing or using BokBok ("the Service"), you agree to be bound by these Terms and
              Conditions. If you do not agree with any part of these terms, you may not use the Service.
            </p>
          </Section>

          <Section title="2. Description of Service">
            <p>
              BokBok is a real-time, ephemeral public chat platform. Users can create or join temporary
              chat rooms without creating an account. Rooms automatically expire based on the expiration
              time set at creation.
            </p>
          </Section>

          <Section title="3. User Conduct">
            <p>You agree not to use BokBok to:</p>
            <ul className="list-disc list-inside space-y-1.5 mt-2 ml-2">
              <li>Post, transmit, or share content that is unlawful, defamatory, abusive, or offensive.</li>
              <li>Harass, threaten, or intimidate other users.</li>
              <li>Share personal information of others without their consent.</li>
              <li>Distribute spam, malware, or any malicious content.</li>
              <li>Attempt to disrupt or compromise the integrity or security of the Service.</li>
              <li>Impersonate any person or entity.</li>
            </ul>
          </Section>

          <Section title="4. Intellectual Property">
            <p>
              All content, design, logos, and trademarks displayed on BokBok are the property of BokBok or
              its respective owners. You may not copy, reproduce, or redistribute any part of the Service
              without explicit written permission.
            </p>
          </Section>

          <Section title="5. Ephemeral Nature of Content">
            <p>
              All chat rooms and their contents are temporary. BokBok does not guarantee the persistence of
              any messages or data. Once a room expires, all associated messages are permanently deleted. You
              are solely responsible for saving any content you wish to keep.
            </p>
          </Section>

          <Section title="6. Privacy">
            <p>
              Your use of BokBok is also governed by our{" "}
              <Link
                to="/privacy"
                className="font-bold underline decoration-2 underline-offset-2 hover:bg-[#FFEB3B] hover:text-black px-1"
              >
                Privacy Policy
              </Link>
              , which is incorporated into these Terms by reference.
            </p>
          </Section>

          <Section title="7. Disclaimer of Warranties">
            <p>
              BokBok is provided on an "as is" and "as available" basis without warranties of any kind,
              either express or implied. We do not warrant that the Service will be uninterrupted, error-free,
              or free of viruses or other harmful components.
            </p>
          </Section>

          <Section title="8. Limitation of Liability">
            <p>
              To the maximum extent permitted by law, BokBok and its operators shall not be liable for any
              indirect, incidental, special, or consequential damages arising from your use of or inability
              to use the Service.
            </p>
          </Section>

          <Section title="9. Changes to Terms">
            <p>
              We reserve the right to modify these Terms at any time. Changes will be effective immediately
              upon posting to the Service. Your continued use of BokBok after any changes constitutes your
              acceptance of the new Terms.
            </p>
          </Section>

          <Section title="10. Contact">
            <p>
              If you have any questions about these Terms, please contact us at{" "}
              <a
                href="mailto:hello@bok-bok.vercel.app"
                className="font-bold underline decoration-2 underline-offset-2 hover:bg-[#FFEB3B] hover:text-black px-1"
              >
                hello@bok-bok.vercel.app
              </a>
              .
            </p>
          </Section>
        </div>

        {/* Footer nav */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link to="/" className="nb-btn nb-btn-white px-5 py-2.5 text-sm">
            ← Back to Home
          </Link>
          <Link to="/privacy" className="nb-btn nb-btn-yellow px-5 py-2.5 text-sm">
            Privacy Policy →
          </Link>
        </div>
      </div>
    </div>
  );
}
