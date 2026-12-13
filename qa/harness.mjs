// Browser tests against qa/harness.html (mocked APEX, demo plans), headless Chrome.
//   node qa/harness.mjs            all tests
//   node qa/harness.mjs shots      also writes screenshots to qa/out/
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "qa", "out");
const SHOTS = process.argv.includes("shots");
const CHROME = process.env.CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
                ".svg": "image/svg+xml", ".pdf": "application/pdf", ".png": "image/png" };

const server = createServer((req, res) => {
    const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^[\\/]+/, "");
    // a download link without a file type in the URL (File URL can still be a PDF)
    if (p === "qa\\download" || p === "qa/download") { res.writeHead(200, { "content-type": "application/octet-stream" }); res.end(readFileSync(join(ROOT, "demo/files/floor-plan.pdf"))); return; }
    const f = join(ROOT, p);
    if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
    res.end(readFileSync(f));
}).listen(0);
const BASE = `http://127.0.0.1:${server.address().port}`;
if (SHOTS) { mkdirSync(OUT, { recursive: true }); }

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
let pass = 0, fail = 0;
const errors = [];

async function open(name, { width = 1200, height = 800, query = "" } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(`${name}: ${e.message}`));
    page.on("console", m => { if (m.type() === "error" && !/PinPoint:|favicon|404 \(Not Found\)/.test(m.text())) { errors.push(`${name}: ${m.text()}`); } });
    await page.goto(`${BASE}/qa/harness.html?case=${name}${query}`);
    await page.waitForFunction(() => window.PPT && window.PPT.ready, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(150);
    return { page, ctx };
}
async function test(title, fn) {
    try { await fn(); pass++; console.log("  ok   " + title); }
    catch (e) { fail++; console.log("  FAIL " + title + "\n       " + String(e && e.message || e).split("\n")[0]); }
}
function expect(cond, msg) { if (!cond) { throw new Error(msg); } }
const log = page => page.evaluate(() => JSON.parse(JSON.stringify(window.PPT_LOG)));
// client point of a shape's centre (or a point inside it, for polygons)
const at = (page, code, dx = 0, dy = 0) => page.evaluate(([code, dx, dy]) => {
    const p = window.PPT, s = p.find(code), c = pinPoint._geo.centroid(s);
    return p.toClient(c[0] + dx, c[1] + dy);
}, [code, dx, dy]);
const clickAt = async (page, xy, opts) => { await page.mouse.click(xy[0], xy[1], opts); await page.waitForTimeout(80); };
const pct = (page, x, y) => page.evaluate(([x, y]) => window.PPT.toClient(x, y), [x, y]);
const shot = async (page, file) => { if (SHOTS) { await page.screenshot({ path: join(OUT, file) }); } };

