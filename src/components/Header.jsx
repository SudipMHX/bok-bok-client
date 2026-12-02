import { Link, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../lib/gsap";
import { useAuth } from "../context/useAuth";

const baseMenuItems = [
  { name: "Home", path: "/" },
  { name: "Room", path: "/room" },
  { name: "Arcade", path: "/arcade" },
  { name: "About", path: "/about" },
  { name: "Contact", path: "/contact" },
];

const Header = () => {
  const location = useLocation();
  const { user } = useAuth();
  const navRef = useRef(null);
  const dropdownRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const menuItems = [
    ...baseMenuItems,
    { name: user ? `@${user.username}` : "Account", path: "/account" },
    ...(user?.role === "admin" ? [{ name: "Admin", path: "/admin" }] : []),
  ];

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(navRef.current, {
          y: -16,
          opacity: 0,
          duration: 0.45,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: navRef }
  );

  return (
    <nav ref={navRef} aria-label="Main navigation" className="mt-4 relative z-30">
      <div className="nb-card px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
        {/* Left: Brand */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#FFEB3B] text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_var(--nb-shadow-color)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0px_var(--nb-shadow-color)] transition-all font-bold text-lg sm:text-xl tracking-tight"
        >
          <span
            aria-hidden="true"
            className="w-3 h-3 bg-[#FF5252] border-2 border-black inline-block"
          />
          BokBok
        </Link>

        {/* Right: Desktop Nav Links + Mobile Menu */}
        <div className="flex items-center gap-2">
          <ul className="hidden lg:flex items-center gap-2">
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className={`px-4 py-2 font-bold text-sm border-2 transition-all inline-block ${
                      isActive
                        ? "bg-[#FFEB3B] text-black border-black shadow-[3px_3px_0px_var(--nb-shadow-color)]"
                        : "border-transparent hover:border-black hover:bg-[#FFEB3B] hover:text-black"
                    }`}
                  >
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div ref={dropdownRef} className="relative lg:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-menu"
              aria-label="Open navigation menu"
              className="nb-btn nb-btn-white px-2.5 py-2 text-sm"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="M4 6h16M4 12h12m-12 6h16"
                />
              </svg>
            </button>
            {menuOpen && (
              <ul
                id="mobile-nav-menu"
                className="nb-card absolute right-0 top-full mt-3 w-52 p-2 z-40 flex flex-col gap-1"
              >
                {menuItems.map((item) => {
                  const isActive = location.pathname === item.path;
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        onClick={() => setMenuOpen(false)}
                        className={`block px-3 py-2 font-bold border-2 transition-colors ${
                          isActive
                            ? "bg-[#FFEB3B] text-black border-black shadow-[2px_2px_0px_#000]"
                            : "border-transparent hover:bg-[#FFEB3B]/40 hover:border-black"
                        }`}
                      >
                        {item.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Header;
