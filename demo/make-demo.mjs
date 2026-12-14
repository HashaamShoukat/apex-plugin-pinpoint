// Makes the demo plans and their areas (all invented):
//   demo/files/car.svg          top view of a car for damage claims (areas with sub-areas: doors > handles, mirrors)
//   demo/files/site-plan.svg    a residential community with villa plots (pins: units with a status)
//   demo/files/floor-plan.pdf   an office, two floors (rooms as rectangles and polygons, page 1 and 2)
//   demo/files/office-plan.svg  a furnished office floor (rooms as rectangles, desks as pins) for desk and room booking
//   demo/seed.json              areas (percent of the page) and results (flags) for the four files
//   node demo/make-demo.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import zlib from "node:zlib";

const out = new URL("./files/", import.meta.url);
mkdirSync(out, { recursive: true });
const r6 = n => Math.round(n * 1e6) / 1e6;
const areas = [];
const results = [];
let seq = 0;
function area(file, code, label, parent, shape, extra = {}) {
    const pts = shape.points;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const c = shape.type === "pin" ? pts[0] : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    areas.push({ key: ++seq, file, code, label, parent, shape: { type: shape.type, points: pts.map(p => [r6(p[0]), r6(p[1])]) },
                 x: r6(c[0]), y: r6(c[1]), page: extra.page || 1, color: extra.color || null, icon: extra.icon || null, info: extra.info || null });
    return seq;
}