// ------------------------------------------------------------------------------------------------
console.log("car (image, areas with sub-areas, status from the region query, links)");
{
    const { page, ctx } = await open("car");
    await test("loads the SVG and all 21 areas", async () => {
        const r = await page.evaluate(() => ({ n: PPT.shapes.length, svg: document.querySelectorAll(".ppt-svg [data-id]").length, W: PPT.W, img: !!document.querySelector(".ppt-img") }));
        expect(r.n === 21 && r.svg === 21 && r.img && r.W === 1200, JSON.stringify(r));
    });
    await test("status: claim CLM-1001 marks 5 areas, query-order legend, parent marked by its children", async () => {
        const r = await page.evaluate(() => ({
            flagged: [...document.querySelectorAll(".ppt-shape.is-flagged")].map(e => PPT.byId[e.dataset.id].code).sort(),
            door: PPT.find("DOOR_FL").top.value, doorSub: document.querySelector(`[data-id="${PPT.find("DOOR_FL").id}"]`).classList.contains("is-subflag"),
            legend: [...document.querySelectorAll(".ppt-chip")].map(b => b.textContent.trim())
        }));
        expect(r.flagged.join() === "DOOR_FL,DOOR_FL_HANDLE,FRONT_BUMPER,HOOD,MIRROR_L", r.flagged.join());
        expect(r.door === "MAJOR" && r.doorSub, JSON.stringify(r));
        expect(r.legend.join("|") === "MAJOR 2|MINOR 2|SCRATCH 1", r.legend.join("|"));
    });
    await test("load event fired", async () => {
        const l = await log(page);
        expect(l.events.some(e => e.name === "pinpoint_load" && e.data.shapes === 21), JSON.stringify(l.events.map(e => e.name)));
    });
    await test("hover shows a tooltip with the path, the tooltip column and the status", async () => {
        const xy = await at(page, "DOOR_FL_HANDLE");
        await page.mouse.move(xy[0], xy[1]);
        await page.waitForTimeout(80);
        const t = await page.evaluate(() => { const t = document.querySelector(".ppt-tip"); return { h: t.hidden, s: t.textContent }; });
        expect(!t.h && /Front-left door/.test(t.s) && /Door handle/.test(t.s) && /MINOR/.test(t.s) && /Handle scratched/.test(t.s), JSON.stringify(t));
    });
    await test("click on a damaged sub-area opens the Link with its record (#RESULT_ID#)", async () => {
        await clickAt(page, await at(page, "DOOR_FL_HANDLE"));
        await page.waitForTimeout(150);
        const l = await log(page);
        const lk = l.links.at(-1);
        expect(lk.x02 === "C" && lk.x04 === undefined, JSON.stringify(lk));
        expect(l.redirects.at(-1) === "f?p=1530:604:1:::604:P604_AREA,P604_RESULT_ID:DOOR_FL_HANDLE,501", l.redirects.at(-1));
        const ev = l.events.filter(e => e.name === "pinpoint_click").at(-1);
        expect(ev.data.code === "DOOR_FL_HANDLE" && ev.data.path.includes("Front-left door") && ev.data.status === "MINOR" && ev.data.statusColor === "#f29900", JSON.stringify(ev.data));
    });
    await test("click on a clean area opens the same Link without a record", async () => {
        await clickAt(page, await at(page, "ROOF"));
        await page.waitForTimeout(150);
        const l = await log(page);
        expect(l.links.at(-1).x02 === "C" && l.redirects.at(-1).endsWith("P604_AREA,P604_RESULT_ID:ROOF,"), JSON.stringify(l.redirects.at(-1)));
    });
    await test("status colours: outline from Status Color, legend dot too", async () => {
        const r = await page.evaluate(() => ({ c: document.querySelector(`[data-id="${PPT.shapes.find(s => s.status === "MAJOR").id}"]`).style.getPropertyValue("--c"),
            chip: document.querySelector(".ppt-chip[data-v='MAJOR']").style.getPropertyValue("--c") }));
        expect(r.c === "#d93025" && r.chip === "#d93025", JSON.stringify(r));
    });
    await test("legend chip filters to one value, with-status-only filters to areas with a status", async () => {
        await page.click(".ppt-chip[data-v='MAJOR']");
        let n = await page.evaluate(() => document.querySelectorAll(".ppt-svg [data-id]").length);
        expect(n === 2, "MAJOR shows " + n);
        await page.click(".ppt-chip[data-v='MAJOR']");
        await page.click(".ppt-only");
        n = await page.evaluate(() => document.querySelectorAll(".ppt-svg [data-id]").length);
        expect(n === 5, "with status only shows " + n);
        await page.click(".ppt-only");
        n = await page.evaluate(() => document.querySelectorAll(".ppt-svg [data-id]").length);
        expect(n === 21, "back to all " + n);
    });
    await test("search highlights matches, Enter zooms to the first", async () => {
        await page.fill(".ppt-q", "handle");
        await page.waitForTimeout(250);
        const r = await page.evaluate(() => ({ n: document.querySelector(".ppt-qn").textContent, m: document.querySelectorAll(".is-match").length }));
        expect(r.n === "4" && r.m === 4, JSON.stringify(r));
        const z0 = await page.evaluate(() => PPT.z);
        await page.press(".ppt-q", "Enter");
        await page.waitForTimeout(60);
        const z1 = await page.evaluate(() => PPT.z);
        expect(z1 > z0 * 1.5, `zoom ${z0} -> ${z1}`);
        await shot(page, "car-search.png");
        await page.press(".ppt-q", "Escape");
        await page.click(".ppt-fit");
    });
    await test("search box: icon, text, count and buttons all inside the field (with the UT .fa rule)", async () => {
        await page.fill(".ppt-q", "handle");
        await page.waitForTimeout(250);
        const r = await page.evaluate(() => {
            const box = document.querySelector(".ppt-search").getBoundingClientRect(), inside = e => { const b = e.getBoundingClientRect(); return b.left >= box.left - 0.5 && b.right <= box.right + 0.5 && b.top >= box.top - 0.5 && b.bottom <= box.bottom + 0.5; };
            const ic = document.querySelector(".ppt-search-i"), q = document.querySelector(".ppt-q");
            return { icon: inside(ic), input: inside(q), iconLeftOfText: ic.getBoundingClientRect().right <= q.getBoundingClientRect().left + 1,
                     btns: [...document.querySelectorAll(".ppt-qb")].filter(b => !b.hidden).map(b => inside(b)), n: document.querySelector(".ppt-qn").textContent };
        });
        expect(r.icon && r.input && r.iconLeftOfText && r.btns.length === 3 && r.btns.every(Boolean) && r.n === "4", JSON.stringify(r));
    });
    await test("search buttons: next/previous walk the matches, clear empties the field", async () => {
        await page.click(".ppt-qnext");
        await page.click(".ppt-qnext");
        let n = await page.evaluate(() => document.querySelector(".ppt-qn").textContent);
        expect(n === "2 / 4", "after 2x next " + n);
        await page.click(".ppt-qprev");
        await page.click(".ppt-qprev");
        n = await page.evaluate(() => document.querySelector(".ppt-qn").textContent);
        expect(n === "4 / 4", "after 2x prev " + n);
        await page.click(".ppt-qx");
        const r = await page.evaluate(() => ({ v: document.querySelector(".ppt-q").value, m: document.querySelectorAll(".is-match").length, x: document.querySelector(".ppt-qx").hidden, f: document.activeElement.className }));
        expect(r.v === "" && r.m === 0 && r.x && r.f === "ppt-q", JSON.stringify(r));
        await page.click(".ppt-fit");
    });
    await test("mouse wheel in lines (Firefox) zooms as much as in pixels", async () => {
        const r = await page.evaluate(() => {
            const b = PPT.vp.getBoundingClientRect(), z0 = PPT.z;
            PPT.vp.dispatchEvent(new WheelEvent("wheel", { deltaY: -3, deltaMode: 1, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2, bubbles: true, cancelable: true }));
            const z1 = PPT.z;
            PPT.fit(true);
            return { k: z1 / z0 };
        });
        expect(r.k > 1.2, JSON.stringify(r));
    });
    await test("full screen without the Fullscreen API covers the window, Esc leaves it", async () => {
        const r = await page.evaluate(() => {
            PPT.setPseudoFull(true);
            const b = PPT.root.getBoundingClientRect(), on = { w: b.width, h: b.height, lock: document.documentElement.classList.contains("ppt-lock"), icon: !!document.querySelector(".ppt-full .fa-compress") };
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
            return Object.assign(on, { iw: innerWidth, ih: innerHeight, off: !PPT.root.classList.contains("is-pseudo") && !document.documentElement.classList.contains("ppt-lock") });
        });
        expect(Math.abs(r.w - r.iw) < 2 && Math.abs(r.h - r.ih) < 2 && r.lock && r.icon && r.off, JSON.stringify(r));
        await page.waitForTimeout(120);
    });
    await test("zoom keeps strokes, pins and labels the same size on screen", async () => {
        const measure = () => page.evaluate(() => {
            const e = document.querySelector(`[data-id="${PPT.find("ROOF").id}"]`);
            const sw = parseFloat(getComputedStyle(e).strokeWidth);
            return { k: +getComputedStyle(PPT.root).getPropertyValue("--ppt-k"), sw, z: PPT.z, ve: e.getAttribute("vector-effect") };
        });
        const a = await measure();
        await page.evaluate(() => { PPT.zoomAt(4, innerWidth / 2, 300); });
        const b = await measure();
        expect(Math.abs(b.k - 1 / b.z) < 1e-3, JSON.stringify(b));
        await shot(page, "car-zoom.png");
        void a;
        await page.click(".ppt-fit");
    });
    await test("double-click handling does not swallow single clicks when no double-click action", async () => {
        const before = (await log(page)).redirects.length;
        await clickAt(page, await at(page, "TRUNK"));
        await page.waitForTimeout(100);
        expect((await log(page)).redirects.length === before + 1, "one redirect");
    });
    await test("region API: getShapes, select, highlight, getStatusCounts, setMode", async () => {
        const r = await page.evaluate(() => {
            const api = apex.region("R1");
            const shapes = api.getShapes();
            api.highlight(["HOOD", "ROOF"]);
            const hl = document.querySelectorAll(".is-match").length;
            api.clearHighlight();
            const c = api.getStatusCounts();
            const z0 = PPT.z, zl = api.zoomTo(["HOOD", "TRUNK"]), z1 = PPT.z;
            PPT.fit();
            if (!zl || !(z1 >= z0)) { throw new Error("zoomTo list " + zl + " " + z0 + " -> " + z1); }
            return { n: shapes.length, door: api.getShape("DOOR_FL").status, all: Object.values(c).reduce((a, b) => a + b, 0), hl, mode: api.getMode(), v: api.version };
        });
        expect(r.n === 21 && r.door === "MAJOR" && r.all === 5 && r.hl === 2 && r.mode === "view" && /^\d+\.\d+\.\d+/.test(r.v), JSON.stringify(r));
    });
    await shot(page, "car.png");

    // ---------------------------------------------------------------------------------------- editing
    console.log("car: editing (Save To = Table)");
    await test("edit mode shows tools, side panel and the area tree", async () => {
        await page.click(".ppt-edit");
        const r = await page.evaluate(() => ({ mode: PPT.mode, tools: !document.querySelector(".ppt-tools").hidden, side: !document.querySelector(".ppt-side").hidden,
            rows: document.querySelectorAll(".ppt-ti").length, only: document.querySelector(".ppt-only").hidden }));
        expect(r.mode === "edit" && r.tools && r.side && r.rows === 21 && r.only, JSON.stringify(r));
    });
    await test("draw a rectangle inside a door: it becomes its sub-area", async () => {
        await page.click(".ppt-tool[data-tool='rect']");
        const door = await page.evaluate(() => { const b = pinPoint._geo.bbox(PPT.find("DOOR_RR")); return [b.x1, b.y1, b.x2, b.y2]; });
        const a = await pct(page, door[0] + (door[2] - door[0]) * 0.55, door[1] + (door[3] - door[1]) * 0.3);
        const b = await pct(page, door[0] + (door[2] - door[0]) * 0.85, door[1] + (door[3] - door[1]) * 0.7);
        await page.mouse.move(a[0], a[1]); await page.mouse.down();
        await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 3 }); await page.mouse.move(b[0], b[1], { steps: 3 });
        await page.mouse.up();
        await page.waitForTimeout(80);
        const r = await page.evaluate(() => { const s = PPT.byId[PPT.sel]; return { n: PPT.shapes.length, type: s && s.type, parent: s && s.parent, door: PPT.find("DOOR_RR").id, isNew: s && s.isNew, changed: PPT.isChanged() }; });
        expect(r.n === 22 && r.type === "rect" && r.parent === r.door && r.isNew && r.changed, JSON.stringify(r));
    });
    await test("label it in the side panel (pick from the label list)", async () => {
        const inp = page.locator(".ppt-side .ppt-f-label");
        await inp.fill("Dent marker");
        await inp.press("Tab");
        const r = await page.evaluate(() => ({ la: PPT.byId[PPT.sel].label, tree: [...document.querySelectorAll(".ppt-ti-l")].some(e => e.textContent === "Dent marker"),
            dl: document.querySelectorAll(".ppt-side datalist option").length }));
        expect(r.la === "Dent marker" && r.tree && r.dl === 3, JSON.stringify(r));
    });
    await test("draw a polygon (3 clicks + double-click) and a pin", async () => {
        await page.click(".ppt-tool[data-tool='polygon']");
        for (const [x, y] of [[3, 80], [12, 80], [8, 92]]) { const c = await pct(page, x, y); await page.mouse.click(c[0], c[1]); await page.waitForTimeout(40); }
        const c = await pct(page, 8, 92);
        await page.mouse.dblclick(c[0], c[1]);
        await page.waitForTimeout(80);
        let r = await page.evaluate(() => PPT.shapes.filter(s => s.isNew).map(s => s.type + s.pts.length));
        expect(r.includes("polygon3"), JSON.stringify(r));
        await page.click(".ppt-tool[data-tool='pin']");
        const p = await pct(page, 95, 8);
        await page.mouse.click(p[0], p[1]);
        await page.waitForTimeout(80);
        r = await page.evaluate(() => PPT.shapes.filter(s => s.isNew).map(s => s.type));
        expect(r.filter(t => t === "pin").length === 1, JSON.stringify(r));
    });
    await test("undo and redo", async () => {
        const n0 = await page.evaluate(() => PPT.shapes.length);
        await page.click(".ppt-undo");
        const n1 = await page.evaluate(() => PPT.shapes.length);
        await page.click(".ppt-redo");
        const n2 = await page.evaluate(() => PPT.shapes.length);
        expect(n1 === n0 - 1 && n2 === n0, `${n0} ${n1} ${n2}`);
    });
    await test("move an existing area with the mouse", async () => {
        await page.click(".ppt-tool[data-tool='select']");
        const before = await page.evaluate(() => PPT.find("ROOF").pts.map(p => p.slice()));
        const xy = await at(page, "ROOF");
        await page.mouse.move(xy[0], xy[1]); await page.mouse.down();
        await page.mouse.move(xy[0] + 20, xy[1] + 10, { steps: 4 }); await page.mouse.up();
        await page.waitForTimeout(60);
        const after = await page.evaluate(() => PPT.find("ROOF").pts);
        expect(after[0][0] > before[0][0] && after[0][1] > before[0][1], JSON.stringify([before, after]));
    });
    await test("delete an area with sub-areas asks first and removes them all", async () => {
        page.once("dialog", d => d.accept());
        await page.evaluate(() => PPT.select(PPT.find("DOOR_FR").id));
        await page.click(".ppt-del");
        await page.waitForTimeout(60);
        const r = await page.evaluate(() => ["DOOR_FR", "DOOR_FR_HANDLE", "MIRROR_R"].map(c => !!PPT.find(c)));
        expect(r.join() === "false,false,false", r.join());
    });
    await test("save sends deletes, inserts (parents first) and updates; new ids come back", async () => {
        await page.click(".ppt-save");
        await page.waitForTimeout(400);
        const l = await log(page);
        const ch = l.saves.at(-1);
        const ops = ch.map(c => c.op).join("") || "(no changes) " + l.saves.length + " " + JSON.stringify(l.errors);
        expect(/^D{3}I{3}U+$/.test(ops), ops);
        const ins = ch.filter(c => c.op === "I");
        expect(ins.every(c => c.id.startsWith("~")), JSON.stringify(ins.map(c => c.id)));
        const dent = ins.find(c => c.la === "Dent marker");
        expect(dent && dent.pa && !dent.pa.startsWith("~") && JSON.parse(dent.sh).type === "rect", JSON.stringify(dent));
        const r = await page.evaluate(() => ({ changed: PPT.isChanged(), n: PPT.shapes.length, dent: PPT.shapes.find(s => s.label === "Dent marker"), st: document.querySelector(".ppt-status").textContent }));
        expect(!r.changed && r.n === 21 && r.dent && /^\d+$/.test(r.dent.id) && r.st === "Saved", JSON.stringify({ ...r, dent: r.dent && r.dent.id }));
        expect(l.events.some(e => e.name === "pinpoint_save"), "save event");
    });
    await test("discard brings back the saved state", async () => {
        await page.evaluate(() => PPT.select(PPT.find("HOOD").id));
        await page.click(".ppt-del");
        expect(await page.evaluate(() => !PPT.find("HOOD")), "deleted");
        page.once("dialog", d => d.accept());
        await page.click(".ppt-discard");
        expect(await page.evaluate(() => !!PPT.find("HOOD") && !PPT.isChanged()), "restored");
    });
    await test("a region refresh with unsaved changes asks first and keeps them when declined", async () => {
        await page.evaluate(() => PPT.select(PPT.find("HOOD").id));
        await page.click(".ppt-del");
        page.once("dialog", d => d.dismiss());
        const r = await page.evaluate(async () => { const ok = await apex.region("R1").refresh(); return { ok, kept: !PPT.find("HOOD") && PPT.isChanged() }; });
        expect(r.ok === false && r.kept, JSON.stringify(r));
        page.once("dialog", d => d.accept());
        await page.click(".ppt-discard");
    });
    await shot(page, "car-edit.png");
    await test("leaving edit mode returns to the view", async () => {
        await page.click(".ppt-edit");
        expect(await page.evaluate(() => PPT.mode === "view" && document.querySelector(".ppt-tools").hidden), "view");
    });
    await ctx.close();
}

