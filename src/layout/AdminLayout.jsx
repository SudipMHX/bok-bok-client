import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";

const ADMIN_NAV_ITEMS = [
  { id: "overview", label: "Overview & Charts", short: "OVR" },
  { id: "users", label: "Users & Roles", short: "USR" },
  { id: "rooms", label: "Rooms Monitor", short: "RMS" },
  { id: "messages", label: "Moderation", short: "MOD" },
  { id: "arcade", label: "Arcade & Matches", short: "ARC" },
  { id: "logs", label: "Logs & Maintenance", short: "LOG" },
];

const AdminLayout = ({ children }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, token, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdminLoggedIn = Boolean(token && user?.role === "admin");

  if (!isAdminLoggedIn) {
    return <div className="min-h-screen bg-[var(--nb-bg)]">{children}</div>;
  }

  const activeTab = searchParams.get("tab") || "overview";
  const activeItem = ADMIN_NAV_ITEMS.find((i) => i.id === activeTab) || ADMIN_NAV_ITEMS[0];

  const selectTab = (tabId) => {
    setSearchParams({ tab: tabId });
    setMobileOpen(false);
  };

  const handleSignOut = () => {
    signOut();
    navigate("/");
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full p-4 gap-6">
      <div>
        <Link
          to="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#FFEB3B] text-black border-[3px] border-black shadow-[4px_4px_0px_#000] mb-6"
        >
          <span className="font-bold text-lg tracking-tight">BokBok</span>
          <span className="px-1.5 py-0.5 bg-black text-[#FFEB3B] text-[10px] font-bold uppercase tracking-wider">
            Admin
          </span>
        </Link>

        <div className="text-[10px] font-bold uppercase tracking-widest opacity-60 px-1 mb-2">
          Command Console
        </div>
        <nav aria-label="Admin sidebar navigation" className="flex flex-col gap-1.5">
          {ADMIN_NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full text-left px-3 py-2.5 border-2 font-bold text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                  isActive
                    ? "bg-[#FFEB3B] text-black border-black shadow-[3px_3px_0px_#000]"
                    : "bg-white text-black border-transparent hover:border-black hover:bg-[#FFFBEB]"
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono text-[10px] px-1 border border-black bg-white">
                  {item.short}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t-[3px] border-black pt-4 flex flex-col gap-2.5">
        {user ? (
          <div className="p-2.5 bg-[#FFFBEB] border-2 border-black text-xs">
            <div className="font-bold truncate">@{user.username}</div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="px-1.5 py-0.5 bg-[#4CAF50] border border-black font-bold text-[10px] uppercase">
                Role: {user.role || "user"}
              </span>
              <span className="px-1.5 py-0.5 bg-[#2196F3] border border-black font-bold text-[10px] uppercase">
                JWT
              </span>
            </div>
          </div>
        ) : (
          <div className="p-2.5 bg-[#FFFBEB] border-2 border-black text-xs font-bold opacity-80">
            Admin Gate
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <Link to="/" className="nb-btn nb-btn-white px-2 py-1.5 text-[11px] text-center">
            Public App
          </Link>
          <Link to="/account" className="nb-btn nb-btn-blue px-2 py-1.5 text-[11px] text-center">
            Account
          </Link>
        </div>

        {user && (
          <button
            type="button"
            onClick={handleSignOut}
            className="nb-btn nb-btn-red w-full py-2 text-xs"
          >
            Sign Out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--nb-bg)]">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r-[4px] border-black sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Admin Status Bar */}
        <header className="sticky top-0 z-30 bg-white border-b-[3px] border-black px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle admin sidebar"
              className="lg:hidden nb-btn nb-btn-yellow px-2.5 py-1.5 text-xs"
            >
              Menu
            </button>
            <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
              <span className="opacity-60">Admin Workspace</span>
              <span aria-hidden="true">/</span>
              <span className="bg-[#FFEB3B] px-2 py-0.5 border-2 border-black">
                {activeItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex nb-badge bg-[#4CAF50] text-black border-black">
              JWT + Refresh Active
            </span>
            <Link to="/" className="nb-btn nb-btn-white px-3 py-1.5 text-xs">
              Exit Admin
            </Link>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-white border-b-[4px] border-black">
            {sidebarContent}
          </div>
        )}

        <main className="flex-1 p-3 sm:p-6">{children}</main>
      </div>
    </div>
  );
};

export default AdminLayout;
