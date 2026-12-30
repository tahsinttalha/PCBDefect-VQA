import type { GridCell, SourceDomain } from "./taxonomy";

const CELL_COORDS: Record<GridCell, { col: number; row: number }> = {
  "top-left": { col: 0, row: 0 },
  "top-middle": { col: 1, row: 0 },
  "top-right": { col: 2, row: 0 },
  "centre-left": { col: 0, row: 1 },
  "centre": { col: 1, row: 1 },
  "centre-right": { col: 2, row: 1 },
  "bottom-left": { col: 0, row: 2 },
  "bottom-middle": { col: 1, row: 2 },
  "bottom-right": { col: 2, row: 2 },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generatePcbSvgDataUri(
  domain: SourceDomain,
  seed: number,
  activeCells: readonly GridCell[],
  defectHint?: string
): string {
  const rng = mulberry32(seed);
  const w = 360;
  const h = 360;
  const cw = w / 3;
  const ch = h / 3;

  const isClean = !defectHint || defectHint === "clean";
  let bg = "";
  let details = "";
  let defectMarks = "";

  if (domain === "PKU-Market-PCB") {
    bg = `<rect width="${w}" height="${h}" fill="#1E4D36"/>
          <rect width="${w}" height="${h}" fill="url(#pkuGrid)" opacity="0.24"/>`;
    // Copper traces & pads
    for (let i = 0; i < 16; i++) {
      const y = 18 + i * 21 + (rng() * 4 - 2);
      const x1 = 12 + rng() * 25;
      const x2 = 160 + rng() * 185;
      const bendX = (x1 + x2) * 0.5 + (rng() * 40 - 20);
      details += `<polyline points="${x1.toFixed(1)},${y.toFixed(1)} ${bendX.toFixed(1)},${y.toFixed(1)} ${(bendX + 12).toFixed(1)},${(y + 10).toFixed(1)} ${x2.toFixed(1)},${(y + 10).toFixed(1)}" fill="none" stroke="#6FA978" stroke-width="2.1" opacity="0.88"/>`;
    }
    for (let i = 0; i < 20; i++) {
      const px = 26 + rng() * (w - 52);
      const py = 26 + rng() * (h - 52);
      details += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="#C9A25B" stroke="#7E6131" stroke-width="1"/>
                  <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="1.9" fill="#132B1E"/>`;
    }
    details += `<rect x="132" y="132" width="96" height="96" rx="4" fill="#163827" stroke="#85B88E" stroke-width="1.5"/>`;
  } else if (domain === "Amazon-VisA") {
    bg = `<rect width="${w}" height="${h}" fill="#172A2B"/>
          <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="8" fill="#1C3637" stroke="#2D5A5B" stroke-width="2"/>`;
    // Gold silkscreen border & ICs
    details += `<rect x="52" y="54" width="88" height="88" rx="4" fill="#1F242B" stroke="#9AA5B1" stroke-width="1"/>
                <rect x="208" y="66" width="98" height="58" rx="3" fill="#232830" stroke="#9AA5B1" stroke-width="1"/>
                <rect x="64" y="218" width="66" height="86" rx="3" fill="#1F242B" stroke="#9AA5B1" stroke-width="1"/>
                <rect x="176" y="182" width="122" height="110" rx="5" fill="#1E2329" stroke="#C5A96C" stroke-width="1.2"/>`;
    // Pins around main IC
    for (let k = 0; k < 8; k++) {
      const off = 64 + k * 9.5;
      details += `<line x1="${off}" y1="45" x2="${off}" y2="54" stroke="#D1C29B" stroke-width="2.2"/>
                  <line x1="${off}" y1="142" x2="${off}" y2="151" stroke="#D1C29B" stroke-width="2.2"/>`;
    }
    // SMD capacitors/resistors
    for (let i = 0; i < 24; i++) {
      const cx = 30 + rng() * (w - 60);
      const cy = 30 + rng() * (h - 60);
      const fill = i % 3 === 0 ? "#B38A57" : i % 3 === 1 ? "#333A42" : "#7F8A96";
      details += `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="12" height="6" rx="1" fill="${fill}" opacity="0.9"/>`;
    }
  } else if (domain === "SolDef_AI") {
    bg = `<radialGradient id="solderGlow" cx="50%" cy="46%" r="60%">
            <stop offset="0%" stop-color="#3B424C"/>
            <stop offset="100%" stop-color="#191D23"/>
          </radialGradient>
          <rect width="${w}" height="${h}" fill="url(#solderGlow)"/>`;
    // Macro solder-joint pads in perspective row
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const cx = 78 + col * 102;
        const cy = 115 + row * 130;
        details += `<ellipse cx="${cx}" cy="${cy}" rx="34" ry="26" fill="#7D8793" opacity="0.88"/>
                    <ellipse cx="${cx - 4}" cy="${cy - 4}" rx="20" ry="13" fill="#CFD6DE" opacity="0.62"/>
                    <rect x="${cx - 10}" y="${cy - 18}" width="20" height="24" rx="3" fill="#464D57" stroke="#A6B0BC" stroke-width="1"/>`;
      }
    }
  } else {
    // DeepPCB monochrome linear scan
    bg = `<rect width="${w}" height="${h}" fill="#E6E7E9"/>`;
    for (let i = 0; i < 14; i++) {
      const y = 24 + i * 24;
      const mid = 100 + rng() * 140;
      details += `<polyline points="14,${y} ${mid.toFixed(1)},${y} ${(mid + 18).toFixed(1)},${y + 12} 346,${y + 12}" fill="none" stroke="#2D3137" stroke-width="5.2"/>`;
    }
    for (let i = 0; i < 12; i++) {
      const px = 40 + rng() * 280;
      const py = 40 + rng() * 280;
      details += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="8" fill="#2D3137"/>
                  <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" fill="#E6E7E9"/>`;
    }
  }

  if (!isClean) {
    activeCells.forEach((cell) => {
      const pos = CELL_COORDS[cell];
      const cx = pos.col * cw + cw * 0.5;
      const cy = pos.row * ch + ch * 0.5;
      const accent = domain === "DeepPCB" ? "#B42318" : "#F59E0B";
      const inner = domain === "DeepPCB" ? "#DC2626" : "#FEF3C7";
      defectMarks += `<circle cx="${cx}" cy="${cy}" r="18" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.8" stroke-dasharray="4 3"/>
                      <circle cx="${cx}" cy="${cy}" r="4.5" fill="${inner}" stroke="${accent}" stroke-width="1.5"/>`;
    });
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <pattern id="pkuGrid" width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#85C191" stroke-width="0.6"/>
      </pattern>
    </defs>
    ${bg}
    ${details}
    ${defectMarks}
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