console.log("car: click sets items, double-click opens the link");
{
    const { page, ctx } = await open("carItems");
    await test("single click sets the page items (code, path, status, badge)", async () => {
        await clickAt(page, await at(page, "DOOR_FL"));
        await page.waitForTimeout(400);
        const l = await log(page);
        expect(l.items.P1_AREA === "DOOR_FL" && l.items.P1_LABEL === "Front-left door" && l.items.P1_FLAG === "MAJOR" && l.items.P1_N === "", JSON.stringify(l.items));
        expect(!l.redirects.length, "no link on single click");
    });
    await test("double click opens the link (single click action not fired twice)", async () => {
        const xy = await at(page, "ROOF");
        await page.mouse.dblclick(xy[0], xy[1]);
        await page.waitForTimeout(400);
        const l = await log(page);
        expect(l.redirects.length === 1 && l.redirects[0].endsWith("ROOF,"), JSON.stringify(l.redirects));
        expect(l.items.P1_AREA === "DOOR_FL", "items unchanged: " + l.items.P1_AREA);
        expect(l.events.some(e => e.name === "pinpoint_dblclick" && e.data.code === "ROOF"), "dblclick event");
    });
    await ctx.close();
}

console.log("site plan (URL source, pins, status column)");
{
    const { page, ctx } = await open("site");
    await test("48 pins with status colours and a 4-value legend (VACANT gets an automatic colour)", async () => {
        const r = await page.evaluate(() => ({ pins: document.querySelectorAll(".ppt-pin").length,
            legend: [...document.querySelectorAll(".ppt-chip")].map(b => b.dataset.v), labels: document.querySelectorAll(".ppt-label").length,
            vacant: document.querySelector(".ppt-chip[data-v='VACANT']").style.getPropertyValue("--c"),
            soldBg: document.querySelector(".ppt-chip[data-v='SOLD']").style.getPropertyValue("--bg") }));
        expect(r.pins === 48 && r.legend.join() === "AVAILABLE,RESERVED,SOLD,VACANT" && r.labels === 0, JSON.stringify(r));
        expect(/^#/.test(r.vacant) && r.soldBg === "#fad2cf", JSON.stringify(r));
    });
    await test("tooltip template with #TOKENS#", async () => {
        const xy = await page.evaluate(() => { const r = document.querySelector(".ppt-pin").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 3]; });
        await page.mouse.move(xy[0], xy[1]);
        await page.waitForTimeout(80);
        const t = await page.evaluate(() => document.querySelector(".ppt-tip").innerHTML);
        expect(/<b>Unit A-101<\/b><br>.* - (AVAILABLE|SOLD|RESERVED|VACANT)/.test(t), t);
    });
    await test("clicking a pin sets unit and status items", async () => {
        const xy = await page.evaluate(() => { const e = document.querySelector(`.ppt-pin[data-id="${PPT.find("B-203").id}"]`).getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 3]; });
        await clickAt(page, xy);
        const r = await page.evaluate(() => ({ items: PPT_LOG.items, st: PPT.find("B-203").top.value }));
        expect(r.items.P1_UNIT === "B-203" && r.items.P1_STATUS === r.st, JSON.stringify(r));
    });
    await test("an empty spot clears them (Empty Spot Click = Set Items)", async () => {
        await clickAt(page, await pct(page, 50, 2));
        const l = await log(page);
        expect(l.items.P1_UNIT === "" && l.events.some(e => e.name === "pinpoint_spot_click"), JSON.stringify(l.items));
    });
    await test("filterStatus API shows only SOLD", async () => {
        const r = await page.evaluate(() => { apex.region("R1").filterStatus(["sold"]); const n = document.querySelectorAll(".ppt-pin").length; apex.region("R1").filterStatus([]); return n; });
        const sold = (JSON.parse(readFileSync(join(ROOT, "demo", "seed.json"), "utf8")).results.filter(x => x.file === "SITE" && x.status === "SOLD").length);
        expect(r === sold, `${r} vs ${sold}`);
    });
    await test("a pin with a Font APEX icon keeps the icon inside the pin (with the UT .fa rule)", async () => {
        const r = await page.evaluate(() => {
            const s = PPT.find("B-203"); s.icon = "fa-home"; PPT.render();
            const p = s.el.getBoundingClientRect(), i = s.el.querySelector(".ppt-pin-fa").getBoundingClientRect();
            const cx = i.left + i.width / 2, cy = i.top + i.height / 2;
            s.icon = null; PPT.render();
            return { inside: cx > p.left && cx < p.right && cy > p.top && cy < p.top + p.height * 0.7, p: [p.left, p.top, p.width, p.height], i: [i.left, i.top, i.width, i.height] };
        });
        expect(r.inside, JSON.stringify(r));
    });
    await shot(page, "site.png");
    await ctx.close();
}