// ------------------------------------------------------------------------------------------------ car
{
    const W = 1200, H = 640, P = (x, y) => [x / W * 100, y / H * 100];
    const rect = (x1, y1, x2, y2) => ({ type: "rect", points: [P(x1, y1), P(x2, y2)] });
    const ell = (x1, y1, x2, y2) => ({ type: "ellipse", points: [P(x1, y1), P(x2, y2)] });
    const poly = (...q) => ({ type: "polygon", points: q.map(p => P(p[0], p[1])) });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif">
<defs>
  <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe7f1"/><stop offset=".5" stop-color="#f7f9fc"/><stop offset="1" stop-color="#dfe7f1"/></linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5b7896"/><stop offset="1" stop-color="#8eaac6"/></linearGradient>
  <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d5e3"/><stop offset=".5" stop-color="#e9eef5"/><stop offset="1" stop-color="#c9d5e3"/></linearGradient>
  <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#e8ecf2" stroke-width="1"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="#fbfcfe"/><rect width="${W}" height="${H}" fill="url(#grid)"/>
<text x="600" y="44" text-anchor="middle" font-size="22" font-weight="700" fill="#1f2937">Vehicle inspection diagram - top view</text>
<text x="600" y="70" text-anchor="middle" font-size="14" fill="#6b7280">Tap a panel to record damage. Sub-areas: door handles and mirrors.</text>
<g fill="#2b2f36">
  <rect x="842" y="84" width="118" height="44" rx="14"/><rect x="230" y="84" width="118" height="44" rx="14"/>
  <rect x="842" y="512" width="118" height="44" rx="14"/><rect x="230" y="512" width="118" height="44" rx="14"/>
</g>
<g fill="#59606b"><rect x="862" y="92" width="78" height="10" rx="5"/><rect x="250" y="92" width="78" height="10" rx="5"/><rect x="862" y="538" width="78" height="10" rx="5"/><rect x="250" y="538" width="78" height="10" rx="5"/></g>
<path d="M190 108 H990 C1060 108 1092 160 1092 250 V390 C1092 480 1060 532 990 532 H190 C140 532 108 500 108 450 V190 C108 140 140 108 190 108 Z" fill="url(#body)" stroke="#334155" stroke-width="4"/>
<path d="M1040 150 C1076 180 1084 230 1084 320 C1084 410 1076 460 1040 490" fill="none" stroke="#94a3b8" stroke-width="3"/>
<path d="M160 150 C126 180 118 230 118 320 C118 410 126 460 160 490" fill="none" stroke="#94a3b8" stroke-width="3"/>
<g fill="#fde68a" stroke="#b45309" stroke-width="2"><path d="M1050 126 q30 10 34 50 l-26 -6 z"/><path d="M1050 514 q30 -10 34 -50 l-26 6 z"/></g>
<g fill="#fca5a5" stroke="#b91c1c" stroke-width="2"><rect x="112" y="128" width="20" height="48" rx="6"/><rect x="112" y="464" width="20" height="48" rx="6"/></g>
<path d="M820 170 H1032 C1050 210 1056 260 1056 320 C1056 380 1050 430 1032 470 H820 Z" fill="#eef2f7" stroke="#64748b" stroke-width="2.5"/>
<path d="M870 230 q60 90 0 180" fill="none" stroke="#cbd5e1" stroke-width="3"/><path d="M940 220 q40 100 0 200" fill="none" stroke="#cbd5e1" stroke-width="3"/>
<path d="M720 196 L820 172 L820 468 L720 444 Z" fill="url(#glass)" stroke="#334155" stroke-width="2.5"/>
<rect x="450" y="200" width="270" height="240" rx="18" fill="url(#roof)" stroke="#64748b" stroke-width="2.5"/>
<path d="M360 180 L450 202 L450 438 L360 460 Z" fill="url(#glass)" stroke="#334155" stroke-width="2.5"/>
<path d="M168 170 H360 V470 H168 C150 430 146 380 146 320 C146 260 150 210 168 170 Z" fill="#eef2f7" stroke="#64748b" stroke-width="2.5"/>
<g stroke="#475569" stroke-width="2.5" fill="#f1f5f9">
  <path d="M560 110 H760 L752 196 H560 Z"/><path d="M362 110 H560 V196 H368 Z"/>
  <path d="M560 530 H760 L752 444 H560 Z"/><path d="M362 530 H560 V444 H368 Z"/>
</g>
<g fill="#8eaac6" stroke="#475569" stroke-width="1.5"><path d="M572 176 H740 L746 196 H572 Z"/><path d="M380 176 H548 V196 H384 Z"/><path d="M572 464 H740 L746 444 H572 Z"/><path d="M380 464 H548 V444 H384 Z"/></g>
<g fill="#334155"><rect x="580" y="138" width="34" height="12" rx="6"/><rect x="384" y="138" width="34" height="12" rx="6"/><rect x="580" y="490" width="34" height="12" rx="6"/><rect x="384" y="490" width="34" height="12" rx="6"/></g>
<g fill="#cbd5e1" stroke="#334155" stroke-width="2.5"><path d="M738 108 q8 -30 34 -26 q10 2 6 26 z"/><path d="M738 532 q8 30 34 26 q10 -2 6 -26 z"/></g>
<g font-size="15" font-weight="700" fill="#475569" text-anchor="middle">
  <text x="1150" y="326" transform="rotate(90 1150 320)">FRONT</text><text x="50" y="326" transform="rotate(-90 50 320)">REAR</text>
  <text x="600" y="600">RIGHT SIDE</text>
</g>
<text x="1180" y="628" text-anchor="end" font-size="12" fill="#94a3b8">Demo drawing - not to scale</text>
</svg>`;
    writeFileSync(new URL("car.svg", out), svg);
    const F = "CAR";
    area(F, "HOOD", "Hood", null, rect(820, 170, 1040, 470));
    area(F, "WINDSHIELD", "Windshield", null, poly([720, 196], [820, 172], [820, 468], [720, 444]));
    area(F, "ROOF", "Roof", null, rect(450, 200, 720, 440));
    area(F, "REAR_WINDOW", "Rear window", null, poly([360, 180], [450, 202], [450, 438], [360, 460]));
    area(F, "TRUNK", "Trunk", null, rect(160, 170, 360, 470));
    area(F, "FRONT_BUMPER", "Front bumper", null, poly([1040, 150], [1060, 160], [1088, 250], [1088, 390], [1060, 480], [1040, 490]));
    area(F, "REAR_BUMPER", "Rear bumper", null, poly([160, 150], [140, 160], [110, 250], [110, 390], [140, 480], [160, 490]));
    const fl = area(F, "DOOR_FL", "Front-left door", null, rect(560, 110, 760, 196));
    area(F, "DOOR_FL_HANDLE", "Door handle", fl, rect(574, 132, 620, 156));
    area(F, "MIRROR_L", "Left mirror", fl, ell(734, 78, 782, 112));
    const rl = area(F, "DOOR_RL", "Rear-left door", null, rect(362, 110, 560, 196));
    area(F, "DOOR_RL_HANDLE", "Door handle", rl, rect(378, 132, 424, 156));
    const fr = area(F, "DOOR_FR", "Front-right door", null, rect(560, 444, 760, 530));
    area(F, "DOOR_FR_HANDLE", "Door handle", fr, rect(574, 484, 620, 508));
    area(F, "MIRROR_R", "Right mirror", fr, ell(734, 528, 782, 562));
    const rr = area(F, "DOOR_RR", "Rear-right door", null, rect(362, 444, 560, 530));
    area(F, "DOOR_RR_HANDLE", "Door handle", rr, rect(378, 484, 424, 508));
    area(F, "WHEEL_FL", "Front-left wheel", null, rect(842, 84, 960, 108));
    area(F, "WHEEL_FR", "Front-right wheel", null, rect(842, 532, 960, 556));
    area(F, "WHEEL_RL", "Rear-left wheel", null, rect(230, 84, 348, 108));
    area(F, "WHEEL_RR", "Rear-right wheel", null, rect(230, 532, 348, 556));
    const dmg = (key, code, sev, details, amount) => results.push({ file: F, key, code, status: sev, details, amount });
    dmg("CLM-1001", "DOOR_FL", "MAJOR", "Dent 30 cm, paint cracked", 2400);
    dmg("CLM-1001", "DOOR_FL_HANDLE", "MINOR", "Handle scratched", 180);
    dmg("CLM-1001", "FRONT_BUMPER", "MAJOR", "Bumper cracked, clips broken", 1900);
    dmg("CLM-1001", "HOOD", "MINOR", "Two stone chips", 350);
    dmg("CLM-1001", "MIRROR_L", "SCRATCH", "Mirror cap scuffed", 120);
    dmg("CLM-1002", "REAR_BUMPER", "MINOR", "Parking scrape", 600);
    dmg("CLM-1002", "TRUNK", "REPAIRED", "Dent pulled, polished", 0);
    dmg("CLM-1002", "DOOR_RR", "SCRATCH", "Key scratch 40 cm", 450);
}

// ------------------------------------------------------------------------------------------------ site plan
{
    const W = 1400, H = 900, P = (x, y) => [x / W * 100, y / H * 100];
    let g = "";
    const plots = [];
    // four blocks of villas around a park, a road ring and a main avenue
    const blocks = [
        { b: "A", x: 120, y: 120, cols: 6, rows: 2 }, { b: "B", x: 780, y: 120, cols: 6, rows: 2 },
        { b: "C", x: 120, y: 600, cols: 6, rows: 2 }, { b: "D", x: 780, y: 600, cols: 6, rows: 2 }
    ];
    const statuses = ["AVAILABLE", "SOLD", "RESERVED", "SOLD", "AVAILABLE", "VACANT", "SOLD", "AVAILABLE", "RESERVED", "SOLD", "SOLD", "AVAILABLE"];
    let k = 0;
    for (const bl of blocks) {
        for (let r = 0; r < bl.rows; r++) {
            for (let c = 0; c < bl.cols; c++) {
                const x = bl.x + c * 82, y = bl.y + r * 92, w = 74, h = 80;
                const no = `${bl.b}-${r + 1}${String(c + 1).padStart(2, "0")}`;
                const type = (c + r) % 3 === 0 ? "Villa 5 BR" : (c % 2 ? "Villa 4 BR" : "Townhouse 3 BR");
                const sqm = type.startsWith("Villa 5") ? 520 : type.startsWith("Villa 4") ? 410 : 290;
                const price = Math.round((sqm * 5200 + (bl.b === "B" || bl.b === "D" ? 180000 : 0) + c * 15000) / 1000) * 1000;
                plots.push({ no, x, y, w, h, type, sqm, price, status: statuses[k++ % statuses.length] });
                g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#f8f5ee" stroke="#c8bfa9" stroke-width="2"/>`
                   + `<rect x="${x + 14}" y="${y + 16}" width="${w - 28}" height="${h - 40}" rx="3" fill="#e7dfcd" stroke="#b5aa90"/>`
                   + `<rect x="${x + 22}" y="${y + h - 20}" width="${w - 44}" height="10" fill="#9ec6e8" opacity=".9"/>`
                   + `<text x="${x + w / 2}" y="${y + h - 4}" text-anchor="middle" font-size="10" fill="#7a6f57">${no}</text>`;
            }
        }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif">
