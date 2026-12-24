/** Etched directly on the water layer, behind the actual game pieces. */
export function SeaChart() {
  return (
    <div className="mn-chart" aria-hidden="true">
      <svg className="mn-windrose" viewBox="-120 -120 240 240" fill="none">
        <circle r="93" />
        <circle r="99" strokeWidth="2" strokeDasharray="1 4.18" />
        <circle r="104" />
        <circle r="64" strokeDasharray="2 6" />
        {Array.from({ length: 8 }, (_, i) => (
          <g
            key={i}
            transform={
              'rotate(' + i * 45 + ') scale(' + (i % 2 ? 0.67 : 1) + ')'
            }
          >
            <path d="M-12 -26 0 -116 12 -26 0 0Z" />
            <path d="M0 0 0 -116 12 -26Z" fill="currentColor" />
          </g>
        ))}
        <circle r="14" />
        <circle r="5" fill="currentColor" />
      </svg>
      {[1, 2].map((row) => (
        <div className="mn-float-line" key={row}>
          <svg viewBox="0 0 800 20" preserveAspectRatio="none">
            <path
              d="M0 10Q50 3 100 10T200 10T300 10T400 10T500 10T600 10T700 10T800 10"
              fill="none"
              stroke="#f3edc281"
              strokeWidth="1.2"
              strokeDasharray="6 5"
            />
          </svg>
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} />
          ))}
        </div>
      ))}
    </div>
  );
}