console.log("floor plan (PDF, two pages, editing)");
{
    const { page, ctx } = await open("floor");
    await test("PDF renders page 1 of 2 with its 13 rooms", async () => {
        await page.waitForTimeout(500);
        const r = await page.evaluate(() => {
            const c = document.querySelector(".ppt-canvas");
            const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data;
            let ink = 0; for (let i = 0; i < d.length; i += 4 * 97) { if (d[i] < 200) { ink++; } }
            return { pages: PPT.pages, page: PPT.page, pageno: document.querySelector(".ppt-pageno").textContent, shapes: document.querySelectorAll(".ppt-svg [data-id]").length, ink, cw: c.width };
        });
        expect(r.pages === 2 && r.page === 1 && r.pageno === "Page 1 / 2" && r.shapes === 13 && r.ink > 50, JSON.stringify(r));
    });
    await test("a repaint while a page is drawn does not leave the page change waiting", async () => {
        const r = await page.evaluate(async () => {
            const orig = PPT.paintPdf; let once = true;
            PPT.paintPdf = function (now) { const p = orig.call(this, now); if (now && once) { once = false; this.res = 0; orig.call(this, false); } return p; };
            const out = await Promise.race([PPT.setPage(2).then(() => "ok"), new Promise(res => setTimeout(() => res("hang"), 5000))]);
            PPT.paintPdf = orig;
            const n = document.querySelectorAll(".ppt-svg [data-id]").length;
            await PPT.setPage(1);
            return { out, n };
        });
        expect(r.out === "ok" && r.n === 12, JSON.stringify(r));
    });
    await test("next page shows the first floor's 12 rooms and fires page_change", async () => {
        await page.click(".ppt-next");
        await page.waitForTimeout(600);
        const r = await page.evaluate(() => ({ page: PPT.page, n: document.querySelectorAll(".ppt-svg [data-id]").length, ev: PPT_LOG.events.some(e => e.name === "pinpoint_page_change") }));
        expect(r.page === 2 && r.n === 12 && r.ev, JSON.stringify(r));
    });
    await test("click a room sets room, x, y and page items", async () => {
        await clickAt(page, await at(page, "F-BRD"));
        const l = await log(page);
        expect(l.items.P1_ROOM === "F-BRD" && l.items.P1_PAGE === "2" && +l.items.P1_X > 0, JSON.stringify(l.items));
    });
    await test("PDF stays sharp when zoomed (re-rendered at a higher resolution)", async () => {
        const w0 = await page.evaluate(() => document.querySelector(".ppt-canvas").width);
        await page.evaluate(() => PPT.zoomAt(3, innerWidth / 2, 300));
        await page.waitForTimeout(800);
        const w1 = await page.evaluate(() => document.querySelector(".ppt-canvas").width);
        expect(w1 > w0 * 2, `${w0} -> ${w1}`);
        await shot(page, "floor-zoom.png");
        await page.click(".ppt-fit");
    });
    await test("search finds rooms on the other page and goes there", async () => {
        await page.fill(".ppt-q", "server");
        await page.press(".ppt-q", "Enter");
        await page.waitForTimeout(700);
        expect(await page.evaluate(() => PPT.page === 1), "page 1");
        await page.press(".ppt-q", "Escape");
    });
    await test("draw a room on page 1 and save it with PAGE_NO 1", async () => {
        await page.click(".ppt-fit");
        await page.click(".ppt-edit");
        await page.click(".ppt-tool[data-tool='ellipse']");
        const a = await pct(page, 2, 2), b = await pct(page, 6, 9);
        await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 4 }); await page.mouse.up();
        await page.click(".ppt-save");
        await page.waitForTimeout(400);
        const ch = (await log(page)).saves.at(-1);
        expect(ch.length === 1 && ch[0].op === "I" && ch[0].pg === 1 && JSON.parse(ch[0].sh).type === "ellipse", JSON.stringify(ch));
    });
    await shot(page, "floor-edit.png");
    await ctx.close();
}

