import "./NoRecordsFound.scss";

// An empty list, not an error: a clipboard with blank lines and a magnifying
// glass. Colors come from the palette and the theme (see NoRecordsFound.scss).
const NoRecordsIllustration = () => (
  <svg
    className="no-records__image"
    viewBox="0 0 240 180"
    aria-hidden="true"
    xmlns="http://www.w3.org/2000/svg">
    <ellipse className="no-records__glow" cx="120" cy="92" rx="96" ry="78" />
    <ellipse className="no-records__shadow" cx="120" cy="164" rx="64" ry="6" />

    {/* The sheet behind the clipboard */}
    <rect
      className="no-records__sheet"
      x="96"
      y="30"
      width="82"
      height="106"
      rx="8"
      transform="rotate(8 137 83)"
    />

    {/* The clipboard */}
    <rect
      className="no-records__board"
      x="66"
      y="30"
      width="92"
      height="124"
      rx="10"
    />
    <rect
      className="no-records__paper"
      x="74"
      y="44"
      width="76"
      height="102"
      rx="5"
    />
    <rect
      className="no-records__clip"
      x="94"
      y="22"
      width="36"
      height="16"
      rx="5"
    />
    <circle className="no-records__clip-hole" cx="112" cy="27" r="3" />

    {/* Blank rows */}
    <rect
      className="no-records__check"
      x="82"
      y="58"
      width="9"
      height="9"
      rx="2"
    />
    <rect
      className="no-records__line"
      x="97"
      y="60"
      width="44"
      height="5"
      rx="2.5"
    />
    <rect
      className="no-records__check"
      x="82"
      y="76"
      width="9"
      height="9"
      rx="2"
    />
    <rect
      className="no-records__line"
      x="97"
      y="78"
      width="36"
      height="5"
      rx="2.5"
    />
    <rect
      className="no-records__check"
      x="82"
      y="94"
      width="9"
      height="9"
      rx="2"
    />
    <rect
      className="no-records__line"
      x="97"
      y="96"
      width="40"
      height="5"
      rx="2.5"
    />
    <rect
      className="no-records__line no-records__line--faint"
      x="82"
      y="114"
      width="50"
      height="5"
      rx="2.5"
    />
    <rect
      className="no-records__line no-records__line--faint"
      x="82"
      y="126"
      width="34"
      height="5"
      rx="2.5"
    />

    {/* Magnifying glass */}
    <line className="no-records__handle" x1="176" y1="140" x2="196" y2="160" />
    <circle className="no-records__lens" cx="160" cy="124" r="22" />
    <path className="no-records__shine" d="M148 116 a14 14 0 0 1 12 -8" />

    {/* Sparkles */}
    <path
      className="no-records__spark"
      d="M44 52 l3 -9 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 z"
    />
    <path
      className="no-records__spark no-records__spark--small"
      d="M194 40 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 z"
    />
    <circle className="no-records__dot" cx="54" cy="128" r="4" />
    <circle className="no-records__dot" cx="200" cy="96" r="3" />
  </svg>
);

const NoRecordsFound = ({
  title = "No records found",
  message = "There's nothing to show here yet.",
}) => (
  <div className="no-records" role="status">
    <NoRecordsIllustration />
    <p className="no-records__title">{title}</p>
    <p className="no-records__message">{message}</p>
  </div>
);

export default NoRecordsFound;