<rect width="${W}" height="${H}" fill="#e9f0df"/>
<path d="M0 450 H${W}" stroke="#c9ccd1" stroke-width="70"/><path d="M0 450 H${W}" stroke="#fff" stroke-width="2" stroke-dasharray="18 16"/>
<path d="M700 0 V${H}" stroke="#c9ccd1" stroke-width="60"/><path d="M700 0 V${H}" stroke="#fff" stroke-width="2" stroke-dasharray="18 16"/>
<rect x="90" y="90" width="1220" height="720" rx="40" fill="none" stroke="#c9ccd1" stroke-width="36"/>
<rect x="430" y="330" width="540" height="240" rx="120" fill="#bfe0a6" stroke="#8fbf73" stroke-width="3"/>
<ellipse cx="700" cy="450" rx="110" ry="60" fill="#9fd0ef" stroke="#6aa9d4" stroke-width="3"/>
<circle cx="700" cy="450" r="34" fill="#f4efe3" stroke="#b5aa90" stroke-width="3"/>
<text x="700" y="455" text-anchor="middle" font-size="12" font-weight="700" fill="#6b5f45">Clubhouse</text>
${[[480, 370], [520, 520], [890, 380], [920, 520], [600, 360], [800, 540]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="#7fb45f" opacity=".9"/>`).join("")}
${g}
<rect x="30" y="20" width="420" height="52" rx="10" fill="#fff" opacity=".92"/>
<text x="48" y="54" font-size="22" font-weight="700" fill="#2b2f36">Palm Grove Residences - site plan</text>
<g transform="translate(1290 40)"><circle r="26" fill="#fff" stroke="#9aa1ab"/><path d="M0 -20 L7 4 L0 0 L-7 4 Z" fill="#d93025"/><text y="20" text-anchor="middle" font-size="11" font-weight="700">N</text></g>
<text x="1380" y="886" text-anchor="end" font-size="12" fill="#7a8290">Demo plan - invented community</text>
</svg>`;
    writeFileSync(new URL("site-plan.svg", out), svg);
    for (const p of plots) {
        area("SITE", p.no, `Unit ${p.no}`, null, { type: "pin", points: [P(p.x + p.w / 2, p.y + p.h / 2 - 6)] },
             { info: `${p.type} - ${p.sqm} m2` });
        results.push({ file: "SITE", key: null, code: p.no, status: p.status, details: `${p.type}, ${p.sqm} m2`, amount: p.price });
    }
}

// ------------------------------------------------------------------------------------------------ floor plan PDF
{
    const W = 842, H = 595; // A4 landscape in points
    const P = (x, y) => [x / W * 100, y / H * 100];
    const floors = [
        { title: "Ground floor", rooms: [
            ["G-REC", "Reception", [[60, 90], [300, 90], [300, 250], [60, 250]]],
            ["G-LOB", "Lobby", [[300, 90], [470, 90], [470, 330], [300, 330]]],
            ["G-MR1", "Meeting Room 1", [[470, 90], [640, 90], [640, 230], [470, 230]]],
            ["G-MR2", "Meeting Room 2", [[640, 90], [790, 90], [790, 230], [640, 230]]],
            ["G-CAF", "Cafe", [[60, 250], [300, 250], [300, 400], [200, 400], [200, 520], [60, 520]]],
            ["G-KIT", "Kitchen", [[200, 400], [300, 400], [300, 520], [200, 520]]],
            ["G-WC", "Restrooms", [[300, 430], [400, 430], [400, 520], [300, 520]]],
            ["G-STR", "Stairs", [[400, 430], [470, 430], [470, 520], [400, 520]]],
            ["G-SRV", "Server Room", [[470, 380], [600, 380], [600, 520], [470, 520]]],
            ["G-STO", "Storage", [[600, 380], [790, 380], [790, 520], [600, 520]]],
            ["G-COR", "Corridor", [[300, 330], [790, 330], [790, 380], [470, 380], [470, 430], [300, 430]]],
            ["G-MR3", "Focus Room", [[640, 230], [790, 230], [790, 330], [640, 330]]],
            ["G-PRN", "Print Corner", [[470, 230], [640, 230], [640, 330], [470, 330]]]
        ] },
        { title: "First floor", rooms: [
            ["F-OPN", "Open Office", [[60, 90], [470, 90], [470, 330], [60, 330]]],
            ["F-MG1", "Manager Office 1", [[470, 90], [620, 90], [620, 210], [470, 210]]],
            ["F-MG2", "Manager Office 2", [[620, 90], [790, 90], [790, 210], [620, 210]]],
            ["F-BRD", "Board Room", [[470, 210], [790, 210], [790, 380], [560, 380], [470, 330]]],
            ["F-TRN", "Training Room", [[60, 330], [300, 330], [300, 520], [60, 520]]],
            ["F-PAN", "Pantry", [[300, 430], [400, 430], [400, 520], [300, 520]]],
            ["F-STR", "Stairs", [[400, 430], [470, 430], [470, 520], [400, 520]]],
            ["F-WC", "Restrooms", [[470, 430], [560, 430], [560, 520], [470, 520]]],
            ["F-PB1", "Phone Booth 1", [[560, 430], [640, 430], [640, 520], [560, 520]]],
            ["F-PB2", "Phone Booth 2", [[640, 430], [720, 430], [720, 520], [640, 520]]],
            ["F-IT", "IT Desk", [[720, 380], [790, 380], [790, 520], [720, 520]]],
            ["F-COR", "Corridor", [[300, 330], [470, 330], [560, 380], [720, 380], [720, 430], [300, 430]]]
        ] }
    ];
    const pages = [];
    floors.forEach((fl, i) => {
        let s = "1 J 1 j\n";
        const y = v => H - v;
        // room fills
        fl.rooms.forEach(([code, , pts], j) => {
            const shade = code.endsWith("COR") ? "0.965 0.965 0.955" : ["0.97 0.975 0.99", "0.975 0.985 0.97", "0.99 0.975 0.965"][j % 3];
            s += `${shade} rg\n` + pts.map((p, k) => `${p[0]} ${y(p[1])} ${k ? "l" : "m"}`).join("\n") + "\nh f\n";
        });
        // walls
        s += "0.18 0.2 0.24 RG 2.2 w\n";
        fl.rooms.forEach(([, , pts]) => { s += pts.map((p, k) => `${p[0]} ${y(p[1])} ${k ? "l" : "m"}`).join("\n") + "\nh S\n"; });
        s += "0.18 0.2 0.24 RG 6 w\n60 " + y(90) + " m 790 " + y(90) + " l 790 " + y(520) + " l 60 " + y(520) + " l h S\n";
        // doors (gaps drawn as white lines with an arc)
        const doors = i === 0 ? [[300, 170, "v"], [470, 160, "v"], [640, 160, "v"], [380, 330, "h"], [540, 380, "h"], [180, 250, "h"], [250, 400, "h"], [350, 430, "h"], [435, 430, "h"], [700, 380, "h"], [720, 330, "h"], [550, 330, "h"]]
                                  : [[270, 330, "h"], [520, 210, "h"], [700, 210, "h"], [500, 330, "v"], [350, 430, "h"], [435, 430, "h"], [515, 430, "h"], [600, 430, "h"], [680, 430, "h"], [720, 405, "v"], [180, 330, "h"]];
        s += "1 1 1 RG 3 w\n";
        doors.forEach(([dx, dy, o]) => { s += o === "v" ? `${dx} ${y(dy - 14)} m ${dx} ${y(dy + 14)} l S\n` : `${dx - 14} ${y(dy)} m ${dx + 14} ${y(dy)} l S\n`; });
        // stairs hatching
        const st = fl.rooms.find(r => r[0].endsWith("STR"))[2];
        s += "0.55 0.58 0.63 RG 0.8 w\n";
        for (let k = st[0][0] + 8; k < st[1][0]; k += 8) { s += `${k} ${y(st[0][1] + 6)} m ${k} ${y(st[2][1] - 6)} l S\n`; }
        // labels
        s += "BT\n";
        fl.rooms.forEach(([code, label, pts]) => {
            const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
            const fz = label.length > 12 ? 9 : 10.5;
            const tw = label.length * fz * 0.5;
            s += `/F2 ${fz} Tf 0.2 0.22 0.27 rg 1 0 0 1 ${(cx - tw / 2).toFixed(1)} ${(y(cy) + 2).toFixed(1)} Tm (${label}) Tj\n`;
            s += `/F1 7.5 Tf 0.45 0.48 0.53 rg 1 0 0 1 ${(cx - code.length * 2).toFixed(1)} ${(y(cy) - 10).toFixed(1)} Tm (${code}) Tj\n`;
        });
        s += `/F2 18 Tf 0.12 0.13 0.16 rg 1 0 0 1 60 ${y(52)} Tm (Harbour Point Offices - ${fl.title}) Tj\n`;
        s += `/F1 9 Tf 0.45 0.48 0.53 rg 1 0 0 1 60 ${y(72)} Tm (Demo floor plan, invented building. Page ${i + 1} of 2.) Tj\n`;
        s += `/F1 8 Tf 1 0 0 1 690 ${y(560)} Tm (Scale 1:200 - not to scale) Tj\nET\n`;
        // north arrow
        s += `0.85 0.19 0.15 rg 800 ${y(40)} m 806 ${y(62)} l 800 ${y(56)} l 794 ${y(62)} l h f\n`;
        pages.push(s);
        fl.rooms.forEach(([code, label, pts]) => {
            const isRect = pts.length === 4 && pts[0][1] === pts[1][1] && pts[1][0] === pts[2][0] && pts[2][1] === pts[3][1];
            area("FLOOR", code, label, null, isRect ? { type: "rect", points: [P(...pts[0]), P(...pts[2])] } : { type: "polygon", points: pts.map(p => P(...p)) }, { page: i + 1 });
        });
    });
    // a tiny PDF writer: 2 pages, Helvetica + Helvetica-Bold, flate content streams
    const objs = [];
    const add = o => { objs.push(o); return objs.length; };
    const cat = add(null), pagesId = add(null), f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),
        f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids = [];
    for (const s of pages) {
        const z = zlib.deflateSync(Buffer.from(s, "latin1"));
        const c = add({ stream: z, dict: `<< /Length ${z.length} /Filter /FlateDecode >>` });
        kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
    }
    objs[cat - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
    const parts = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
    const offs = [];
    let len = parts[0].length;
    objs.forEach((o, i) => {
        offs.push(len);
        const b = typeof o === "string" ? Buffer.from(`${i + 1} 0 obj\n${o}\nendobj\n`, "latin1")
            : Buffer.concat([Buffer.from(`${i + 1} 0 obj\n${o.dict}\nstream\n`, "latin1"), o.stream, Buffer.from("\nendstream\nendobj\n", "latin1")]);
        parts.push(b); len += b.length;
    });
    const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")
        + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R /Info << /Title (Harbour Point Offices - floor plan) /Producer (PinPoint demo) >> >>\nstartxref\n${len}\n%%EOF\n`;
    parts.push(Buffer.from(xref, "latin1"));
    writeFileSync(new URL("floor-plan.pdf", out), Buffer.concat(parts));
    const room = (code, status, details) => results.push({ file: "FLOOR", key: null, code, status, details, amount: null });
    room("G-MR1", "OCCUPIED", "Sales weekly - until 11:30");
    room("G-MR2", "FREE", "Free all afternoon");
    room("G-MR3", "OCCUPIED", "Interview - until 15:00");
    room("G-SRV", "MAINTENANCE", "Cooling unit service");
    room("G-KIT", "MAINTENANCE", "Dishwasher leaking");
    room("F-BRD", "OCCUPIED", "Board meeting - all day");
    room("F-TRN", "FREE", "Free");
    room("F-PB1", "OCCUPIED", "Call - 20 min");
    room("F-PB2", "FREE", "Free");
    room("F-MG1", "OCCUPIED", "In office");
}

// ------------------------------------------------------------------------------------------------ office plan (furnished)
{
    const W = 1400, H = 1010, OY = 30; // the building is drawn 30 px lower, under the title
    const P = (x, y) => [x / W * 100, (y + OY) / H * 100];
    const n = v => Math.round(v * 10) / 10;
    // furniture (top view); a chair's back is at the top when a = 0 (it faces down)
    const chair = (x, y, a = 0) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${a})"><rect x="-11" y="-10" width="22" height="21" rx="7" fill="#59606b"/><rect x="-13" y="-15" width="26" height="8" rx="4" fill="#2f343b"/></g>`;
    const stool = (x, y) => `<circle cx="${x}" cy="${y}" r="10" fill="#6b5a48"/><circle cx="${x}" cy="${y}" r="6.5" fill="#8b7660"/>`;
    const plant = (x, y, r = 16) => `<g transform="translate(${x} ${y})"><circle r="${r * .72}" fill="#8a6d4f"/><circle r="${r}" fill="#4f8a3c" opacity=".9"/>`
        + `<circle cx="${-r * .35}" cy="${-r * .3}" r="${r * .55}" fill="#6aa84f"/><circle cx="${r * .4}" cy="${r * .25}" r="${r * .5}" fill="#5c9a45"/><circle cx="${r * .1}" cy="${-r * .1}" r="${r * .3}" fill="#86c06a"/></g>`;
    const desk = (x, y, w, h, mon) => {   // mon: monitor edge "t" or "b"
        const my = mon === "t" ? y + 5 : y + h - 11;
        const ky = mon === "t" ? y + 22 : y + h - 30;
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#f4f1ea" stroke="#b9ad98" stroke-width="1.5"/>`
             + `<rect x="${x + w / 2 - 17}" y="${my}" width="34" height="6" rx="2" fill="#2b2f36"/>`
             + `<rect x="${x + w / 2 - 14}" y="${ky}" width="28" height="8" rx="2" fill="#d5d9de" stroke="#a9b0b8" stroke-width=".8"/>`
             + `<circle cx="${x + w / 2 + 22}" cy="${ky + 4}" r="3" fill="#a9b0b8"/>`;
    };
    const sofa = (x, y, w, h, a = 0) => `<g transform="rotate(${a} ${x + w / 2} ${y + h / 2})"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#a59d90"/>`
        + `<rect x="${x + 8}" y="${y + 12}" width="${w - 16}" height="${h - 16}" rx="6" fill="#c8c0b3"/>`
        + Array.from({ length: Math.max(1, Math.round(w / 70)) }, (_, i, l, k = Math.max(1, Math.round(w / 70))) => { const cw = (w - 16) / k; return `<rect x="${n(x + 8 + i * cw + 2)}" y="${y + 14}" width="${n(cw - 4)}" height="${h - 20}" rx="5" fill="#d6cfc3"/>`; }).join("")
        + `</g>`;
    const armchair = (x, y, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-22" y="-20" width="44" height="40" rx="9" fill="#5f7f99"/><rect x="-15" y="-10" width="30" height="27" rx="6" fill="#86a3bb"/></g>`;
    const label = (x, y, t, size = 15) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="600" fill="#374151" stroke="#fff" stroke-width="4" stroke-opacity=".85" paint-order="stroke">${t}</text>`;

    let f = "";   // furniture
    // ---- Executive Office 60-380 x 120-400 (y below are building coordinates, 90-950 on the plan)
    f += `<rect x="96" y="98" width="230" height="16" rx="2" fill="#8b6a4a"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${102 + i * 28}" y="101" width="${10 + (i % 3) * 4}" height="10" fill="${["#5b7896", "#b45309", "#4f8a3c", "#7c3aed"][i % 4]}" opacity=".6"/>`).join("");
    f += `<rect x="135" y="160" width="170" height="64" rx="4" fill="#9b7653" stroke="#6f5238" stroke-width="1.5"/><rect x="200" y="200" width="40" height="7" rx="2" fill="#2b2f36"/>`
       + `<rect x="150" y="172" width="30" height="20" rx="2" fill="#efe6d6"/>` + chair(220, 142, 0);
    f += chair(190, 252, 180) + chair(250, 252, 180);
    f += sofa(80, 300, 150, 48) + `<rect x="250" y="312" width="56" height="34" rx="4" fill="#d9c7a8" stroke="#b9a282"/>` + plant(350, 130, 15) + plant(350, 340, 13);
    // ---- Open Workspace 380-1000 x 90-580: four clusters of four desks
    const deskSpots = [];
    [[545, 235], [835, 235], [545, 455], [835, 455]].forEach(([cx, cy]) => {
        f += `<rect x="${cx - 80}" y="${cy - 2}" width="160" height="4" fill="#8f9aa6"/>`;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
            const x = sx < 0 ? cx - 80 : cx + 2, y = sy < 0 ? cy - 50 : cy + 2;
            f += desk(x, y, 78, 48, sy < 0 ? "b" : "t");
            f += sy < 0 ? chair(x + 39, y - 16, 0) : chair(x + 39, y + 64, 180);
            deskSpots.push([x + 39, y + 24]);
        });
    });
    f += plant(410, 125) + plant(965, 125) + plant(410, 545, 14) + plant(965, 545, 14);
    f += `<rect x="676" y="104" width="48" height="34" rx="3" fill="#e5e7eb" stroke="#9ca3af"/><rect x="684" y="110" width="32" height="8" fill="#6b7280"/>`;  // printer
    // ---- Conference Room 1000-1340 x 90-420
    f += `<rect x="1118" y="150" width="106" height="220" rx="12" fill="#a07a55" stroke="#6f5238" stroke-width="2"/><rect x="1128" y="160" width="86" height="200" rx="8" fill="#b48a60"/>`;
    [175, 225, 275, 325].forEach(y => { f += chair(1100, y, -90) + chair(1242, y, 90); });
    f += chair(1171, 128, 0) + chair(1171, 392, 180);
    f += `<rect x="1323" y="190" width="8" height="140" rx="2" fill="#1f2937"/><rect x="1030" y="98" width="110" height="6" fill="#e5e7eb" stroke="#9ca3af"/>` + plant(1030, 395, 14);
    // ---- Phone booths 1000-1170 and 1170-1340 x 420-580
    f += armchair(1060, 490, 90) + `<circle cx="1120" cy="470" r="15" fill="#d9c7a8" stroke="#b9a282"/>` + plant(1140, 545, 11);
    f += armchair(1230, 490, 90) + `<circle cx="1290" cy="470" r="15" fill="#d9c7a8" stroke="#b9a282"/>` + plant(1310, 545, 11);
    // ---- Kitchen 60-380 x 370-650
    f += `<rect x="68" y="378" width="44" height="262" fill="#e7e5e4" stroke="#a8a29e" stroke-width="1.5"/>`
       + `<rect x="74" y="420" width="32" height="44" rx="6" fill="#cbd5e1" stroke="#64748b"/><circle cx="90" cy="442" r="3" fill="#64748b"/>`
       + [520, 548].map(y => `<circle cx="84" cy="${y}" r="9" fill="none" stroke="#44403c" stroke-width="2"/><circle cx="100" cy="${y}" r="7" fill="none" stroke="#44403c" stroke-width="2"/>`).join("")
       + `<rect x="68" y="590" width="50" height="50" fill="#d6d3d1" stroke="#78716c"/><path d="M73 615H113" stroke="#78716c"/>`
       + `<rect x="190" y="440" width="70" height="150" rx="6" fill="#fafaf9" stroke="#a8a29e" stroke-width="2"/><circle cx="225" cy="480" r="10" fill="#f59e0b" opacity=".85"/><circle cx="225" cy="480" r="4" fill="#fde68a"/>`
       + [460, 505, 550].map(y => stool(282, y + 8)).join("") + `<rect x="300" y="380" width="70" height="26" rx="3" fill="#8b6a4a"/>` + plant(345, 620, 14);
    // ---- Lounge 60-380 x 650-950
    f += `<rect x="105" y="705" width="235" height="190" rx="12" fill="#9fb0c1" opacity=".55"/>`
       + sofa(115, 885, 215, 52) + armchair(105, 790, 90).replace("#5f7f99", "#8c7a68").replace("#86a3bb", "#b5a28e") + armchair(345, 790, -90).replace("#5f7f99", "#8c7a68").replace("#86a3bb", "#b5a28e")
       + `<rect x="175" y="770" width="100" height="56" rx="8" fill="#d9c7a8" stroke="#b9a282" stroke-width="1.5"/><circle cx="225" cy="798" r="8" fill="#4f8a3c" opacity=".8"/>`
       + plant(90, 680, 14) + plant(355, 925, 13);
    // ---- Reception 380-600 x 680-950 (counter towards the lobby)
    f += `<path d="M560 730 H586 V890 H560 Z" fill="#9b7653" stroke="#6f5238" stroke-width="1.5"/><path d="M500 730 H560 V752 H500 Z" fill="#9b7653" stroke="#6f5238" stroke-width="1.5"/>`
       + `<rect x="566" y="790" width="7" height="34" rx="2" fill="#2b2f36"/>` + chair(538, 808, 90) + `<rect x="392" y="860" width="48" height="80" fill="#d6d3d1" stroke="#a8a29e"/>` + plant(410, 710, 13);
    // ---- Lobby 600-820 x 580-950, corridor 380-1340 x 580-680
    f += armchair(790, 770, -90) + armchair(790, 830, -90) + `<circle cx="790" cy="800" r="9" fill="#d9c7a8"/>` + plant(640, 920, 14) + plant(780, 920, 14) + plant(1320, 600, 13);
    f += `<rect x="665" y="912" width="90" height="28" rx="3" fill="#aab3bc" opacity=".75"/><text x="710" y="931" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" letter-spacing="2">ENTRANCE</text>`;
    // ---- Huddle Room 820-1090 x 680-950
    f += `<circle cx="955" cy="800" r="48" fill="#b48a60" stroke="#6f5238" stroke-width="2"/>` + chair(955, 736, 0) + chair(955, 864, 180) + chair(891, 800, -90) + chair(1019, 800, 90)
       + sofa(870, 900, 170, 40) + `<rect x="1076" y="760" width="7" height="90" rx="2" fill="#1f2937"/>` + plant(845, 705, 12);
    // ---- Restroom 1090-1340 x 680-820, Storage 1090-1340 x 820-950
    f += [1200, 1260].map(x => `<rect x="${x - 2}" y="${746}" width="4" height="70" fill="#94a3b8"/>`).join("")
       + [1229, 1291].map(x => `<rect x="${x - 13}" y="796" width="26" height="14" rx="3" fill="#f8fafc" stroke="#94a3b8"/><ellipse cx="${x}" cy="784" rx="12" ry="15" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>`).join("")
       + `<rect x="1098" y="740" width="34" height="74" rx="3" fill="#e7e5e4" stroke="#a8a29e"/>` + [760, 794].map(y => `<ellipse cx="1115" cy="${y}" rx="10" ry="8" fill="#f8fafc" stroke="#94a3b8"/>`).join("");
    f += [[1150, 832, 180, 22], [1318, 840, 16, 100], [1150, 920, 160, 22]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#c8b79e" stroke="#8b7660"/>`).join("")
       + [[1160, 835], [1196, 836], [1240, 834], [1290, 836], [1176, 924], [1226, 923], [1270, 925]].map(([x, y]) => `<rect x="${x}" y="${y}" width="22" height="16" fill="#d9b98c" stroke="#a6845a"/>`).join("");

    // walls: [x1, y1, x2, y2] interior (8 px), the outer wall (16 px) has gaps for the entrance; doors leave gaps
    const inner = [
        [380, 90, 380, 300], [380, 345, 380, 595], [380, 640, 380, 950],
        [60, 370, 380, 370], [60, 650, 200, 650], [300, 650, 380, 650],
        [380, 580, 640, 580], [780, 580, 1000, 580],
        [1000, 420, 1000, 580], [1000, 420, 1340, 420], [1170, 420, 1170, 580],
        [1000, 580, 1060, 580], [1100, 580, 1230, 580], [1270, 580, 1340, 580],
        [380, 680, 480, 680], [520, 680, 600, 680], [600, 680, 600, 730], [600, 890, 600, 950],
        [820, 680, 860, 680], [900, 680, 1090, 680], [820, 680, 820, 950],
        [1090, 680, 1110, 680], [1150, 680, 1340, 680], [1090, 680, 1090, 860], [1090, 900, 1090, 950], [1090, 820, 1340, 820]
    ];
    const outer = [[60, 90, 1340, 90], [1340, 90, 1340, 950], [1340, 950, 760, 950], [660, 950, 60, 950], [60, 950, 60, 90]];
    const glass = [[1000, 90, 1000, 365], [1000, 410, 1000, 420]];   // conference room glass wall, door at 365-410
    const windows = [[130, 90, 300, 90], [440, 90, 620, 90], [780, 90, 940, 90], [1070, 90, 1270, 90], [60, 160, 60, 310], [60, 430, 60, 590], [60, 700, 60, 900],
                     [1340, 150, 1340, 360], [120, 950, 330, 950], [420, 950, 560, 950], [860, 950, 1050, 950]];
    const doors = [[380, 300, 45, "v", 1], [380, 595, 45, "v", 1], [200, 650, 100, "h", 0], [640, 580, 140, "h", 0], [1000, 365, 45, "v", -1],
                   [1060, 580, 40, "h", -1], [1230, 580, 40, "h", -1], [480, 680, 40, "h", 1], [860, 680, 40, "h", 1], [1110, 680, 40, "h", 1], [1090, 860, 40, "v", 1]];
    const seg = ([a, b, c, d]) => `M${a} ${b}L${c} ${d}`;
    let w = "";
    w += `<path d="${inner.map(seg).join("")}" stroke="#3b3f46" stroke-width="8" stroke-linecap="square"/>`;
    w += `<path d="${glass.map(seg).join("")}" stroke="#8fb3cf" stroke-width="6"/><path d="${glass.map(seg).join("")}" stroke="#e8f2fa" stroke-width="2"/>`;
    w += `<path d="${outer.map(seg).join("")}" stroke="#2b2f36" stroke-width="16" stroke-linecap="square" fill="none"/>`;
    w += `<path d="${windows.map(seg).join("")}" stroke="#dbeaf6" stroke-width="10"/><path d="${windows.map(seg).join("")}" stroke="#7fa7c6" stroke-width="2"/>`;
    // door leaves with swing arcs (only for single doors of 40-45 px)
    doors.forEach(([x, y, len, o, s]) => {
        if (len > 50 || !s) { return; }
        if (o === "v") { w += `<path d="M${x} ${y}L${x + s * len} ${y}" stroke="#6b7280" stroke-width="2"/><path d="M${x + s * len} ${y}A${len} ${len} 0 0 ${s > 0 ? 1 : 0} ${x} ${y + len}" fill="none" stroke="#9ca3af" stroke-width="1.2" stroke-dasharray="4 3"/>`; }
        else { w += `<path d="M${x} ${y}L${x} ${y + s * len}" stroke="#6b7280" stroke-width="2"/><path d="M${x} ${y + s * len}A${len} ${len} 0 0 ${s > 0 ? 0 : 1} ${x + len} ${y}" fill="none" stroke="#9ca3af" stroke-width="1.2" stroke-dasharray="4 3"/>`; }
    });
    w += `<path d="M660 950H710M760 950H710" stroke="#7fa7c6" stroke-width="5"/>`;   // glass entrance doors

    const rooms = [   // code, label, rect, floor, label spot, status details
        ["R-EXEC", "Executive Office", [60, 90, 380, 370], "wood", [220, 290]],
        ["R-CONF", "Conference Room", [1000, 90, 1340, 420], "carpet", [1170, 410]],
        ["R-PB1", "Phone Booth 1", [1000, 420, 1170, 580], "carpet2", [1085, 445]],
        ["R-PB2", "Phone Booth 2", [1170, 420, 1340, 580], "carpet2", [1255, 445]],
        ["R-KIT", "Kitchen", [60, 370, 380, 650], "tile", [290, 630]],
        ["R-LNG", "Lounge", [60, 650, 380, 950], "wood", [225, 700]],
        ["R-REC", "Reception", [380, 680, 600, 950], "wood", [470, 810]],
        ["R-HUD", "Huddle Room", [820, 680, 1090, 950], "wood", [955, 715]],
        ["R-WC", "Restrooms", [1090, 680, 1340, 820], "tile", [1215, 720]],
        ["R-STO", "Storage", [1090, 820, 1340, 950], "plain", [1215, 885]]
    ];
    const floorFill = { wood: "url(#wood)", carpet: "url(#carpet)", carpet2: "#c3cad2", tile: "url(#tile)", plain: "#dedcd6" };
    let fl = `<rect x="60" y="90" width="1280" height="860" fill="#e3e5e7"/><rect x="380" y="90" width="620" height="490" fill="url(#wood)"/>`;
    rooms.forEach(([, , r, kind]) => { fl += `<rect x="${r[0]}" y="${r[1]}" width="${r[2] - r[0]}" height="${r[3] - r[1]}" fill="${floorFill[kind]}"/>`; });
    const labels = rooms.map(([, t, , , [x, y]]) => label(x, y, t)).join("") + label(690, 330, "Open Workspace", 17) + label(710, 650, "Lobby");

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif">
<defs>
  <pattern id="wood" width="160" height="28" patternUnits="userSpaceOnUse"><rect width="160" height="28" fill="#ecdcc2"/><rect y="14" width="160" height="14" fill="#e6d4b7"/><path d="M0 .5H160M0 14.5H160M62 0V14M138 14V28" stroke="#d7c2a1" stroke-width="1"/></pattern>
  <pattern id="tile" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#eef0f2"/><path d="M28 .5H.5V28" fill="none" stroke="#d2d7dc" stroke-width="1"/></pattern>
  <pattern id="carpet" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#c9cfd6"/><circle cx="2.5" cy="2.5" r="1" fill="#bdc4cc"/><circle cx="7.5" cy="7.5" r="1" fill="#d3d8de"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="#f7f8f9"/>
<text x="60" y="44" font-size="24" font-weight="700" fill="#1f2937">Cedar Court Offices - level 3</text>
<text x="60" y="70" font-size="14" fill="#6b7280">Demo floor plan, invented office. Desks and rooms can be booked.</text>
<g transform="translate(1300 46)"><circle r="24" fill="#fff" stroke="#9aa1ab"/><path d="M0 -18 L7 5 L0 1 L-7 5 Z" fill="#d93025"/><text y="18" text-anchor="middle" font-size="10" font-weight="700" fill="#374151">N</text></g>
<g transform="translate(0 ${OY})">
${fl}
${f}
${w}
${labels}
</g>
<text x="1340" y="${H - 8}" text-anchor="end" font-size="12" fill="#9ca3af">Demo plan - not to scale</text>
</svg>`;
    writeFileSync(new URL("office-plan.svg", out), svg);

    const F = "OFFICE";
    const roomInfo = { "R-EXEC": "Private office - 1 desk, 2 guests", "R-CONF": "12 seats - screen, whiteboard", "R-PB1": "1 seat - calls", "R-PB2": "1 seat - calls",
                       "R-KIT": "Kitchen and coffee bar", "R-LNG": "8 seats - informal", "R-HUD": "4 seats - screen" };
    // only the rooms that are booked or cleaned are areas (not reception, restrooms, storage)
    rooms.filter(([code]) => roomInfo[code]).forEach(([code, lbl, r]) => area(F, code, lbl, null, { type: "rect", points: [P(r[0], r[1]), P(r[2], r[3])] }, { info: roomInfo[code] }));
    deskSpots.forEach(([x, y], i) => {
        const no = String(i + 1).padStart(2, "0");
        area(F, "D-" + no, "Desk " + no, null, { type: "pin", points: [P(x, y)] }, { icon: "DOT", info: i % 4 === 3 ? "Standing desk - 2 screens" : "Hot desk - 2 screens" });
    });
    const book = (code, status, details) => results.push({ file: F, key: null, code, status, details, amount: null });
    book("R-CONF", "BOOKED", "Quarterly review - until 12:00");
    book("R-EXEC", "BOOKED", "Director - in the office today");
    book("R-HUD", "FREE", "Free until 15:00");
    book("R-PB1", "BOOKED", "Call - until 10:20");
    book("R-PB2", "FREE", "Free");
    book("R-LNG", "FREE", "Free");
    book("R-KIT", "CLEANING", "Deep clean - until 10:30");
    const desks = ["BOOKED", "FREE", "BOOKED", "BOOKED", "FREE", "FREE", "BOOKED", "BOOKED", "FREE", "BOOKED", "FREE", "BOOKED", "BOOKED", "FREE", "BOOKED", "CLEANING"];
    const teams = ["Finance", "Sales", "IT support", "Projects", "HR"];
    desks.forEach((s, i) => book("D-" + String(i + 1).padStart(2, "0"), s,
        s === "BOOKED" ? `${teams[i % teams.length]} - ${i % 3 ? "all day" : "until 13:00"}` : s === "CLEANING" ? "Screen being replaced" : "Free all day"));
}

writeFileSync(new URL("seed.json", import.meta.url), JSON.stringify({ areas, results }, null, 1));
console.log(`areas ${areas.length}, results ${results.length}, files in demo/files`);