console.log("Save To = Page Item, blank canvas, no file, errors");
{
    const { page, ctx } = await open("item");
    await test("starts in edit mode; changes are written to the item as JSON", async () => {
        expect(await page.evaluate(() => PPT.mode === "edit" && !document.querySelector(".ppt-save")), "edit, no save button");
        await page.click(".ppt-tool[data-tool='pin']");
        await clickAt(page, await pct(page, 50, 5));
        const v = JSON.parse((await log(page)).items.P1_JSON);
        const n = v.find(x => x.id === null);
        expect(v.length === 22 && n && n.shape.type === "pin" && n.ref.startsWith("~"), JSON.stringify(n));
    });
    await ctx.close();
}
{
    const { page, ctx } = await open("blank");
    await test("no file: a blank canvas where pins can be placed", async () => {
        const r = await page.evaluate(() => ({ blank: !!document.querySelector(".ppt-blank"), W: PPT.W, tools: [...document.querySelectorAll(".ppt-tool")].map(b => b.dataset.tool) }));
        expect(r.blank && r.W === 1000 && r.tools.join() === "select,pin", JSON.stringify(r));
    });
    await ctx.close();
}
{
    const { page, ctx } = await open("nofile");
    await test("file query returns nothing: the No Data message", async () => {
        const t = await page.evaluate(() => document.querySelector(".ppt-msg").textContent);
        expect(/No areas yet/.test(t), t);
    });
    await ctx.close();
}
{
    const { page, ctx } = await open("broken");
    await page.waitForTimeout(300);
    await test("data request refused: an error message, no exception", async () => {
        const t = await page.evaluate(() => document.querySelector(".ppt-msg").textContent);
        expect(/could not be loaded/.test(t), t);
    });
    await ctx.close();
}

