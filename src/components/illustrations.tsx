import type { ReactNode } from 'react';

/* Ilustraciones vectoriales de Huellitas (estilo plano, paleta oliva). Son decorativas: llevan aria-hidden. */
const C = { dark: '#26391A', olive: '#3F5B2A', mid: '#5B7A33', light: '#7E9A45', sage: '#E4ECD3', sage50: '#F3F6EC', line: '#C5D4A8', skin: '#F0C8A4' };

/** Mini código QR para la chapita. */
function TagQr({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x - 8 * s} ${y - 8 * s}) scale(${s})`} fill={C.dark}>
      <rect width="6" height="6" rx="1" /><rect x="10" width="6" height="6" rx="1" /><rect y="10" width="6" height="6" rx="1" />
      <rect x="2" y="2" width="2" height="2" fill={C.sage} /><rect x="12" y="2" width="2" height="2" fill={C.sage} /><rect x="2" y="12" width="2" height="2" fill={C.sage} />
      <rect x="10" y="10" width="3" height="3" /><rect x="13" y="13" width="3" height="3" /><rect x="8" y="8" width="2" height="2" />
    </g>
  );
}

function Collar({ y, tagY }: { y: number; tagY: number }) {
  return (
    <>
      <path d={`M54 ${y} Q100 ${y + 18} 146 ${y} L150 ${y + 14} Q100 ${y + 34} 50 ${y + 14}Z`} fill={C.olive} />
      <path d={`M60 ${y + 11} Q100 ${y + 27} 140 ${y + 11}`} stroke={C.light} strokeWidth="1.6" strokeDasharray="3 4" fill="none" />
      <line x1="100" y1={y + 22} x2="100" y2={tagY - 15} stroke={C.dark} strokeWidth="3" strokeLinecap="round" />
      <circle cx="100" cy={tagY} r="17" fill={C.sage} stroke={C.dark} strokeWidth="3" />
      <TagQr x={100} y={tagY} s={1.15} />
    </>
  );
}

/** Cara de perro. tag = con collar y chapita QR. */
export function DogFace({ tag = true }: { tag?: boolean }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <path d="M44 150 Q100 134 156 150 L168 200 H32Z" fill="#D9A066" />
      <path d="M40 58 C12 62 6 118 22 144 C34 162 58 146 62 120 C66 96 62 60 40 58Z" fill="#9A5B2B" />
      <path d="M160 58 C188 62 194 118 178 144 C166 162 142 146 138 120 C134 96 138 60 160 58Z" fill="#9A5B2B" />
      <ellipse cx="100" cy="92" rx="56" ry="58" fill="#D9A066" />
      <path d="M100 38 C84 62 82 86 90 108 L110 108 C118 86 116 62 100 38Z" fill="#FAF3E6" />
      <ellipse cx="100" cy="119" rx="31" ry="25" fill="#FAF3E6" />
      <circle cx="75" cy="88" r="7.5" fill={C.dark} /><circle cx="125" cy="88" r="7.5" fill={C.dark} />
      <circle cx="77.4" cy="85.4" r="2.5" fill="#fff" /><circle cx="127.4" cy="85.4" r="2.5" fill="#fff" />
      <path d="M88 108 Q100 101 112 108 Q109 121 100 122 Q91 121 88 108Z" fill={C.dark} />
      <path d="M100 122 V130 M100 130 Q92 139 83 133 M100 130 Q108 139 117 133" stroke={C.dark} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M93 135 Q100 153 107 135Z" fill="#E88C94" />
      {tag && <Collar y={152} tagY={184} />}
    </svg>
  );
}

/** Cara de gato. */
export function CatFace({ tag = true }: { tag?: boolean }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <path d="M46 150 Q100 132 154 150 L166 200 H34Z" fill="#E8A25A" />
      <path d="M42 74 L50 16 L94 48Z" fill="#E8A25A" /><path d="M158 74 L150 16 L106 48Z" fill="#E8A25A" />
      <path d="M53 58 L57 33 L79 48Z" fill="#F0A5A5" /><path d="M147 58 L143 33 L121 48Z" fill="#F0A5A5" />
      <ellipse cx="100" cy="97" rx="62" ry="54" fill="#E8A25A" />
      <g stroke="#C77D2E" strokeWidth="5" strokeLinecap="round"><path d="M100 46 V63" /><path d="M85 49 L88 64" /><path d="M115 49 L112 64" /></g>
      <ellipse cx="100" cy="116" rx="27" ry="19" fill="#FFF7EC" />
      <ellipse cx="72" cy="92" rx="9.5" ry="11.5" fill="#8FC06A" /><ellipse cx="128" cy="92" rx="9.5" ry="11.5" fill="#8FC06A" />
      <ellipse cx="72" cy="92" rx="3" ry="8" fill={C.dark} /><ellipse cx="128" cy="92" rx="3" ry="8" fill={C.dark} />
      <path d="M93 105 H107 L100 113Z" fill="#E88C94" />
      <path d="M100 113 V119 M100 119 Q92 126 85 121 M100 119 Q108 126 115 121" stroke={C.dark} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <g stroke="#FFF7EC" strokeWidth="2" strokeLinecap="round"><path d="M70 113 L32 106" /><path d="M70 119 L32 124" /><path d="M130 113 L168 106" /><path d="M130 119 L168 124" /></g>
      {tag && <Collar y={152} tagY={184} />}
    </svg>
  );
}

/** Reemplazo de foto cuando una mascota no tiene: perro o gato según la especie, o una huella. */
export function SpeciesArt({ species }: { species?: string }) {
  const s = (species ?? '').toLowerCase();
  if (s === 'perro') return <DogFace tag={false} />;
  if (s === 'gato') return <CatFace tag={false} />;
  return null;
}

/* ---------- "Cómo funciona": tres ilustraciones (240 × 150) ---------- */
const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 240 150" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">{children}</svg>
);

/** 1. Registrá su ficha: una mano sostiene el celular con el formulario. */
export function HowRegister() {
  return (
    <Svg>
      <circle cx="40" cy="40" r="14" fill={C.sage} opacity=".7" /><circle cx="206" cy="112" r="10" fill={C.sage} opacity=".7" />
      <rect x="82" y="10" width="76" height="134" rx="13" fill={C.dark} />
      <rect x="87" y="17" width="66" height="120" rx="8" fill="#fff" />
      <path d="M87 25 a8 8 0 0 1 8 -8 h50 a8 8 0 0 1 8 8 v8 h-66z" fill={C.mid} />
      <circle cx="120" cy="50" r="10" fill={C.sage} /><g fill={C.mid}><circle cx="116" cy="48" r="1.8" /><circle cx="120" cy="45.5" r="1.8" /><circle cx="124" cy="48" r="1.8" /><ellipse cx="120" cy="52.5" rx="3.6" ry="2.6" /></g>
      {[68, 80, 92].map((y) => <rect key={y} x="97" y={y} width="46" height="8" rx="4" fill={C.sage50} stroke={C.line} />)}
      <rect x="97" y="108" width="46" height="13" rx="6.5" fill={C.mid} />
      <path d="M62 150 C60 120 74 104 94 104 L146 104 C164 104 176 118 176 136 L176 150Z" fill={C.skin} />
      <path d="M72 124 C62 112 64 94 77 91 C87 89 93 98 92 108 L92 124Z" fill={C.skin} />
      <rect x="150" y="88" width="22" height="15" rx="7.5" fill={C.skin} /><rect x="152" y="104" width="22" height="15" rx="7.5" fill={C.skin} />
    </Svg>
  );
}

/** 2. Obtené su QR: collar con chapita. */
export function HowTag() {
  return (
    <Svg>
      <circle cx="30" cy="110" r="12" fill={C.sage} opacity=".7" /><circle cx="210" cy="36" r="9" fill={C.sage} opacity=".7" />
      <ellipse cx="120" cy="46" rx="80" ry="30" fill="none" stroke={C.mid} strokeWidth="14" />
      <ellipse cx="120" cy="46" rx="80" ry="30" fill="none" stroke={C.sage} strokeWidth="2" strokeDasharray="4 7" />
      <rect x="32" y="34" width="22" height="24" rx="5" fill="#fff" stroke={C.dark} strokeWidth="4" />
      <rect x="40" y="42" width="6" height="8" rx="2" fill={C.dark} />
      <circle cx="120" cy="80" r="6" fill="none" stroke={C.dark} strokeWidth="3.5" />
      <circle cx="120" cy="112" r="31" fill={C.sage} stroke={C.dark} strokeWidth="4.5" />
      <TagQr x={120} y={112} s={2.1} />
    </Svg>
  );
}

/** 3. Facilitá el contacto: se escanea el QR y aparece la ficha. */
export function HowScan() {
  return (
    <Svg>
      <g transform="rotate(-8 80 80)">
        <rect x="44" y="20" width="68" height="116" rx="12" fill={C.dark} />
        <rect x="49" y="27" width="58" height="102" rx="8" fill={C.olive} />
        <g stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round"><path d="M60 56 v-8 h8" /><path d="M88 48 h8 v8" /><path d="M60 84 v8 h8" /><path d="M96 84 v8 h-8" /></g>
        <TagQr x={78} y={70} s={1.5} />
      </g>
      <g transform="rotate(7 164 80)">
        <rect x="130" y="20" width="68" height="116" rx="12" fill={C.dark} />
        <rect x="135" y="27" width="58" height="102" rx="8" fill="#fff" />
        <circle cx="164" cy="50" r="12" fill={C.sage} /><g fill={C.mid}><circle cx="160" cy="48" r="2" /><circle cx="164" cy="45" r="2" /><circle cx="168" cy="48" r="2" /><ellipse cx="164" cy="53" rx="4.2" ry="3" /></g>
        <rect x="146" y="68" width="36" height="6" rx="3" fill={C.sage} /><rect x="150" y="79" width="28" height="5" rx="2.5" fill={C.sage50} stroke={C.line} />
        <rect x="143" y="94" width="42" height="12" rx="6" fill={C.olive} /><rect x="143" y="110" width="42" height="12" rx="6" fill={C.mid} />
      </g>
      <g stroke={C.light} strokeWidth="3" strokeLinecap="round" fill="none"><path d="M112 70 q8 -6 16 0" /><path d="M110 80 q10 -9 20 0" opacity=".6" /></g>
    </Svg>
  );
}
