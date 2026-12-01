import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <div className="nb-card bg-[#FFEB3B] text-black mb-8 p-6 sm:p-8 border-[3px] border-black">
      <div className="flex flex-col items-center gap-6 text-center">
        <nav aria-label="Footer navigation" className="flex flex-wrap justify-center gap-3 sm:gap-5">
          <Link
            to="/"
            className="font-bold text-sm px-2.5 py-1 border-2 border-transparent hover:border-black hover:bg-white transition-colors"
          >
            Home
          </Link>
          <Link
            to="/about"
            className="font-bold text-sm px-2.5 py-1 border-2 border-transparent hover:border-black hover:bg-white transition-colors"
          >
            About us
          </Link>
          <Link
            to="/contact"
            className="font-bold text-sm px-2.5 py-1 border-2 border-transparent hover:border-black hover:bg-white transition-colors"
          >
            Contact
          </Link>
          <Link
            to="/terms"
            className="font-bold text-sm px-2.5 py-1 border-2 border-transparent hover:border-black hover:bg-white transition-colors"
          >
            Terms
          </Link>
          <Link
            to="/privacy"
            className="font-bold text-sm px-2.5 py-1 border-2 border-transparent hover:border-black hover:bg-white transition-colors"
          >
            Privacy
          </Link>
        </nav>

        <nav aria-label="Social links" className="flex items-center gap-3">
          <a
            href="#twitter"
            aria-label="Twitter"
            onClick={(e) => e.preventDefault()}
            className="nb-btn nb-btn-white p-2.5"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              className="fill-current"
              aria-hidden="true"
            >
              <path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z"></path>
            </svg>
          </a>
          <a
            href="#youtube"
            aria-label="YouTube"
            onClick={(e) => e.preventDefault()}
            className="nb-btn nb-btn-white p-2.5"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              className="fill-current"
              aria-hidden="true"
            >
              <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"></path>
            </svg>
          </a>
          <a
            href="#facebook"
            aria-label="Facebook"
            onClick={(e) => e.preventDefault()}
            className="nb-btn nb-btn-white p-2.5"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              className="fill-current"
              aria-hidden="true"
            >
              <path d="M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z"></path>
            </svg>
          </a>
        </nav>

        <aside className="text-sm font-normal">
          <p>
            Copyright © {new Date().getFullYear()} - All right reserved by{" "}
            <Link
              to="https://sudipmhx.pro.bd"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold underline decoration-2 underline-offset-2 hover:bg-black hover:text-white px-1 transition-colors"
            >
              Mahatab Hossen Sudip
            </Link>
          </p>
        </aside>
      </div>
    </div>
  );
};

export default Footer;