console.log("review 2: files, legend, keyboard, touch, editing order and conflicts");
{
    const { page, ctx } = await open("car");
    await test("an SVG with only a viewBox, picked as a file, keeps its shape (no .svg in the URL)", async () => {
        const r = await page.evaluate(async () => {
            const b = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100"><rect width="400" height="100" fill="#ccc"/></svg>'], { type: "image/svg+xml" });
            await PPT.setFile(b);
            return { W: PPT.W, H: PPT.H, local: PPT.localFile };
        });
        expect(r.W === 1200 && Math.abs(r.H - 300) < 1 && r.local, JSON.stringify(r));
    });
    await test("refresh keeps a picked file while the File Query returns the same file", async () => {
        const r = await page.evaluate(async () => { await PPT.refresh(); return { W: PPT.W, local: PPT.localFile }; });
        expect(r.W === 1200 && r.local, JSON.stringify(r));
    });
    await test("refresh loads the server file again when the File Query returns another one", async () => {
        const r = await page.evaluate(async () => {
            Object.assign(PPT_DB().scenario, { fileKey: "site-plan.svg", mime: "image/svg+xml" });
            await PPT.refresh();
            return { W: PPT.W, H: PPT.H, local: PPT.localFile };
        });
        expect(r.W === 1400 && Math.abs(r.H - 900) < 0.01 && !r.local, JSON.stringify(r));
    });
    await test("status colours that are not one colour are ignored (no CSS injection)", async () => {
        const r = await page.evaluate(async () => {
            PPT_DB().scenario.colors.MAJOR = ["red;background-image:url(/x)", "blue}"];
            await PPT.refresh();
            const chip = [...document.querySelectorAll(".ppt-chip")].find(b => /MAJOR/.test(b.textContent));
            return { style: chip.getAttribute("style"), c: PPT.find("DOOR_FL").stColor, auto: PPT.colorOf(PPT.find("DOOR_FL")) };
        });
        expect(!/url|background-image|\}/.test(r.style) && r.c === null && /^#/.test(r.auto), JSON.stringify(r));
    });
    await test("legend: All clears a filter, also when its value is not on the current page", async () => {
        await page.evaluate(() => PPT.filterStatus(["NOT_HERE"]));
        let r = await page.evaluate(() => ({ all: !!document.querySelector(".ppt-chip-all"), legend: !document.querySelector(".ppt-legend").hidden,
            shown: document.querySelectorAll(".ppt-svg [data-id]").length }));
        expect(r.all && r.legend && r.shown === 0, JSON.stringify(r));
        await page.click(".ppt-chip-all");
        r = await page.evaluate(() => ({ all: !!document.querySelector(".ppt-chip-all"), shown: document.querySelectorAll(".ppt-svg [data-id]").length,
            ev: PPT_LOG.events.filter(e => e.name === "pinpoint_filter").at(-1) }));
        expect(!r.all && r.shown === 21 && r.ev && r.ev.data.values.length === 0, JSON.stringify(r));
    });
    await test("keyboard: one Tab stop for all areas, arrow keys go to the next area", async () => {
        await page.click(".ppt-fit");
        const n = await page.evaluate(() => document.querySelectorAll(".ppt [tabindex='0'][data-id]").length);
        expect(n === 1, "tab stops " + n);
        await page.evaluate(() => document.querySelector(".ppt [tabindex='0'][data-id]").focus());
        const a = await page.evaluate(() => document.activeElement.getAttribute("data-id"));
        await page.keyboard.press("ArrowRight");
        const b = await page.evaluate(() => ({ id: document.activeElement.getAttribute("data-id"), tab: document.querySelectorAll(".ppt [tabindex='0'][data-id]").length }));
        expect(b.id && b.id !== a && b.tab === 1, JSON.stringify([a, b]));
        await page.keyboard.press("Enter");
        await page.waitForTimeout(80);
        const still = await page.evaluate(() => document.activeElement.getAttribute("data-id"));
        expect(still === b.id, "focus kept after a redraw: " + still);
    });
    await test("touch: the page scrolls over the fitted plan (pan-y), not once zoomed in or in edit mode", async () => {
        await page.click(".ppt-fit");
        const t0 = await page.evaluate(() => getComputedStyle(PPT.vp).touchAction);
        await page.click(".ppt-zin");
        const t1 = await page.evaluate(() => getComputedStyle(PPT.vp).touchAction);
        await page.click(".ppt-fit");
        await page.click(".ppt-edit");
        const t2 = await page.evaluate(() => getComputedStyle(PPT.vp).touchAction);
        await page.click(".ppt-edit");
        expect(t0 === "pan-y" && t1 === "none" && t2 === "none", [t0, t1, t2].join());
    });
    await test("zoomTo is not undone by a resize (the view is no longer 'fitted')", async () => {
        const r = await page.evaluate(async () => {
            PPT.zoomTo("DOOR_FL_HANDLE");
            const z = PPT.z;
            PPT.root.style.width = "900px";
            await new Promise(r => setTimeout(r, 120));
            const z2 = PPT.z;
            PPT.root.style.width = "";
            await new Promise(r => setTimeout(r, 120));
            return { z, z2, fit: PPT.fitZoom() };
        });
        expect(r.z === r.z2 && r.z > r.fit * 1.2, JSON.stringify(r));
        await page.click(".ppt-fit");
    });
    await test("zoomed in, a narrower region keeps the same spot in the middle; Edit's side panel too", async () => {
        const r = await page.evaluate(async () => {
            const mid = () => { const b = PPT.vp.getBoundingClientRect(); return PPT.toPct(b.left + b.width / 2, b.top + b.height / 2).map(v => +v.toFixed(2)); };
            const wait = () => new Promise(r => setTimeout(r, 120));
            PPT.zoomTo("DOOR_FL_HANDLE");
            const a = mid();
            PPT.root.style.width = "800px"; await wait();
            const b = mid();
            PPT.root.style.width = ""; await wait();
            PPT.root.querySelector(".ppt-edit").click(); await wait();
            const c = mid();
            PPT.root.querySelector(".ppt-edit").click(); await wait();
            return { a, b, c };
        });
        const d = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1]);
        expect(d(r.a, r.b) < 0.5 && d(r.a, r.c) < 0.5, JSON.stringify(r));
        await page.click(".ppt-fit");
    });
    await test("touch: a one-finger swipe over the fitted plan leaves it fitted (the next swipe scrolls the page again)", async () => {
        await page.click(".ppt-fit");
        const r = await page.evaluate(() => {
            const b = PPT.vp.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, o = { pointerType: "touch", pointerId: 7, bubbles: true, isPrimary: true };
            const before = [PPT.px, PPT.py];
            PPT.vp.dispatchEvent(new PointerEvent("pointerdown", Object.assign({ clientX: x, clientY: y }, o)));
            for (let i = 1; i <= 5; i++) { PPT.vp.dispatchEvent(new PointerEvent("pointermove", Object.assign({ clientX: x + i * 6, clientY: y - i * 20 }, o))); }
            PPT.vp.dispatchEvent(new PointerEvent("pointercancel", Object.assign({ clientX: x + 30, clientY: y - 100 }, o)));
            return { moved: Math.hypot(PPT.px - before[0], PPT.py - before[1]), fitted: PPT.fitted, coop: PPT.root.classList.contains("is-coop") };
        });
        expect(r.moved < 0.01 && r.fitted && r.coop, JSON.stringify(r));
    });
    await test("zoom buttons are greyed out at the limits and work again after", async () => {
        const st = () => page.evaluate(() => [".ppt-zout", ".ppt-zin"].map(s => PPT.root.querySelector(s).getAttribute("aria-disabled")).join());
        const s0 = await st();
        await page.evaluate(() => { for (let i = 0; i < 30; i++) { PPT.root.querySelector(".ppt-zin").click(); } });
        const s1 = await st();
        await page.evaluate(() => { for (let i = 0; i < 40; i++) { PPT.root.querySelector(".ppt-zout").click(); } });
        const s2 = await st();
        await page.click(".ppt-fit");
        expect(s0 === "false,false" && s1 === "false,true" && s2 === "true,false", [s0, s1, s2].join(" | "));
    });
    await test("an area moved out of its parent, then the parent deleted: saved in an order the table accepts", async () => {
        await page.click(".ppt-edit");
        await page.evaluate(() => {
            const h = PPT.find("DOOR_RL_HANDLE"); PPT.select(h.id); PPT.beginChange(); h.parent = null; PPT.endChange();
            PPT.select(PPT.find("DOOR_RL").id);
        });
        await page.click(".ppt-del");
        await page.click(".ppt-save");
        await page.waitForTimeout(400);
        const r = await page.evaluate(() => ({ ops: PPT_LOG.saves.at(-1).map(c => c.op + c.id).join(" "), handle: !!PPT.find("DOOR_RL_HANDLE"),
            door: !!PPT.find("DOOR_RL"), changed: PPT.isChanged(), errors: PPT_LOG.errors.slice() }));
        expect(/^U12 D11/.test(r.ops) && r.handle && !r.door && !r.changed && !r.errors.length, JSON.stringify(r));
    });
    await test("save conflict: a row changed by someone else since it was loaded is refused, the edit is kept", async () => {
        await page.evaluate(() => {
            PPT_DB().areas.find(a => a.CODE === "TRUNK").LABEL = "Boot (changed elsewhere)";
            const t = PPT.find("TRUNK"); PPT.select(t.id); PPT.beginChange(); t.label = "Trunk lid"; PPT.endChange();
        });
        await page.click(".ppt-save");
        await page.waitForTimeout(400);
        const r = await page.evaluate(() => ({ err: PPT_LOG.errors.at(-1), changed: PPT.isChanged(), label: PPT.find("TRUNK").label }));
        expect(/Someone else changed/.test(r.err) && r.changed && r.label === "Trunk lid", JSON.stringify(r));
        page.once("dialog", d => d.accept());
        await page.click(".ppt-discard");
    });
    await test("saved, but the reload fails: no error for the save and nothing saved twice", async () => {
        await page.evaluate(() => {
            const t = PPT.find("ROOF"); PPT.select(t.id); PPT.beginChange(); t.label = "Roof panel"; PPT.endChange();
        });
        await page.evaluate(() => { PPT_DB().scenario.failOn = null; });
        const before = await page.evaluate(() => PPT_LOG.errors.length);
        await page.evaluate(() => {
            const orig = apex.server.plugin;
            apex.server.plugin = function (id, data, o) { if (data.x01 === "DATA") { apex.server.plugin = orig; PPT_DB().scenario.failOn = "DATA"; } return orig(id, data, o); };
        });
        const ok = await page.evaluate(() => PPT.save());
        await page.evaluate(() => { PPT_DB().scenario.failOn = null; });
        const r = await page.evaluate(() => ({ changed: PPT.isChanged(), st: document.querySelector(".ppt-status").textContent, errs: PPT_LOG.errors.length }));
        expect(ok === true && !r.changed && r.st === "Saved" && r.errs === before, JSON.stringify({ ok, ...r, before }));
        await page.click(".ppt-edit");
    });
    await ctx.close();
}
{
    const { page, ctx } = await open("carPlace");
    await test("a row without a shape is listed under Not on the plan, drawn, and saved as an update", async () => {
        await page.click(".ppt-edit");
        let r = await page.evaluate(() => ({ n: PPT.shapes.length, un: [...document.querySelectorAll("[data-place]")].map(b => b.textContent.trim()) }));
        expect(r.n === 21 && r.un.join() === "Spare wheel", JSON.stringify(r));
        await page.click("[data-place='900']");
        const hint = await page.evaluate(() => document.querySelector(".ppt-hint").textContent);
        expect(/Spare wheel/.test(hint), hint);
        const a = await pct(page, 2, 3), b = await pct(page, 9, 12);
        await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 4 }); await page.mouse.up();
        await page.waitForTimeout(80);
        r = await page.evaluate(() => { const s = PPT.byId["900"]; return { s: s && { isNew: !!s.isNew, code: s.code, type: s.type }, un: document.querySelectorAll("[data-place]").length, changed: PPT.isChanged() }; });
        expect(r.s && !r.s.isNew && r.s.code === "SPARE" && r.un === 0 && r.changed, JSON.stringify(r));
        await page.click(".ppt-undo");
        const back = await page.evaluate(() => ({ un: document.querySelectorAll("[data-place]").length, s: !!PPT.byId["900"] }));
        await page.click(".ppt-redo");
        const again = await page.evaluate(() => ({ un: document.querySelectorAll("[data-place]").length, s: !!PPT.byId["900"] }));
        expect(back.un === 1 && !back.s && again.un === 0 && again.s, "undo/redo " + JSON.stringify([back, again]));
        await page.click(".ppt-save");
        await page.waitForTimeout(400);
        const ch = await page.evaluate(() => PPT_LOG.saves.at(-1));
        expect(ch.length === 1 && ch[0].op === "U" && ch[0].id === "900" && JSON.parse(ch[0].sh).type === "rect", JSON.stringify(ch));
        expect(await page.evaluate(() => !!PPT.byId["900"] && !PPT.isChanged()), "placed after the reload");
    });
    await test("a polygon on a phone: Finish and Cancel buttons, a tap on them adds no corner", async () => {
        await page.click(".ppt-tool[data-tool='polygon']");
        for (const [x, y] of [[40, 40], [50, 40], [45, 50]]) { const c = await pct(page, x, y); await page.mouse.click(c[0], c[1]); await page.waitForTimeout(40); }
        const btns = await page.evaluate(() => [...document.querySelectorAll(".ppt-hint button")].map(b => b.textContent));
        expect(btns.join() === "Cancel,Finish", btns.join());
        await page.click(".ppt-hint .ppt-pfin");
        await page.waitForTimeout(80);
        const r = await page.evaluate(() => { const s = PPT.byId[PPT.sel]; return { t: s && s.type, n: s && s.pts.length, btn: document.querySelectorAll(".ppt-hint button").length }; });
        expect(r.t === "polygon" && r.n === 3 && r.btn === 0, JSON.stringify(r));
    });
    await ctx.close();
}
{
    const { page, ctx } = await open("carNoEdit");
    await test("editing refused by the server: no Edit button", async () => {
        const r = await page.evaluate(() => ({ hidden: document.querySelector(".ppt-edit").hidden, mode: (PPT.setMode("edit"), PPT.mode) }));
        expect(r.hidden && r.mode === "view", JSON.stringify(r));
    });
    await ctx.close();
}
{
    const { page, ctx } = await open("carEllipse");
    await test("Add a sub-area uses a drawing tool that the Shapes attribute allows", async () => {
        await page.evaluate(() => PPT.select(PPT.find("HOOD").id));
        await page.click(".ppt-f-sub");
        expect(await page.evaluate(() => PPT.tool) === "ellipse", "tool");
    });
    await ctx.close();
}
{
    const { page, ctx } = await open("download");
    await page.waitForTimeout(1500);
    await test("a File URL without a file type that returns a PDF is shown as a PDF", async () => {
        const r = await page.evaluate(() => ({ pdf: !!PPT.pdf, pages: PPT.pages, canvas: !!document.querySelector(".ppt-canvas"), msg: document.querySelector(".ppt-msg").hidden }));
        expect(r.pdf && r.pages === 2 && r.canvas && r.msg, JSON.stringify(r));
    });
    await ctx.close();
}

