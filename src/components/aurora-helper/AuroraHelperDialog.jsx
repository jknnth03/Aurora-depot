import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import HelpOutlineIcon from "@mui/icons-material/HelpOutlineOutlined";
import SearchIcon from "@mui/icons-material/Search";
import SendIcon from "@mui/icons-material/Send";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import AppModal from "../../reusable-components/app-modal/AppModal";
import { selectCurrentToken, selectCurrentUser } from "../../app/authSlice.js";
import { findPageCommand } from "./pageCommands.js";
import "./AuroraHelperDialog.scss";

// Both files are served next to the app (public/ai-helper), so they ship
// with every build. ask.php keeps the AI key on the server.
const BASE = import.meta.env.BASE_URL;
const GUIDE_URL = `${BASE}ai-helper/guide.json`;
const ASK_URL = import.meta.env.VITE_AI_HELPER_URL || `${BASE}ai-helper/ask.php`;

// Only the last few turns go back to the AI, to keep each question cheap.
const HISTORY_TURNS = 6;
const MAX_QUESTION = 500;

const ERROR_TEXT = {
  401: "Your login has expired. Please log out and log in again.",
  429: "You've reached the question limit for now. Please try again later.",
  503: "The AI helper isn't set up yet. You can still use the Help tab.",
};

const words = (text) => text.toLowerCase().split(/\s+/).filter(Boolean);

const matches = (faq, query) => {
  const haystack = `${faq.q} ${faq.a} ${faq.tags.join(" ")}`.toLowerCase();
  return words(query).every((w) => haystack.includes(w));
};

