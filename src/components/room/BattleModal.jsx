import { useState } from "react";

const BattleModal = ({ isOpen, onClose, onSubmit }) => {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [durationSeconds, setDurationSeconds] = useState(60);

  if (!isOpen) return null;

  const handleOptionChange = (idx, value) => {
    setOptions((prev) => prev.map((o, i) => (i === idx ? value : o)));
  };

  const addOption = () => {
    if (options.length < 4) setOptions((prev) => [...prev, ""]);
  };

  const removeOption = (idx) => {
    if (options.length > 2) setOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const cleanQ = question.trim();
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
    if (cleanQ.length < 3 || cleanOpts.length < 2) return;
    onSubmit({ question: cleanQ, options: cleanOpts, durationSeconds });
    setQuestion("");
    setOptions(["", ""]);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="battle-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60"
      onClick={onClose}
    >
      <div
        className="nb-modal-box w-full sm:max-w-md p-6 pb-8 sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 id="battle-modal-title" className="text-lg font-bold">
            <span className="inline-block bg-[#FFEB3B] px-2 py-0.5 border-2 border-black">
              Live Decision Battle
            </span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="nb-btn nb-btn-red px-2.5 py-1 text-xs"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex flex-col gap-3">
          <div>
            <label htmlFor="battle-question" className="block text-xs font-bold mb-1">
              Question
            </label>
            <input
              id="battle-question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. Pizza or Tacos tonight?"
              maxLength={140}
              required
              className="nb-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Options (2–4)</span>
              {options.length < 4 && (
                <button
                  type="button"
                  onClick={addOption}
                  className="text-xs font-bold underline cursor-pointer"
                >
                  + Add option
                </button>
              )}
            </div>
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => handleOptionChange(idx, e.target.value)}
                  placeholder={`Option ${idx + 1}`}
                  maxLength={60}
                  required
                  className="nb-input flex-1 px-3 py-2 text-sm"
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove option ${idx + 1}`}
                    onClick={() => removeOption(idx)}
                    className="nb-btn nb-btn-white px-2.5 py-2 text-xs"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs font-bold">Timer:</span>
            <div className="flex gap-2">
              {[30, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setDurationSeconds(sec)}
                  className={`nb-btn px-3 py-1 text-xs ${
                    durationSeconds === sec ? "nb-btn-yellow" : "nb-btn-white"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="nb-btn nb-btn-yellow w-full py-3 text-sm mt-2">
            Launch Battle
          </button>
        </form>
      </div>
    </div>
  );
};

export default BattleModal;