console.log("review 3: PDF pages");
{
    const { page, ctx } = await open("floorNoPage");
    await test("without a PDF Page Column, drawing on page 2 is refused with a message; page 1 still works", async () => {
        await page.click(".ppt-edit");
        await page.evaluate(() => PPT.setPage(2));
        await page.waitForTimeout(500);
        await page.click(".ppt-tool[data-tool='rect']");
        const a = await pct(page, 40, 40), b = await pct(page, 50, 50);
        await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 4 }); await page.mouse.up();
        const r2 = await page.evaluate(() => ({ n: PPT.shapes.filter(s => s.isNew).length, hint: document.querySelector(".ppt-hint").textContent }));
        await page.evaluate(() => PPT.setPage(1));
        await page.waitForTimeout(500);
        await page.click(".ppt-tool[data-tool='rect']");
        const c = await pct(page, 2, 2), e = await pct(page, 6, 9);
        await page.mouse.move(c[0], c[1]); await page.mouse.down(); await page.mouse.move(e[0], e[1], { steps: 4 }); await page.mouse.up();
        const r1 = await page.evaluate(() => PPT.shapes.filter(s => s.isNew).length);
        expect(r2.n === 0 && /only be drawn on page 1/.test(r2.hint) && r1 === 1, JSON.stringify({ r2, r1 }));
    });
    await ctx.close();
}
{
    const { page, ctx } = await open("floorLost");
    await test("an area on page 5 of a 2-page PDF is reported and listed under Not on the plan", async () => {
        const r = await page.evaluate(() => ({ hint: document.querySelector(".ppt-hint").textContent, lost: PPT.lost().map(s => s.code) }));
        await page.click(".ppt-edit");
        const un = await page.evaluate(() => [...document.querySelectorAll(".ppt-unplaced [data-place]")].map(b => b.textContent));
        expect(/Areas on pages this plan does not have: 1/.test(r.hint) && r.lost.join() === "X-OLD" && un.join() === "Old annex", JSON.stringify({ r, un }));
    });
    await test("drawing it again puts it on the current page and saves an update with that page", async () => {
        await page.click(".ppt-unplaced [data-place='901']");
        const a = await pct(page, 60, 60), b = await pct(page, 70, 70);
        await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 4 }); await page.mouse.up();
        const n = await page.evaluate(() => PPT.shapes.filter(s => s.id === "901").length);
        await page.click(".ppt-save");
        await page.waitForTimeout(400);
        const ch = (await log(page)).saves.at(-1);
        expect(n === 1 && ch.length === 1 && ch[0].op === "U" && ch[0].id === "901" && ch[0].pg === 1, JSON.stringify({ n, ch }));
    });
    await test("a parent loop in the data does not hang selecting or moving the area", async () => {
        const r = await page.evaluate(() => {
            PPT.select("902");
            const kids = PPT.descendants("902").map(s => s.code);
            PPT.beginChange(); PPT.moveShape("902", 1, 1); PPT.endChange();
            return { kids, sel: PPT.sel };
        });
        expect(r.kids.join() === "LOOP-B" && r.sel === "902", JSON.stringify(r));
        await page.evaluate(() => PPT.discard(true));
    });
    await test("turning the page clears a selection from the other page (arrow keys and Delete do not change it)", async () => {
        const r = await page.evaluate(async () => {
            PPT.select(PPT.find("G-REC").id);
            const before = JSON.stringify(PPT.find("G-REC").pts);
            await PPT.setPage(2);
            PPT.vp.focus();
            PPT.vp.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
            PPT.vp.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
            const s = PPT.find("G-REC");
            return { sel: PPT.sel, exists: !!s, same: s && JSON.stringify(s.pts) === before, changed: PPT.isChanged() };
        });
        expect(r.sel === null && r.exists && r.same && !r.changed, JSON.stringify(r));
    });
    await test("Inside of lists only the areas of the same page", async () => {
        const r = await page.evaluate(async () => {
            await PPT.setPage(2);
            PPT.select(PPT.find("F-PB1").id);
            const opts = [...document.querySelectorAll(".ppt-f-parent option")].map(o => o.value).filter(Boolean);
            return { opts: opts.map(id => PPT.byId[id].page), n: opts.length };
        });
        expect(r.n > 3 && r.opts.every(p => p === 2), JSON.stringify(r));
    });
    await test("API select() goes to the area's page", async () => {
        const r = await page.evaluate(async () => {
            apex.region("R1").select("G-SRV");
            await new Promise(res => setTimeout(res, 700));
            return { page: PPT.page, ok: PPT.sel === PPT.find("G-SRV").id };
        });
        expect(r.page === 1 && r.ok, JSON.stringify(r));
    });
    await ctx.close();
}