const HelpTab = ({ faqs, loadError }) => {
  const [query, setQuery] = useState("");
  const [openIndex, setOpenIndex] = useState(null);

  const results = useMemo(
    () => (query.trim() ? faqs.filter((f) => matches(f, query)) : faqs),
    [faqs, query],
  );

  if (loadError) {
    return <p className="aurora-helper__empty">{loadError}</p>;
  }

  return (
    <div className="aurora-helper__help">
      <label className="aurora-helper__search">
        <SearchIcon />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpenIndex(null);
          }}
          placeholder="Search help, e.g. export, draft, signature"
          aria-label="Search help"
        />
      </label>

      {results.length === 0 ? (
        <p className="aurora-helper__empty">
          No answer found. Try other words, or ask the AI.
        </p>
      ) : (
        <ul className="aurora-helper__faqs">
          {results.map((faq, i) => {
            const isOpen = openIndex === i;
            return (
              <li key={faq.q} className="aurora-helper__faq">
                <button
                  type="button"
                  className="aurora-helper__faq-q"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : i)}>
                  <span>{faq.q}</span>
                  <ExpandMoreIcon
                    className={`aurora-helper__faq-arrow${isOpen ? " aurora-helper__faq-arrow--open" : ""}`}
                  />
                </button>
                {isOpen && <p className="aurora-helper__faq-a">{faq.a}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const AskTab = ({ messages, setMessages, onOpenPage }) => {
  const token = useSelector(selectCurrentToken);
  const user = useSelector(selectCurrentUser);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy]);

  const send = async () => {
    const question = draft.trim();
    if (!question || busy) return;

    const pages = findPageCommand(question, user);
    if (pages) {
      const [page] = pages;
      const reply =
        pages.length === 1
          ? { text: `Opened ${page.label}.` }
          : pages.length > 1
            ? { text: "Which page do you want to open?", pages }
            : {
                text: "Your role doesn't have access to that page. Ask your admin if you need it.",
              };
      // local: handled here, so the AI never sees these messages.
      setMessages((prev) => [
        ...prev,
        { role: "user", text: question, local: true },
        { role: "assistant", ...reply, local: true },
      ]);
      setDraft("");
      if (pages.length === 1) onOpenPage(page.path);
      return;
    }

    const history = messages
      .filter((m) => !m.error && !m.local)
      .slice(-HISTORY_TURNS * 2)
      .map(({ role, text }) => ({ role, text }));

    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setDraft("");
    setBusy(true);

    let reply;
    try {
      const res = await fetch(ASK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          // ask.php reads this header; some servers drop Authorization.
          ...(token ? { "X-Aurora-Token": `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ question, history }),
      });
      const data = await res.json().catch(() => ({}));
      reply = res.ok && data.answer
        ? { role: "assistant", text: data.answer }
        : {
            role: "assistant",
            error: true,
            text:
              ERROR_TEXT[res.status] ||
              data.error ||
              "Something went wrong. Please try again.",
          };
    } catch {
      reply = {
        role: "assistant",
        error: true,
        text: "Can't reach the AI helper. Check your connection and try again.",
      };
    }

    setMessages((prev) => [...prev, reply]);
    setBusy(false);
  };

  return (
    <div className="aurora-helper__ask">
      <div className="aurora-helper__chat" ref={listRef}>
        {messages.length === 0 && (
          <p className="aurora-helper__empty">
            Ask anything about using Aurora Depot, in English or Tagalog. To go
            to a page, type &quot;open Units&quot; or &quot;punta sa Areas&quot;.
            The AI can make mistakes, so check important steps with your admin.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`aurora-helper__bubble aurora-helper__bubble--${m.role}${m.error ? " aurora-helper__bubble--error" : ""}`}>
            {m.text}
            {m.pages && (
              <div className="aurora-helper__pages">
                {m.pages.map((page) => (
                  <button
                    key={page.id}
                    type="button"
                    className="aurora-helper__page"
                    onClick={() => onOpenPage(page.path)}>
                    {page.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="aurora-helper__bubble aurora-helper__bubble--assistant aurora-helper__bubble--typing">
            <span />
            <span />
            <span />
          </div>
        )}
      </div>

      <form
        className="aurora-helper__composer"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}>
        <input
          type="text"
          value={draft}
          maxLength={MAX_QUESTION}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type your question"
          aria-label="Your question"
          disabled={busy}
        />
        <button
          type="submit"
          className="aurora-helper__send"
          disabled={busy || !draft.trim()}
          aria-label="Send">
          <SendIcon />
        </button>
      </form>
    </div>
  );
};

const AuroraHelperDialog = ({ open, onClose, onOpenPage }) => {
  const [tab, setTab] = useState("help");
  const [faqs, setFaqs] = useState([]);
  const [loadError, setLoadError] = useState("");
  // Kept here so the chat survives switching tabs while the dialog is open.
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    if (!open || faqs.length) return;
    fetch(GUIDE_URL)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((guide) => {
        setFaqs(guide.faqs ?? []);
        setLoadError("");
      })
      .catch(() => setLoadError("Help couldn't load. Please try again later."));
  }, [open, faqs.length]);

  return (
    <AppModal
      open={open}
      onClose={onClose}
      maxWidth="sm"
      disableRestoreFocus
      paperClassName="aurora-helper__paper"
      icon={<HelpOutlineIcon className="app-modal__header-icon" />}
      title="Aurora Helper">
      <div className="aurora-helper__tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "help"}
          className={`aurora-helper__tab${tab === "help" ? " aurora-helper__tab--active" : ""}`}
          onClick={() => setTab("help")}>
          <HelpOutlineIcon />
          Help
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ask"}
          className={`aurora-helper__tab${tab === "ask" ? " aurora-helper__tab--active" : ""}`}
          onClick={() => setTab("ask")}>
          <AutoAwesomeIcon />
          Ask AI
        </button>
      </div>

      {tab === "help" ? (
        <HelpTab faqs={faqs} loadError={loadError} />
      ) : (
        <AskTab
          messages={messages}
          setMessages={setMessages}
          onOpenPage={onOpenPage}
        />
      )}
    </AppModal>
  );
};

export default AuroraHelperDialog;
