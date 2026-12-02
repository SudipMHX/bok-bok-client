import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { createRoom, getPublicRooms, getRoomById } from "../services/api";
import { Helmet } from "react-helmet-async";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY, prefersReducedMotion } from "../lib/gsap";
import { ROOM_TEMPLATES } from "../components/room/roomConstants";
import { saveAccessTicket, saveAdminToken } from "../utils/identity";
import { generateE2eeKey } from "../utils/e2ee";
import { useAuth } from "../context/useAuth";

const getStoredName = (roomId) => {
  try {
    return localStorage.getItem(`bokbok_name_${roomId}`);
  } catch {
    return null;
  }
};

const cardBadgeColors = [
  "bg-[#FFEB3B]",
  "bg-[#2196F3]",
  "bg-[#FF9800]",
  "bg-[#FF5252]",
];

const Room = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const containerRef = useRef(null);
  const createModalRef = useRef(null);
  const joinModalRef = useRef(null);
  const createBoxRef = useRef(null);
  const joinBoxRef = useRef(null);
  const joinRoomIdInputRef = useRef(null);

  const [publicRooms, setPublicRooms] = useState([]);
  const [recentRooms, setRecentRooms] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("bokbok_joined_rooms") || "[]");
      return Array.isArray(saved) ? saved.slice(0, 6) : [];
    } catch {
      return [];
    }
  });
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [createError, setCreateError] = useState("");
  const [joinError, setJoinError] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("standard");
  const [enableE2EE, setEnableE2EE] = useState(false);

  const fetchPublicRooms = useCallback(async () => {
    try {
      setLoadingRooms(true);
      const res = await getPublicRooms();
      setPublicRooms(res.data?.data || []);
    } catch {
      setPublicRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    fetchPublicRooms();
  }, [fetchPublicRooms]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-room-hero]", {
          y: 20,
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

  useGSAP(
    () => {
      if (loadingRooms || publicRooms.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-room-card]", {
          y: 18,
          opacity: 0,
          duration: 0.4,
          stagger: 0.05,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: containerRef, dependencies: [loadingRooms, publicRooms.length] }
  );

  const animateModalOpen = (boxRef) => {
    if (!boxRef.current || prefersReducedMotion()) return;
    gsap.fromTo(
      boxRef.current,
      { y: 18, scale: 0.96, opacity: 0 },
      {
        y: 0,
        scale: 1,
        opacity: 1,
        duration: 0.25,
        ease: "power3.out",
        clearProps: "transform,opacity",
      }
    );
  };

  const openCreateModal = () => {
    setCreateError("");
    createModalRef.current?.showModal();
    animateModalOpen(createBoxRef);
  };

  const openJoinModal = (prefillId = "") => {
    setJoinError("");
    joinModalRef.current?.showModal();
    if (joinRoomIdInputRef.current) {
      joinRoomIdInputRef.current.value = prefillId;
    }
    animateModalOpen(joinBoxRef);
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    setCreateError("");
    const form = e.target;
    const roomName = form.room_name.value.trim();
    const expireHours = parseInt(form.expiration_time.value, 10);
    const maxParticipants = parseInt(form.max_participants?.value || "50", 10);
    const passcode = form.passcode?.value?.trim() || "";
    const isPublic = form.is_public.checked && !enableE2EE;
    try {
      setCreating(true);
      const e2eeKey = enableE2EE ? generateE2eeKey() : null;
      const res = await createRoom({
        roomName,
        expireHours,
        isPrivate: !isPublic,
        isE2EE: enableE2EE,
        template: selectedTemplate,
        maxParticipants: Number.isFinite(maxParticipants) ? maxParticipants : 50,
        ...(passcode ? { passcode } : {}),
      });
      const created = res.data?.data;
      const roomId = created?.roomId || created?._id;
      if (created?.adminToken) saveAdminToken(roomId, created.adminToken);
      if (created?.accessTicket) saveAccessTicket(roomId, created.accessTicket);
      createModalRef.current?.close();
      form.reset();
      setEnableE2EE(false);
      navigate(e2eeKey ? `/room/${roomId}#k=${e2eeKey}` : `/room/${roomId}`);
    } catch (err) {
      setCreateError(err.response?.data?.message || "Failed to create room.");
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    setJoinError("");
    const form = e.target;
    const roomId = form.room_id.value.trim();
    const inputName = form.name?.value?.trim() || "";

    try {
      setJoining(true);
      await getRoomById(roomId);

      if (user?.username) {
        joinModalRef.current?.close();
        form.reset();
        navigate(`/room/${roomId}`);
        return;
      }

      const storedName = getStoredName(roomId);
      const finalName = inputName || storedName || "";

      if (!finalName) {
        setJoinError("A name is required for new rooms.");
        return;
      }

      if (inputName || storedName) {
        localStorage.setItem(`bokbok_name_${roomId}`, finalName);
      }
      joinModalRef.current?.close();
      form.reset();
      navigate(`/room/${roomId}`);
    } catch (err) {
      setJoinError(
        err.response?.status === 404
          ? "Room not found. Please check the Room ID."
          : err.response?.data?.message || "Failed to join room."
      );
    } finally {
      setJoining(false);
    }
  };

  const handleQuickJoin = (roomId) => {
    const existingName = getStoredName(roomId);
    if (existingName || user?.username) {
      navigate(`/room/${roomId}`);
      return;
    }
    openJoinModal(roomId);
  };

  return (
    <div ref={containerRef} className="min-h-screen flex flex-col items-center pb-16">
      <Helmet>
        <title>Rooms — BokBok</title>
        <meta
          name="description"
          content="Browse public BokBok chat rooms or create your own. Join a room instantly with just a name — no account required."
        />
        <link rel="canonical" href="https://bok-bok.vercel.app/room" />
        <meta property="og:title" content="Chat Rooms — BokBok" />
        <meta
          property="og:description"
          content="Create or join real-time chat rooms on BokBok. No sign-up needed."
        />
        <meta property="og:url" content="https://bok-bok.vercel.app/room" />
        <meta name="robots" content="index, follow" />
      </Helmet>

      {/* Hero Section */}
      <section className="w-full max-w-5xl mx-auto px-2 sm:px-6 pt-12 pb-12 lg:pt-16 lg:pb-16 text-center">
        <div data-room-hero className="mb-5 flex justify-center">
          <span className="nb-badge bg-[#2196F3] text-black border-black">
            Ephemeral Rooms
          </span>
        </div>

        <h1
          data-room-hero
          className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight mb-6 leading-[1.08]"
        >
          <span className="inline-block bg-[#FFEB3B] text-black px-3 py-1 border-[3px] border-black shadow-[5px_5px_0px_var(--nb-shadow-color)] mr-2 mb-2">
            Create Room
          </span>
          <br className="hidden md:block" /> and start BokBok-ing!
        </h1>

        <p
          data-room-hero
          className="mt-4 text-base sm:text-lg md:text-xl opacity-85 max-w-2xl mx-auto mb-10 leading-relaxed"
        >
          Experience realtime messaging wrapped in a stunning design. BokBok
          brings your conversations to life with uncompromised style and speed.
        </p>

        <div
          data-room-hero
          className="flex flex-col sm:flex-row justify-center items-center gap-4"
        >
          <button
            type="button"
            onClick={openCreateModal}
            className="nb-btn nb-btn-yellow px-8 py-4 text-base sm:text-lg w-full sm:w-auto"
          >
            Create Room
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
          </button>
          <button
            type="button"
            onClick={() => openJoinModal("")}
            className="nb-btn nb-btn-white px-8 py-4 text-base sm:text-lg w-full sm:w-auto"
          >
            Join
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
          </button>
        </div>
      </section>

      {/* Public Rooms Section */}
      <section className="w-full max-w-6xl px-2 sm:px-6">
        {recentRooms.length > 0 && (
          <div className="mb-10">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">Recent Rooms</h2>
                <span className="nb-badge bg-[#FFEB3B] text-black border-black">
                  {recentRooms.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem("bokbok_joined_rooms");
                  } catch {
                    // ignore
                  }
                  setRecentRooms([]);
                }}
                className="text-xs font-bold underline cursor-pointer hover:text-[#FF5252]"
              >
                Clear history
              </button>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {recentRooms.map((item) => (
                <button
                  key={item.roomId}
                  type="button"
                  onClick={() => navigate(`/room/${item.roomId}`)}
                  className="nb-btn nb-btn-white px-3.5 py-2 text-xs"
                >
                  <span className="font-bold truncate max-w-[140px]">
                    {item.roomName || "Room"}
                  </span>
                  <span className="font-mono opacity-65">
                    #{item.roomId?.slice(-6)}
                  </span>
                  {item.nickname && (
                    <span className="px-1.5 py-0.5 bg-[#FFEB3B] border border-black text-[10px]">
                      {item.nickname}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl md:text-3xl font-bold">
              <span className="inline-block bg-[#FFEB3B] text-black px-2.5 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)]">
                Public Rooms
              </span>
            </h2>
            {!loadingRooms && (
              <span className="nb-badge bg-white text-black border-black">
                {publicRooms.length} active
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={fetchPublicRooms}
            className="nb-btn nb-btn-white px-4 py-2 text-sm"
            disabled={loadingRooms}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.5}
              stroke="currentColor"
              className={`w-4 h-4 ${loadingRooms ? "animate-spin" : ""}`}
              aria-hidden="true"
            >
              <path
                strokeLinecap="square"
                strokeLinejoin="miter"
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
              />
            </svg>
            Refresh
          </button>
        </div>

        {loadingRooms ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="nb-card h-36 p-5 flex flex-col justify-between animate-pulse"
              >
                <div className="flex justify-between">
                  <div className="w-10 h-10 bg-black/10 border-2 border-black" />
                  <div className="w-16 h-6 bg-black/10 border-2 border-black" />
                </div>
                <div className="w-2/3 h-5 bg-black/10" />
                <div className="flex justify-between">
                  <div className="w-16 h-4 bg-black/10" />
                  <div className="w-20 h-5 bg-black/10" />
                </div>
              </div>
            ))}
          </div>
        ) : publicRooms.length === 0 ? (
          <div className="nb-card p-12 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-[#FFEB3B] text-black border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)] flex items-center justify-center mb-4">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-8 h-8"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="M2.25 12.76c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 0 1 1.037-.443 48.282 48.282 0 0 0 5.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z"
                />
              </svg>
            </div>
            <p className="text-xl font-bold">No public rooms yet</p>
            <p className="text-sm opacity-75 mt-1 mb-5">
              Be the first to create one!
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="nb-btn nb-btn-yellow px-6 py-2.5 text-sm"
            >
              Create Room
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {publicRooms.map((room, index) => {
              const id = room._id || room.roomId;
              const badgeColor = cardBadgeColors[index % cardBadgeColors.length];
              return (
                <div
                  key={id}
                  data-room-card
                  role="button"
                  tabIndex={0}
                  aria-label={`Join public room ${room.roomName}`}
                  onClick={() => handleQuickJoin(id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleQuickJoin(id);
                    }
                  }}
                  className="nb-card-interactive p-5 cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-4">
                      <div
                        className={`w-11 h-11 ${badgeColor} text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] flex items-center justify-center font-bold text-lg`}
                      >
                        {room.roomName?.[0]?.toUpperCase() || "R"}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {room.template && room.template !== "standard" && (
                          <span className="nb-badge bg-[#FFEB3B] text-black border-black">
                            {ROOM_TEMPLATES.find((t) => t.id === room.template)?.label ||
                              room.template}
                          </span>
                        )}
                        <span className="nb-badge bg-[#2196F3] text-black border-black">
                          Public
                        </span>
                        <span className="nb-badge bg-[#4CAF50] text-black border-black">
                          <span
                            className="w-1.5 h-1.5 bg-black inline-block"
                            aria-hidden="true"
                          />
                          Live
                        </span>
                      </div>
                    </div>

                    <h3 className="font-bold text-lg truncate mb-1">
                      {room.roomName}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-[var(--nb-border)] text-xs">
                    <span className="font-mono font-bold px-2 py-0.5 bg-[#FFFBEB] text-black border-2 border-black">
                      #{id?.slice(-8)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="nb-badge bg-[#4CAF50] text-black border-black">
                        {room.userCount || 0} online
                      </span>
                      {room.totalJoined > 0 && (
                        <span className="nb-badge bg-[#FFEB3B] text-black border-black">
                          {room.totalJoined} joined
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Room Modal */}
      <dialog
        ref={createModalRef}
        id="create_room_modal"
        className="nb-dialog"
      >
        <div
          ref={createBoxRef}
          className="nb-modal-box p-6 sm:p-8 max-w-md w-full"
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <h3 className="font-bold text-2xl sm:text-3xl">
              <span className="inline-block bg-[#FFEB3B] text-black px-2.5 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)]">
                Create Room
              </span>
            </h3>
            <form method="dialog">
              <button
                type="submit"
                aria-label="Close create room modal"
                className="nb-btn nb-btn-red px-3 py-1.5 text-xs"
              >
                Close
              </button>
            </form>
          </div>
          <p className="opacity-80 text-sm mb-5">
            Create a new room and start chatting with your friends!
          </p>

          <form onSubmit={handleCreateRoom} className="flex flex-col gap-4">
            <div>
              <label
                htmlFor="create-room-name"
                className="block font-bold text-sm mb-1.5"
              >
                Room Name
              </label>
              <input
                id="create-room-name"
                type="text"
                name="room_name"
                className="nb-input w-full px-3.5 py-2.5 text-sm"
                placeholder="Type Room Name"
                maxLength={60}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="create-room-expiration"
                  className="block font-bold text-sm mb-1.5"
                >
                  Expiry (1–24h)
                </label>
                <input
                  id="create-room-expiration"
                  type="number"
                  name="expiration_time"
                  className="nb-input w-full px-3.5 py-2.5 text-sm"
                  placeholder="e.g. 2"
                  min={1}
                  max={24}
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="create-room-capacity"
                  className="block font-bold text-sm mb-1.5"
                >
                  Max Users (2–100)
                </label>
                <input
                  id="create-room-capacity"
                  type="number"
                  name="max_participants"
                  defaultValue={50}
                  className="nb-input w-full px-3.5 py-2.5 text-sm"
                  min={2}
                  max={100}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="create-room-passcode"
                className="block font-bold text-sm mb-1.5"
              >
                Passcode (Optional, 4–40 chars)
              </label>
              <input
                id="create-room-passcode"
                type="password"
                name="passcode"
                minLength={4}
                maxLength={40}
                className="nb-input w-full px-3.5 py-2.5 text-sm"
                placeholder="Leave blank for open entry"
              />
            </div>

            <div>
              <span className="block font-bold text-sm mb-1.5">Room Template</span>
              <div className="grid grid-cols-2 gap-2">
                {ROOM_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplate(tpl.id)}
                    className={`text-left p-2.5 border-2 border-black cursor-pointer transition-all ${
                      selectedTemplate === tpl.id
                        ? `${tpl.bg === "bg-white" ? "bg-[#FFEB3B]" : tpl.bg} shadow-[3px_3px_0px_#000]`
                        : "bg-white hover:bg-[#FFFBEB]"
                    }`}
                  >
                    <div className="font-bold text-xs">{tpl.label}</div>
                    <div className="text-[11px] opacity-75 leading-tight mt-0.5">
                      {tpl.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 border-[3px] border-[var(--nb-border)] bg-[var(--nb-bg)] flex flex-col gap-2.5">
              <span className="block font-bold text-sm">
                Privacy &amp; Visibility
              </span>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  name="is_public"
                  type="checkbox"
                  defaultChecked={false}
                  disabled={enableE2EE}
                  className="nb-checkbox disabled:opacity-40"
                />
                <span className="text-sm font-normal select-none">
                  Make it public (visible in room list)
                </span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  name="is_e2ee"
                  type="checkbox"
                  checked={enableE2EE}
                  onChange={(e) => setEnableE2EE(e.target.checked)}
                  className="nb-checkbox"
                />
                <span className="text-sm font-normal select-none">
                  Zero-Knowledge E2EE (key stays in URL #fragment, private only)
                </span>
              </label>
            </div>

            {createError && (
              <div
                role="alert"
                className="p-3 bg-[#FF5252] text-black border-[3px] border-black font-bold text-sm"
              >
                {createError}
              </div>
            )}

            <button
              className="nb-btn nb-btn-yellow w-full py-3.5 text-base mt-1"
              type="submit"
              disabled={creating}
            >
              {creating ? (
                <span className="nb-spinner" aria-hidden="true" />
              ) : (
                "Create Room"
              )}
            </button>
          </form>
        </div>
      </dialog>

      {/* Join Room Modal */}
      <dialog
        ref={joinModalRef}
        id="join_room_modal"
        className="nb-dialog"
      >
        <div
          ref={joinBoxRef}
          className="nb-modal-box p-6 sm:p-8 max-w-md w-full"
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <h3 className="font-bold text-2xl sm:text-3xl">
              <span className="inline-block bg-[#2196F3] text-black px-2.5 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)]">
                Join Room
              </span>
            </h3>
            <form method="dialog">
              <button
                type="submit"
                aria-label="Close join room modal"
                className="nb-btn nb-btn-red px-3 py-1.5 text-xs"
              >
                Close
              </button>
            </form>
          </div>
          <p className="opacity-80 text-sm mb-5">
            Join an existing room and start chatting with your friends!
          </p>

          <form onSubmit={handleJoinRoom} className="flex flex-col gap-4">
            <div>
              <label
                htmlFor="join-room-id"
                className="block font-bold text-sm mb-1.5"
              >
                Room ID
              </label>
              <input
                ref={joinRoomIdInputRef}
                id="join-room-id"
                type="text"
                name="room_id"
                className="nb-input w-full px-3.5 py-2.5 text-sm font-mono"
                placeholder="Type Room ID"
                required
              />
            </div>

            {user?.username ? (
              <div className="p-3 border-2 border-black bg-[#FFFBEB] flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase opacity-75">Joining as</span>
                <span className="nb-badge bg-[#FFEB3B] text-black border-black">
                  @{user.username}
                </span>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="join-room-name"
                  className="block font-bold text-sm mb-1.5"
                >
                  Your Name (Optional if previously joined)
                </label>
                <input
                  id="join-room-name"
                  type="text"
                  name="name"
                  className="nb-input w-full px-3.5 py-2.5 text-sm"
                  placeholder="Type Your Name"
                  maxLength={30}
                />
                <p className="text-xs opacity-75 mt-1.5">
                  Leave blank to use your previously saved name for this room
                </p>
              </div>
            )}

            {joinError && (
              <div
                role="alert"
                className="p-3 bg-[#FF5252] text-black border-[3px] border-black font-bold text-sm"
              >
                {joinError}
              </div>
            )}

            <button
              className="nb-btn nb-btn-yellow w-full py-3.5 text-base mt-1"
              type="submit"
              disabled={joining}
            >
              {joining ? (
                <span className="nb-spinner" aria-hidden="true" />
              ) : (
                "Join Room"
              )}
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
};

export default Room;