console.log("layout at four widths");
for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844]]) {
    const { page, ctx } = await open("car", { width: w, height: h });
    await test(`car at ${w}px: no horizontal overflow, plan fits`, async () => {
        const r = await page.evaluate(() => {
            const root = PPT.root, vb = PPT.vp.getBoundingClientRect(), sb = PPT.stage.getBoundingClientRect();
            const bars = [...root.querySelectorAll(".ppt-bar")].map(b => b.scrollWidth - b.clientWidth);
            return { over: document.documentElement.scrollWidth - innerWidth, bars, fit: sb.width <= vb.width + 1 && sb.height <= vb.height + 1, vbw: vb.width, vbh: vb.height };
        });
        expect(r.over <= 0 && r.fit && r.vbh > 200, JSON.stringify(r));
    });
    if (w === 390) {
        await test("phone: edit mode side panel stays inside the screen", async () => {
            await page.click(".ppt-edit");
            await page.evaluate(() => PPT.select(PPT.find("HOOD").id));
            const r = await page.evaluate(() => {
                const s = document.querySelector(".ppt-side").getBoundingClientRect();
                return { l: s.left, r: s.right, over: document.documentElement.scrollWidth - innerWidth };
            });
            expect(r.l >= 0 && r.r <= 391 && r.over <= 0, JSON.stringify(r));
            await shot(page, "phone-edit.png");
        });
    }
    await shot(page, `car-${w}.png`);
    await ctx.close();
}

await browser.close();
server.close();
if (errors.length) { console.log("page errors:\n  " + [...new Set(errors)].join("\n  ")); }
console.log(`\n${pass} passed, ${fail} failed${errors.length ? `, ${new Set(errors).size} page errors` : ""}`);
process.exit(fail || errors.length ? 1 : 0);
