export type BearPhase = "sleep" | "stir" | "awake";

/**
 * A cartoon bear in bed with an alarm clock, drawn in SVG so it costs no
 * download. "sleep": snoring, the clock rings. "stir": the head lifts, the eyes
 * half open and it yawns. "awake": eyes open, a smile and a wave.
 */
export function SleepyBear({ phase, className = "" }: { phase: BearPhase; className?: string }) {
  return (
    <svg className={`sleepy-bear bear-${phase} ${className}`} viewBox="0 14 290 146" role="img" aria-label="A sleepy bear being woken by an alarm clock">
      {/* bed */}
      <rect className="bear-bed" x="14" y="128" width="262" height="26" rx="12" />
      <rect className="bear-pillow" x="150" y="106" width="92" height="30" rx="15" />

      {/* body under the blanket */}
      <g className="bear-breath">
        <ellipse className="bear-fur" cx="112" cy="117" rx="74" ry="24" />
        <rect className="bear-blanket" x="34" y="108" width="142" height="32" rx="14" />
        <path className="bear-blanket-line" d="M52 118 h100 M52 128 h112" />
      </g>

      {/* the arm that waves once it is awake */}
      <g className="bear-arm">
        <line className="bear-fur-stroke" x1="160" y1="114" x2="146" y2="80" />
        <circle className="bear-fur" cx="145" cy="77" r="9" />
        <circle className="bear-light" cx="145" cy="78" r="4.5" />
      </g>

      {/* head */}
      <g className="bear-head">
        <circle className="bear-fur" cx="170" cy="71" r="10" />
        <circle className="bear-light" cx="170" cy="71" r="5" />
        <circle className="bear-fur" cx="212" cy="71" r="10" />
        <circle className="bear-light" cx="212" cy="71" r="5" />
        <circle className="bear-fur" cx="191" cy="95" r="30" />
        <ellipse className="bear-light" cx="197" cy="106" rx="14" ry="10" />
        <ellipse className="bear-dark" cx="197" cy="100" rx="5" ry="3.5" />
        <ellipse className="bear-cheek" cx="174" cy="103" rx="4.5" ry="3" />
        <ellipse className="bear-cheek" cx="214" cy="103" rx="4.5" ry="3" />

        <g className="bear-eyes-closed">
          <path className="bear-line" d="M176 91 q5 4 10 0 M200 91 q5 4 10 0" />
        </g>
        <g className="bear-eyes-half">
          <ellipse className="bear-dark" cx="181" cy="91" rx="3.6" ry="1.6" />
          <ellipse className="bear-dark" cx="205" cy="91" rx="3.6" ry="1.6" />
          <path className="bear-line" d="M176 89.5 h10 M200 89.5 h10" />
        </g>
        <g className="bear-eyes-open">
          <circle className="bear-dark" cx="181" cy="90" r="3.8" />
          <circle className="bear-dark" cx="205" cy="90" r="3.8" />
          <circle className="bear-glint" cx="182.3" cy="88.7" r="1.2" />
          <circle className="bear-glint" cx="206.3" cy="88.7" r="1.2" />
        </g>

        <path className="bear-line bear-mouth-sleep" d="M192 111 q5 3 10 0" />
        <ellipse className="bear-dark bear-mouth-yawn" cx="197" cy="114" rx="4.5" ry="5.5" />
        <path className="bear-line bear-mouth-smile" d="M189 110 q8 7 16 0" />
      </g>

      {/* snoring */}
      <g className="bear-zs">
        <text className="bear-z bear-z1" x="216" y="58">z</text>
        <text className="bear-z bear-z2" x="228" y="44">z</text>
        <text className="bear-z bear-z3" x="242" y="28">Z</text>
      </g>

      {/* alarm clock in front of the bear's face */}
      <g className="bear-clock">
        <path className="bear-clock-ring" d="M228 104 q-6 8 0 16 M268 104 q6 8 0 16" />
        <line className="bear-clock-leg" x1="240" y1="130" x2="236" y2="136" />
        <line className="bear-clock-leg" x1="256" y1="130" x2="260" y2="136" />
        <circle className="bear-clock-bell" cx="238" cy="99" r="6" />
        <circle className="bear-clock-bell" cx="258" cy="99" r="6" />
        <circle className="bear-clock-face" cx="248" cy="115" r="15" />
        <line className="bear-clock-hand" x1="248" y1="115" x2="248" y2="106" />
        <line className="bear-clock-hand" x1="248" y1="115" x2="254" y2="118" />
      </g>
    </svg>
  );
}
