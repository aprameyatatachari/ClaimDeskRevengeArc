import { ROAD_PATH, ROAD_VIEWBOX } from '../night-drive'

/**
 * One car's headlights on the photographed road. White light reads clearly against
 * the red taillight streaks already in the photograph. `useNightDrive` moves it.
 */
export function HeadlightRun() {
  return (
    <svg
      viewBox={`0 0 ${ROAD_VIEWBOX.width} ${ROAD_VIEWBOX.height}`}
      preserveAspectRatio="xMidYMid slice"
      className="headlight-run"
      aria-hidden="true"
    >
      <defs>
        <filter id="headlight-bloom" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <radialGradient id="headlight-pool">
          <stop offset="0" stopColor="#fff4dc" stopOpacity="0.75" />
          <stop offset="0.35" stopColor="#ffd59a" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ffb35c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path className="headlight-route" d={ROAD_PATH} />
      {/* Where the car leaves the frame its lights sweep across the lens. */}
      <ellipse
        className="headlight-flare"
        cx="1100"
        cy="900"
        rx="900"
        ry="520"
        fill="url(#headlight-pool)"
      />
      <path
        className="headlight-tail"
        data-tail="460"
        d={ROAD_PATH}
        stroke="#ffd9a3"
        strokeWidth="22"
        opacity="0.3"
        filter="url(#headlight-bloom)"
      />
      <path
        className="headlight-tail"
        data-tail="260"
        d={ROAD_PATH}
        stroke="#ffe9c6"
        strokeWidth="6"
        opacity="0.55"
      />
      <path
        className="headlight-tail"
        data-tail="120"
        d={ROAD_PATH}
        stroke="#fffaf0"
        strokeWidth="3"
      />
      <g className="headlight-head">
        <g className="headlight-scale">
          <circle r="90" fill="url(#headlight-pool)" />
          <circle r="16" fill="#fff3d6" filter="url(#headlight-bloom)" />
          <circle cx="-5" r="3.2" fill="#fff" />
          <circle cx="5" r="3.2" fill="#fff" />
        </g>
      </g>
    </svg>
  )
}
