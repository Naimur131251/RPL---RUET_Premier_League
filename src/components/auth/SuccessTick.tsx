/**
 * SuccessTick — a success animation drawn entirely in code
 * (SVG + the `.vtick-*` keyframes in globals.css).
 *
 * A frame-by-frame copy of the animation video Coder uploaded on
 * 2026-12-02 — he asked for it "exactly the same" (ekdom same):
 * 0.45s blank, a green dot at the top grows into the full ring
 * (clockwise draw, ~1.05s), the tick fades in dim inside the ring,
 * then at ~2s the circle fills green, the tick turns full white
 * and a ring of sparks bursts outward; the finished tick holds,
 * then everything fades out at ~4.1s. The green (#33c77d) and the
 * tick's shape/position were measured from the video's frames.
 * Total 4.56s, matching the video — pair it with a ~4.6s redirect
 * delay (see the login page). Transparent background, works
 * offline, no video file or iframe needed.
 */
export default function SuccessTick({
  className = "h-24 w-24",
}: {
  className?: string;
}) {
  const green = "#33c77d";
  return (
    <svg
      viewBox="0 0 100 100"
      className={`${className} vtick-fade overflow-visible`}
      fill="none"
      aria-hidden
    >
      <circle cx="50" cy="50" r="30" fill={green} className="vtick-fill" />
      <circle
        cx="50"
        cy="50"
        r="30"
        stroke={green}
        strokeWidth="3.2"
        strokeLinecap="round"
        className="vtick-ring"
      />
      <g
        className="vtick-sparks"
        stroke={green}
        strokeWidth="2"
        strokeLinecap="round"
      >
        {Array.from({ length: 8 }).map((_, i) => {
          const angle = (i * Math.PI) / 4;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          return (
            <line
              key={i}
              x1={50 + 36 * cos}
              y1={50 + 36 * sin}
              x2={50 + 45 * cos}
              y2={50 + 45 * sin}
            />
          );
        })}
        {Array.from({ length: 8 }).map((_, i) => {
          const angle = ((i * 45 + 22.5) * Math.PI) / 180;
          return (
            <circle
              key={`dot-${i}`}
              cx={50 + 41 * Math.cos(angle)}
              cy={50 + 41 * Math.sin(angle)}
              r="1.6"
              fill={green}
              stroke="none"
            />
          );
        })}
      </g>
      <path
        d="M34.5 50.5 L45.5 62 L65 42"
        stroke="white"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="vtick-check"
      />
    </svg>
  );
}
