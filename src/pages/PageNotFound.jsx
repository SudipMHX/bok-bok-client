import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../lib/gsap";

const PageNotFound = () => {
  const containerRef = useRef(null);
  const navigate = useNavigate();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-404-item]", {
          y: 22,
          opacity: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: containerRef }
  );

  return (
    <div
      ref={containerRef}
      className="min-h-[75vh] flex flex-col items-center justify-center pb-16 px-2 sm:px-6"
    >
      <Helmet>
        <title>404 Page Not Found — BokBok</title>
        <meta
          name="description"
          content="The page you're looking for doesn't exist on BokBok."
        />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <section className="nb-card-lg max-w-2xl w-full p-8 sm:p-12 text-center">
        <div data-404-item className="mb-6 flex justify-center">
          <span className="inline-block bg-[#FF5252] text-black border-[4px] border-black shadow-[6px_6px_0px_var(--nb-shadow-color)] px-8 py-3 text-6xl sm:text-8xl font-bold tracking-tight">
            404
          </span>
        </div>

        <h1
          data-404-item
          className="text-3xl sm:text-5xl font-bold tracking-tight mb-4"
        >
          Page Not Found
        </h1>

        <p
          data-404-item
          className="text-base sm:text-lg opacity-85 max-w-xl mx-auto mb-8 leading-relaxed"
        >
          Oops! The page you're looking for doesn't exist. It might have been
          moved or deleted. Please check the URL or return to the homepage.
        </p>

        <div
          data-404-item
          className="flex flex-col sm:flex-row justify-center items-center gap-4"
        >
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/room"))}
            className="nb-btn nb-btn-yellow px-7 py-3.5 text-base w-full sm:w-auto"
          >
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
                d="M10.5 4.5 3 12m0 0 7.5 7.5M3 12h18"
              />
            </svg>
            Go Back
          </button>
          <Link to="/" className="nb-btn nb-btn-white px-7 py-3.5 text-base w-full sm:w-auto">
            Go Homepage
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
        </div>
      </section>
    </div>
  );
};

export default PageNotFound;
