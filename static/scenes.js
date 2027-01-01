"use strict";
// ── Home buttons: a small illustrated scene for each section ────────────────
// Drawn on a 240 × 180 canvas in the same flat style as the containers in
// jars.js. The bottom ~50 units sit behind the caption, so keep them plain.

// A container from jars.js standing at (x, base), ``h`` units tall.
function sceneJar(kind, x, base, h, level, color) {
  const scale = h / jarH(kind);
  return `<g transform="translate(${x} ${base - h})" style="--jar-fill:${color}">${jarSvg(kind, { level, scale })}</g>`;
}
const sceneCan = (x, base, w, h, color) => `
  <rect x="${x}" y="${base - h}" width="${w}" height="${h}" rx="2" fill="#c3cad1"/>
  <rect x="${x}" y="${base - h + 4}" width="${w}" height="${h - 8}" fill="${color}"/>
  <ellipse cx="${x + w / 2}" cy="${base - h / 2}" rx="${w * .3}" ry="${h * .2}" fill="#fff" opacity=".85"/>
  <rect x="${x + 2}" y="${base - h + 1}" width="2.5" height="${h - 2}" fill="#fff" opacity=".3"/>`;

const SCENES = {
  kitchen: () => `
    <defs>
      <pattern id="scTile" width="24" height="14" patternUnits="userSpaceOnUse"><rect width="24" height="14" fill="#4f9a78"/>
        <rect x=".6" y=".6" width="22.8" height="12.8" rx="1" fill="#67b18d"/><rect x="1.5" y="1.4" width="21" height="2" rx="1" fill="#fff" opacity=".13"/></pattern>
      <linearGradient id="scHood" x1="0" x2="1"><stop offset="0" stop-color="#eef1f4"/><stop offset=".5" stop-color="#b4bcc5"/><stop offset="1" stop-color="#dfe3e7"/></linearGradient>
    </defs>
    <rect width="240" height="180" fill="url(#scTile)"/>
    <path d="M96,0 H144 V20 L172,42 V50 H68 V42 L96,20 Z" fill="url(#scHood)" stroke="#7d8791" stroke-width=".8"/>
    <rect x="68" y="43" width="104" height="7" fill="#99a3ad"/>
    <path d="M80,50 H160 L176,118 H64 Z" fill="#fff3c4" opacity=".16"/>
    <!-- utensil rail -->
    <rect x="8" y="26" width="50" height="3" rx="1.5" fill="#3b4048"/>
    <g stroke-linecap="round" fill="none">
      <path d="M17,28 V56" stroke="#b9803f" stroke-width="3"/><ellipse cx="17" cy="63" rx="5" ry="7.5" fill="#c9914f"/>
      <path d="M33,28 V52" stroke="#d5dade" stroke-width="2.4"/><rect x="27.5" y="52" width="11" height="17" rx="2" fill="#d5dade"/>
      <path d="M31,55 V66 M33,55 V66 M35,55 V66" stroke="#67b18d" stroke-width="1"/>
      <path d="M49,28 V48" stroke="#d5dade" stroke-width="2.4"/><path d="M49,47 C41,55 43,70 49,70 C55,70 57,55 49,47 M49,47 V70" stroke="#d5dade" stroke-width="1.4"/>
    </g>
    <!-- spice shelf -->
    <g transform="translate(0 13)">
    ${sceneJar("Spice Jar", 184, 60, 45, 8, "#b5361f")}${sceneJar("Spice Jar", 200, 60, 45, 6, "#d9a02b")}${sceneJar("Spice Jar", 216, 60, 45, 9, "#5c8a2f")}
    <rect x="180" y="60" width="54" height="5" rx="1" fill="#8a5a33"/><rect x="180" y="63.5" width="54" height="1.5" fill="#5e3b1f"/></g>
    <!-- counter and stove -->
    <rect y="118" width="240" height="8" fill="#e9dfcd"/><rect y="124" width="240" height="2" fill="#bdae94"/>
    <rect y="126" width="240" height="54" fill="#2f6b4f"/>
    <rect x="62" y="115" width="116" height="65" rx="2" fill="#343941"/><rect x="62" y="115" width="116" height="4" fill="#1f2328"/>
    ${[76, 92, 148, 164].map(x => `<circle cx="${x}" cy="126" r="3.4" fill="#d5dade"/><path d="M${x},123.4 V126" stroke="#343941" stroke-width="1"/>`).join("")}
    <!-- pot -->
    <g class="sc-steam" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".5">
      <path d="M84,72 q-5,-6 0,-11 t0,-11"/><path d="M95,70 q-5,-6 0,-11 t0,-11"/></g>
    <rect x="69" y="87" width="42" height="28" rx="4" fill="#d8443c"/><rect x="72" y="89" width="4" height="23" rx="2" fill="#fff" opacity=".3"/>
    <path d="M69,94 h-6 v6 h6 M111,94 h6 v6 h-6" fill="none" stroke="#a32d27" stroke-width="3"/>
    <path d="M67,87 Q90,74 113,87 Z" fill="#e8655d"/><rect x="66" y="85.5" width="48" height="3.4" rx="1.7" fill="#a32d27"/><circle cx="90" cy="78.5" r="3.4" fill="#3b4048"/>
    <!-- frying pan and egg -->
    <rect x="164" y="104" width="38" height="4.4" rx="2.2" fill="#6b4526"/>
    <path d="M122,103 H167 L162,115 H127 Z" fill="#22262b"/><rect x="120" y="101.5" width="49" height="3" rx="1.5" fill="#4b525b"/>
    <path d="M130,102 C131,97 138,99 143,96.500 C150,95 158,98 159,102 Z" fill="#fff"/><ellipse cx="145" cy="97" rx="6" ry="4" fill="#f9b81f"/><ellipse cx="143.500" cy="95.600" rx="2" ry="1" fill="#fff" opacity=".7"/>
    <!-- chopping board -->
    <rect x="8" y="112" width="46" height="6" rx="2" fill="#c08a4e"/>
    <circle cx="20" cy="103" r="9" fill="#e04a35"/><path d="M20,95 l-4,-2 M20,95 l4,-2 M20,95 v-4" stroke="#3f7d2c" stroke-width="2" stroke-linecap="round"/><circle cx="17" cy="100" r="2" fill="#fff" opacity=".4"/>
    <path d="M32,112 C30,102 38,96 42,96 C46,96 52,102 50,112 Z" fill="#f3ead6"/><path d="M41,96 V88" stroke="#d9c9a5" stroke-width="3" stroke-linecap="round"/><path d="M41,97 V111 M37,99 Q34,105 36,111 M45,99 Q48,105 46,111" fill="none" stroke="#d3c4a4" stroke-width="1"/>
    <!-- plant -->
    <path d="M205,103 h22 l-3,15 h-16 Z" fill="#c8693a"/><rect x="203" y="100" width="26" height="5" rx="1.500" fill="#dd7d4b"/>
    <g fill="#2f7a35"><ellipse cx="207" cy="92" rx="5" ry="9" transform="rotate(-35 207 92)"/><ellipse cx="225" cy="92" rx="5" ry="9" transform="rotate(35 225 92)"/></g>
    <g fill="#4aa345"><ellipse cx="216" cy="86" rx="5.500" ry="11"/><ellipse cx="211" cy="95" rx="4" ry="7" transform="rotate(-20 211 95)"/><ellipse cx="221" cy="95" rx="4" ry="7" transform="rotate(20 221 95)"/></g>`,

  pantry: () => `
    <defs>
      <linearGradient id="scWood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6d4424"/><stop offset="1" stop-color="#4a2c15"/></linearGradient>
      <linearGradient id="scPlank" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c98d55"/><stop offset="1" stop-color="#85532b"/></linearGradient>
    </defs>
    <rect width="240" height="180" fill="url(#scWood)"/>
    <path d="M40,0 V180 M80,0 V180 M120,0 V180 M160,0 V180 M200,0 V180" stroke="#3a210f" stroke-width="1.4" opacity=".6"/>
    <rect y="62" width="240" height="9" fill="#000" opacity=".25"/><rect y="133" width="240" height="9" fill="#000" opacity=".25"/>
    <!-- top shelf -->
    ${sceneJar("Large Mason Jar", 12, 57, 48, 9, "#e3c78d")}${sceneJar("Large Mason Jar", 40, 57, 48, 6, "#a8482c")}
    ${sceneCan(74, 57, 21, 28, "#c43c35")}${sceneCan(97, 57, 21, 28, "#3f8a4f")}${sceneCan(85.5, 29, 21, 24, "#e0a526")}
    <g transform="translate(126 8)"><rect width="29" height="49" rx="1.500" fill="#f2b632"/><rect x="25" width="4" height="49" fill="#cf9116"/><rect x="3" y="6" width="19" height="9" rx="2" fill="#c43c35"/>
      <path d="M4,29 H21 Q20,41 12.500,41 Q5,41 4,29 Z" fill="#fff"/><g fill="#b9803f"><circle cx="8" cy="28" r="2.600"/><circle cx="13" cy="27" r="2.600"/><circle cx="17.500" cy="28" r="2.600"/></g></g>
    ${sceneJar("Halvtom Bottle", 163, 57, 48, 8, "#b8862b")}
    <!-- bottom shelf -->
    ${sceneJar("LocknLock 7L", 10, 128, 52, 7, "#f3ead6")}
    <g transform="translate(62 82)"><path d="M3,8 Q-1,28 2,44 Q2,46 5,46 H35 Q38,46 38,44 Q41,28 37,8 Z" fill="#d9c08f"/><path d="M4,9 L1,1 Q20,6 39,1 L36,9 Q20,13 4,9 Z" fill="#c4a76f"/>
      <rect x="9" y="19" width="22" height="16" rx="2" fill="#fbf4df"/><path d="M20,33 V22 M20,26 l-4,-3 M20,26 l4,-3 M20,30 l-4,-3 M20,30 l4,-3" stroke="#a87a35" stroke-width="1.500" stroke-linecap="round" fill="none"/></g>
    ${sceneJar("Rubbermaid 5.4L", 108, 128, 52, 6, "#d8a04c")}
    <g transform="translate(153 100)"><g fill="#c98d3f"><circle cx="12" cy="1" r="8"/><circle cx="50" cy="2" r="8"/></g><circle cx="26" cy="-3" r="9" fill="#d8443c"/><circle cx="40" cy="-1" r="8.500" fill="#7fae3c"/><circle cx="23" cy="-6" r="2" fill="#fff" opacity=".4"/>
      <path d="M0,2 H64 L59,28 H5 Z" fill="#b57f45"/><path d="M1,8 H63 M2,14 H62 M3.500,20 H60.500" stroke="#8a5a2b" stroke-width="1.500"/><path d="M12,3 l2,25 M24,3 l1,25 M36,3 v25 M48,3 l-2,25" stroke="#8a5a2b" stroke-width="1"/><rect x="-2" y="0" width="68" height="5" rx="2.500" fill="#cf9a5c"/></g>
    <!-- string of garlic and the light -->
    <g transform="translate(212 0)"><path d="M8,0 V14" stroke="#d9c08f" stroke-width="2"/><g fill="#f5efe2" stroke="#d3c7ae" stroke-width=".7"><circle cx="4" cy="17" r="6"/><circle cx="13" cy="20" r="6"/><circle cx="5" cy="28" r="6"/><circle cx="13" cy="32" r="6"/><circle cx="8" cy="41" r="6"/></g></g>
    <rect y="57" width="240" height="6" fill="url(#scPlank)"/><rect y="128" width="240" height="6" fill="url(#scPlank)"/>`,

  grocery: () => `
    <defs><linearGradient id="scSky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6fb1ec"/><stop offset="1" stop-color="#2f6fb5"/></linearGradient>
      <linearGradient id="scBag" x1="0" x2="1"><stop offset="0" stop-color="#d2a56d"/><stop offset=".7" stop-color="#c2935a"/><stop offset="1" stop-color="#a67a45"/></linearGradient></defs>
    <rect width="240" height="180" fill="url(#scSky)"/>
    <circle cx="82" cy="70" r="72" fill="#fff" opacity=".09"/><circle cx="82" cy="70" r="50" fill="#fff" opacity=".08"/>
    <rect y="136" width="240" height="44" fill="#1f4f86"/>
    <!-- things poking out of the bag -->
    <g transform="rotate(-14 50 50)"><rect x="40" y="6" width="17" height="80" rx="8.500" fill="#d9963f"/><path d="M43,20 l11,-5 M43,33 l11,-5 M43,46 l11,-5" stroke="#f6d9a0" stroke-width="3" stroke-linecap="round"/></g>
    <g transform="translate(62 14)"><path d="M4,14 L15,0 L26,14 V62 H4 Z" fill="#fff"/><path d="M15,0 L26,14 H32 L22,0 Z" fill="#d5e3ef"/><rect x="26" y="14" width="6" height="48" fill="#c5d7e6"/><rect x="4" y="24" width="22" height="14" fill="#4a90d9"/><rect x="11" y="-4" width="12" height="5" rx="1" fill="#e04a35"/></g>
    <g fill="#3f8a3a"><ellipse cx="104" cy="42" rx="8" ry="19" transform="rotate(10 104 42)"/><ellipse cx="117" cy="46" rx="8" ry="18" transform="rotate(34 117 46)"/></g><ellipse cx="110" cy="48" rx="7" ry="18" transform="rotate(20 110 48)" fill="#62b050"/>
    <circle cx="98" cy="63" r="11" fill="#e04a35"/><circle cx="94" cy="59" r="2.600" fill="#fff" opacity=".5"/><path d="M98,53 q1,-5 4,-6" stroke="#5b3a1c" stroke-width="2" fill="none"/>
    <circle cx="44" cy="64" r="10" fill="#f19a2a"/>
    <!-- bag -->
    <path d="M32,66 l7,-4 7,4 7,-4 7,4 7,-4 7,4 7,-4 7,4 7,-4 7,4 7,-4 7,4 7,-3 L119,142 H37 Z" fill="url(#scBag)"/>
    <path d="M110,64 L119,142 H107 Z" fill="#000" opacity=".1"/>
    <path d="M78,92 c-7,-9 -19,-1 -13,9 c3,5 9,9 13,13 c4,-4 10,-8 13,-13 c6,-10 -6,-18 -13,-9 Z" fill="#a8743a" opacity=".75"/>
    <!-- the list -->
    <g transform="rotate(5 180 74)"><rect x="142" y="20" width="76" height="112" rx="3" fill="#000" opacity=".2"/><rect x="139" y="16" width="76" height="112" rx="3" fill="#fffbee"/>
      <rect x="139" y="16" width="76" height="15" rx="3" fill="#e04a35"/>${[149, 161, 173, 185, 197, 207].map(x => `<rect x="${x - 1}" y="11" width="2.600" height="10" rx="1.300" fill="#d5dade"/>`).join("")}
      ${[[44, 34, 1], [59, 42, 1], [74, 28, 1], [89, 38, 0], [104, 32, 0]].map(([y, w, on]) => `
        <rect x="147" y="${y - 5}" width="9" height="9" rx="2" fill="${on ? "#43a047" : "#fff"}" stroke="${on ? "#2e7d32" : "#98a2ad"}" stroke-width="1"/>
        ${on ? `<path d="M149,${y - .5} l2,2.200 l4,-4.700" stroke="#fff" stroke-width="1.600" fill="none" stroke-linecap="round"/>` : ""}
        <rect x="162" y="${y - 2.500}" width="${w}" height="4" rx="2" fill="${on ? "#c9c3b2" : "#5f6872"}"/>`).join("")}</g>
    <g transform="rotate(38 216 108)"><rect x="211" y="70" width="9" height="52" fill="#f5c518"/><rect x="214" y="70" width="3" height="52" fill="#fff" opacity=".3"/><path d="M211,122 h9 l-4.500,11 Z" fill="#f0d9b0"/><path d="M214,129.500 h3 l-1.500,3.500 Z" fill="#2a2320"/><rect x="211" y="63" width="9" height="8" rx="2" fill="#e58a9b"/></g>`,

  recipes: () => `
    <defs><linearGradient id="scPink" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d9669a"/><stop offset="1" stop-color="#a8376f"/></linearGradient>
      <pattern id="scDots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2" fill="#fff" opacity=".13"/><circle cx="15" cy="15" r="2" fill="#fff" opacity=".13"/></pattern></defs>
    <rect width="240" height="180" fill="url(#scPink)"/><rect width="240" height="180" fill="url(#scDots)"/>
    <rect y="122" width="240" height="58" fill="#7a4a2a"/><rect y="122" width="240" height="5" fill="#a56b40"/>
    <!-- book -->
    <path d="M52,30 Q50,26 56,26 H184 Q190,26 188,30 L198,124 Q198,130 192,130 H48 Q42,130 42,124 Z" fill="#6d1c3f"/>
    <path d="M120,34 C104,24 76,24 58,29 L49,122 C72,116 102,116 120,126 Z" fill="#fffaf0"/>
    <path d="M120,34 C136,24 164,24 182,29 L191,122 C168,116 138,116 120,126 Z" fill="#fff4e0"/>
    <path d="M120,34 V126" stroke="#cdbb9b" stroke-width="1.500"/><path d="M120,34 C114,30 108,28.500 103,28 L101,117.500 C109,119 115,122 120,126 Z" fill="#000" opacity=".05"/>
    <!-- left page: the dish -->
    <ellipse cx="85" cy="66" rx="27" ry="24" fill="#d8e6ee"/><ellipse cx="85" cy="65" rx="26" ry="23" fill="#fff"/><ellipse cx="85" cy="65" rx="18.500" ry="16" fill="#eec25c"/>
    <g fill="none" stroke="#d39a2f" stroke-width="1.600" stroke-linecap="round"><path d="M71,62 q7,-9 15,-3 t13,1"/><path d="M71,68 q8,7 15,0 t13,2"/><path d="M76,75 q8,5 17,-1"/><path d="M76,55 q9,-5 17,0"/></g>
    <path d="M76,64 q2,-9 10,-8 q9,1 8,8 q-2,7 -9,7 q-8,0 -9,-7 Z" fill="#d8443c"/><circle cx="82" cy="63" r="3.600" fill="#8e4a26"/><circle cx="89" cy="65" r="3.600" fill="#8e4a26"/><path d="M85,58 q-1,-6 5,-6 q1,5 -5,6 Z" fill="#4aa345"/>
    <rect x="62" y="98" width="42" height="4" rx="2" fill="#c0407a"/><rect x="66" y="106" width="32" height="3" rx="1.500" fill="#cdbb9b"/>
    <!-- right page: the recipe -->
    <rect x="133" y="38" width="38" height="5" rx="2.500" fill="#c0407a"/>
    ${[52, 60, 68].map((y, i) => `<circle cx="135.500" cy="${y}" r="1.800" fill="#c0407a"/><rect x="141" y="${y - 1.500}" width="${[34, 27, 31][i]}" height="3" rx="1.500" fill="#b8a786"/>`).join("")}
    ${[80, 87, 94, 101].map((y, i) => `<rect x="133" y="${y}" width="${[46, 43, 47, 28][i]}" height="3" rx="1.500" fill="#cdbb9b"/>`).join("")}
    <path d="M160,26 h9 v27 l-4.500,-5 l-4.500,5 Z" fill="#f5c518"/>
    <!-- whisk, rolling pin -->
    <g transform="rotate(16 22 70)"><rect x="18" y="66" width="7" height="50" rx="3.500" fill="#b9803f"/><g fill="none" stroke="#e4e8eb" stroke-width="1.700"><path d="M21.500,67 C5,50 8,22 21.500,22 C35,22 38,50 21.500,67"/><path d="M21.500,67 C14,50 15,22 21.500,22 C28,22 29,50 21.500,67"/></g></g>
    <g transform="rotate(-76 216 80)"><rect x="182" y="73" width="68" height="15" rx="5" fill="#d9a566"/><rect x="184" y="75" width="64" height="3" rx="1.500" fill="#fff" opacity=".3"/><rect x="170" y="77" width="13" height="7" rx="3.500" fill="#a8703a"/><rect x="249" y="77" width="13" height="7" rx="3.500" fill="#a8703a"/></g>`,
};

// Drawn twice as wide; only the middle 240 is shown.
SCENES.plan = () => {
  const food = [
    (x, y) => `<circle cx="${x}" cy="${y}" r="6.500" fill="#fff"/><circle cx="${x}" cy="${y}" r="3" fill="#f9b81f"/>`,
    (x, y) => `<path d="M${x - 7},${y - 1} h14 q-1,7 -7,7 q-6,0 -7,-7 Z" fill="#4a90d9"/><g fill="#62b050"><circle cx="${x - 3}" cy="${y - 2}" r="3"/><circle cx="${x + 3}" cy="${y - 2}" r="3"/></g><circle cx="${x}" cy="${y - 3.500}" r="2.500" fill="#e04a35"/>`,
    (x, y) => `<path d="M${x - 7},${y - 4} Q${x},${y - 8} ${x + 7},${y - 4} L${x},${y + 7} Z" fill="#f2b632"/><path d="M${x - 7},${y - 4} Q${x},${y - 8} ${x + 7},${y - 4}" stroke="#b9702f" stroke-width="2.500" fill="none"/><circle cx="${x - 2}" cy="${y - 1}" r="1.700" fill="#c43c35"/><circle cx="${x + 2}" cy="${y + 1}" r="1.500" fill="#c43c35"/>`,
    (x, y) => `<rect x="${x - 6.500}" y="${y - 3}" width="11" height="8" rx="2" fill="#d8443c"/><path d="M${x + 4.500},${y - 1} q4,0 0,5" stroke="#d8443c" stroke-width="1.800" fill="none"/><path d="M${x - 2},${y - 5} q-1.500,-2 0,-4" stroke="#b9a9d8" stroke-width="1.300" fill="none"/>`,
    (x, y) => `<path d="M${x - 5},${y - 1} L${x},${y + 8} L${x + 5},${y - 1} Z" fill="#d9a566"/><circle cx="${x}" cy="${y - 3}" r="5" fill="#f29bb7"/>`,
  ];
  const cols = "MTWTFSS".split(""), X = i => 164 + i * 25.300, rows = [57, 80, 103];
  const plan = [[0, 0, 0], [1, 0, 3], [3, 0, 0], [5, 0, 0], [6, 0, 3], [0, 1, 1], [2, 1, 1], [4, 1, 2], [6, 1, 1], [1, 2, 2], [2, 2, 1], [3, 2, 2], [5, 2, 4]];
  return `
    <defs><linearGradient id="scPlum" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8f7bd6"/><stop offset="1" stop-color="#5a469f"/></linearGradient></defs>
    <rect width="480" height="180" fill="url(#scPlum)"/>
    <path d="${Array.from({ length: 24 }, (_, i) => `M${i * 20 + 10},0 V132`).join(" ")}" stroke="#fff" stroke-width="7" opacity=".05"/>
    <!-- clock and hanging plant -->
    <circle cx="58" cy="48" r="26" fill="#3f3075"/><circle cx="58" cy="48" r="22" fill="#fffbee"/><path d="M58,48 V34 M58,48 L68,53" stroke="#3b4048" stroke-width="3" stroke-linecap="round"/>
    <path d="M58,29 v3 M58,64 v3 M39,48 h3 M74,48 h3" stroke="#98a2ad" stroke-width="2"/><circle cx="58" cy="48" r="2.500" fill="#e04a35"/>
    <path d="M418,0 L406,34 M418,0 L430,34" stroke="#d9c08f" stroke-width="1.500"/><path d="M402,34 h32 l-4,18 h-24 Z" fill="#dd7d4b"/>
    <g fill="#4aa345"><ellipse cx="410" cy="30" rx="5" ry="11" transform="rotate(-40 410 30)"/><ellipse cx="426" cy="30" rx="5" ry="11" transform="rotate(40 426 30)"/><ellipse cx="418" cy="26" rx="5" ry="12"/></g>
    <path d="M404,40 q-10,12 -5,28 M432,40 q9,10 6,24" stroke="#2f7a35" stroke-width="2" fill="none"/><g fill="#62b050"><circle cx="397" cy="58" r="4"/><circle cx="400" cy="69" r="4"/><circle cx="438" cy="55" r="4"/><circle cx="438" cy="65" r="4"/></g>
    <!-- counter -->
    <rect y="132" width="480" height="48" fill="#3a2b6b"/><rect y="132" width="480" height="5" fill="#b7a5e8"/>
    <!-- calendar -->
    <rect x="147" y="16" width="190" height="112" rx="5" fill="#000" opacity=".22"/><rect x="144" y="12" width="190" height="112" rx="5" fill="#fffbee"/>
    <path d="M144,34 V17 q0,-5 5,-5 h180 q5,0 5,5 V34 Z" fill="#e04a35"/>
    ${[170, 205, 240, 275, 310].map(x => `<rect x="${x - 2}" y="6" width="4" height="13" rx="2" fill="#d5dade"/>`).join("")}
    ${cols.map((c, i) => `<text x="${X(i) - 2}" y="31" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="sans-serif">${c}</text>`).join("")}
    <rect x="${X(3) - 14}" y="36" width="24.500" height="86" rx="3" fill="#f5c518" opacity=".28"/>
    <path d="${[1, 2, 3, 4, 5, 6].map(i => `M${X(i) - 14.500},38 V121`).join(" ")} M148,68.500 H330 M148,91.500 H330" stroke="#dcd3bd" stroke-width="1"/>
    ${plan.map(([c, r, k]) => food[k](X(c) - 2, rows[r] - 3)).join("")}
    <!-- fruit bowl and mug -->
    <g><circle cx="94" cy="104" r="10" fill="#f19a2a"/><circle cx="112" cy="100" r="11" fill="#e04a35"/><circle cx="82" cy="108" r="8" fill="#7fae3c"/><path d="M112,90 q1,-5 5,-6" stroke="#5b3a1c" stroke-width="2" fill="none"/>
      <path d="M66,110 h64 q-3,24 -22,24 h-20 q-19,0 -22,-24 Z" fill="#4cc3bb"/><path d="M66,110 h64 l-1,5 h-62 Z" fill="#fff" opacity=".3"/></g>
    <g fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".5"><path d="M366,98 q-4,-5 0,-10 t0,-10"/><path d="M377,98 q-4,-5 0,-10 t0,-10"/></g>
    <rect x="354" y="104" width="34" height="30" rx="5" fill="#f5c518"/><path d="M388,110 q13,0 11,9 q-1,8 -12,7" stroke="#f5c518" stroke-width="5" fill="none"/><rect x="358" y="107" width="4" height="24" rx="2" fill="#fff" opacity=".4"/>`;
};

// A covered dish lifting its lid on a question mark.
SCENES.dinner = () => `
    <defs><linearGradient id="scTeal" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3fa39b"/><stop offset="1" stop-color="#1f6a68"/></linearGradient>
      <linearGradient id="scDome" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f4f7f9"/><stop offset=".55" stop-color="#c3ccd3"/><stop offset="1" stop-color="#8e99a3"/></linearGradient>
      <pattern id="scCheck" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#f3e6d3"/><rect width="12" height="24" fill="#d8443c" opacity=".55"/><rect width="24" height="12" fill="#d8443c" opacity=".55"/></pattern></defs>
    <rect width="240" height="180" fill="url(#scTeal)"/>
    <g stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".16">${[-64, -40, -16, 16, 40, 64].map(a => `<line x1="120" y1="18" x2="120" y2="-40" transform="rotate(${a} 120 100)"/>`).join("")}</g>
    <rect y="118" width="240" height="62" fill="url(#scCheck)"/><rect y="118" width="240" height="4" fill="#000" opacity=".12"/>
    <!-- plate -->
    <ellipse cx="120" cy="133" rx="84" ry="13" fill="#000" opacity=".22"/><ellipse cx="120" cy="127" rx="82" ry="12" fill="#dfe6ea"/><ellipse cx="120" cy="125" rx="66" ry="8.500" fill="#fff"/>
    <!-- steam and the question -->
    <g fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity=".5"><path d="M84,116 q-8,-9 0,-18 t0,-16"/><path d="M156,116 q8,-9 0,-18 t0,-16"/></g>
    <path d="M104,84 C103,66 137,64 137,82 C137,94 121,94 121,106" fill="none" stroke="#f5c518" stroke-width="9" stroke-linecap="round"/><circle cx="121" cy="119" r="5.500" fill="#f5c518"/>
    <!-- lid, tipped up -->
    <g transform="rotate(-17 120 62) translate(0 -5)"><path d="M62,62 C62,12 178,12 178,62 Z" fill="url(#scDome)"/><path d="M74,54 C77,36 92,27 106,25" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>
      <rect x="56" y="60" width="128" height="6" rx="3" fill="#98a3ac"/><circle cx="120" cy="20" r="6.500" fill="#d9a566"/></g>
    <!-- fork, knife -->
    <g fill="#e4e8eb"><path d="M20,92 v16 q0,7 5,8 v40 q0,4 3.500,4 t3.500,-4 v-40 q5,-1 5,-8 v-16 h-3 v15 h-3 v-15 h-4 v15 h-3 v-15 Z"/><path d="M209,160 q0,4 3.500,4 t3.500,-4 v-68 q-9,6 -9,28 v10 h2 Z"/></g>`;

const sceneSvg = k => `<svg class="scene" viewBox="${k === "plan" ? 120 : 0} 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SCENES[k]()}</svg>`;
