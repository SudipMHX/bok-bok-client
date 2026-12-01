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

export default function PrivacyPolicy() {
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
        <title>Privacy Policy — BokBok</title>
        <meta
          name="description"
          content="Read BokBok's Privacy Policy to learn how we handle your data and protect your privacy on our real-time chat platform."
        />
        <link rel="canonical" href="https://bok-bok.vercel.app/privacy" />
        <meta name="robots" content="index, follow" />
      </Helmet>

      <div className="max-w-3xl mx-auto px-2 sm:px-6 pt-12 md:pt-16">
        {/* Header */}
        <div className="mb-10">
          <div data-legal-header className="mb-4">
            <span className="nb-badge bg-[#2196F3] text-black border-black">
              Legal
            </span>
          </div>
          <h1
            data-legal-header
            className="text-4xl md:text-5xl font-bold tracking-tight mb-4"
          >
            Privacy{" "}
            <span className="inline-block bg-[#FFEB3B] text-black px-3 py-0.5 border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)]">
              Policy
            </span>
          </h1>
          <p data-legal-header className="opacity-80 text-base sm:text-lg">
            Last updated: <span className="font-bold">March 13, 2026</span>
          </p>
        </div>

        {/* Body */}
        <div data-legal-body className="space-y-6">
          <Section title="1. Introduction">
            <p>
              BokBok ("we", "our", or "us") is committed to protecting your privacy. This Privacy Policy
              explains how we collect, use, and safeguard information when you use our real-time chat
              service at bok-bok.vercel.app.
            </p>
          </Section>

          <Section title="2. Information We Collect">
            <p>BokBok is designed with minimal data collection in mind. We may collect:</p>
            <ul className="list-disc list-inside space-y-1.5 mt-2 ml-2">
              <li>
                <strong>Display Names:</strong> The nickname you choose
                when joining a room. This is stored in your browser's local storage only.
              </li>
              <li>
                <strong>Chat Messages:</strong> Messages sent in rooms
                are stored temporarily in our database and deleted when the room expires.
              </li>
              <li>
                <strong>Usage Data:</strong> We may collect anonymous
                usage data (e.g., page visits, browser type) via server logs for operational purposes.
              </li>
            </ul>
          </Section>

          <Section title="3. How We Use Your Information">
            <p>We use the information we collect to:</p>
            <ul className="list-disc list-inside space-y-1.5 mt-2 ml-2">
              <li>Provide and maintain the BokBok chat service.</li>
              <li>Enable real-time communication within chat rooms.</li>
              <li>Monitor and improve the performance and stability of the service.</li>
              <li>Detect and prevent abuse, spam, or violations of our Terms of Service.</li>
            </ul>
          </Section>

          <Section title="4. Local Storage">
            <p>
              BokBok uses your browser's{" "}
              <code className="bg-[#FFEB3B] text-black border-2 border-black px-1.5 py-0.5 text-sm font-mono font-bold">
                localStorage
              </code>{" "}
              to remember your chosen nickname for each chat room. This data lives
              entirely on your device and is never transmitted to our servers independently. You can clear
              it at any time through your browser settings.
            </p>
          </Section>

          <Section title="5. Data Retention">
            <p>
              Chat messages are stored only for the lifetime of the room to which they belong. Once a room
              expires, all messages within it are permanently and automatically deleted from our servers.
              We do not retain message history beyond the room's expiration.
            </p>
          </Section>

          <Section title="6. Cookies">
            <p>
              BokBok does not use tracking cookies or advertising cookies. We may use session-level
              browser storage for core functionality only.
            </p>
          </Section>

          <Section title="7. Third-Party Services">
            <p>
              We do not sell, trade, or share your personal information with third parties for marketing
              purposes. We may use infrastructure providers (e.g., hosting, CDN) who may have access to
              server logs, subject to their own privacy policies.
            </p>
          </Section>

          <Section title="8. Security">
            <p>
              We take reasonable technical measures to protect the data we hold. However, no method of
              transmission over the Internet or electronic storage is 100% secure. Use BokBok accordingly
              and avoid sharing sensitive personal information in chat rooms.
            </p>
          </Section>

          <Section title="9. Children's Privacy">
            <p>
              BokBok is not intended for children under 13. We do not knowingly collect information from
              children. If you believe a child has provided personal information through our service,
              please contact us and we will promptly remove it.
            </p>
          </Section>

          <Section title="10. Your Rights">
            <p>
              Since BokBok collects minimal data and stores nicknames only in your local browser,
              most data is under your direct control. For any data held on our servers (chat messages
              within active rooms), you may contact us to request deletion.
            </p>
          </Section>

          <Section title="11. Changes to This Policy">
            <p>
              We may update this Privacy Policy from time to time. We will notify users by updating
              the "Last updated" date at the top of this page. Continued use of BokBok after changes
              constitutes acceptance of the revised Policy.
            </p>
          </Section>

          <Section title="12. Contact Us">
            <p>
              If you have any questions or concerns about this Privacy Policy, please contact us at{" "}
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
          <Link to="/terms" className="nb-btn nb-btn-yellow px-5 py-2.5 text-sm">
            Terms &amp; Conditions →
          </Link>
        </div>
      </div>
    </div>
  );
}
