// Geometry unit tests: runs the built script in a sandbox and checks pinPoint._geo.
//   node qa/unit.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const src = readFileSync(new URL("../dist/js/pinpoint.js", import.meta.url), "utf8");
const win = {};
vm.runInNewContext(src, { window: win, document: { baseURI: "http://localhost/" } });
const raw = win.pinPoint._geo;
// values from the sandbox have its own Object/Array prototypes: copy them through JSON
const plain = v => (v == null || typeof v !== "object" ? v : JSON.parse(JSON.stringify(v)));
const g = Object.fromEntries(Object.entries(raw).map(([k, f]) => [k, (...a) => plain(f(...a))]));
let n = 0;
const t = (name, fn) => { fn(); n++; };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);

t("parseShape: types and aliases", () => {
    assert.equal(g.parseShape(null), null);
    assert.equal(g.parseShape("not json"), null);
    assert.equal(g.parseShape('{"type":"blob","points":[[1,1]]}'), null);
    assert.deepEqual(g.parseShape('{"type":"rect","points":[[10,20],[30,40]]}'), { type: "rect", pts: [[10, 20], [30, 40]] });
    assert.equal(g.parseShape('{"t":"circle","p":[[1,2],[3,4]]}').type, "ellipse");
    assert.equal(g.parseShape('{"type":"marker","points":[[5,6],[7,8]]}').pts.length, 1);
    assert.equal(g.parseShape({ type: "point", points: [["5", "6"]] }).pts[0][0], 5);
    assert.equal(g.parseShape('{"type":"rect","points":[[1,1]]}'), null, "rect needs two points");
    assert.equal(g.parseShape('{"type":"polygon","points":[[1,1],[2,2]]}'), null, "polygon needs three");
    assert.deepEqual(g.parseShape('{"type":"rect","points":[[-5,120],[50,50],[60,60]]}').pts, [[0, 100], [50, 50]], "clamped and trimmed");
    assert.equal(g.parseShape('{"type":"ellipse","points":[[1,1]]}'), null);
});

t("bbox and centroid", () => {
    const r = { type: "rect", pts: [[30, 40], [10, 20]] };
    assert.deepEqual(g.bbox(r), { x1: 10, y1: 20, x2: 30, y2: 40, w: 20, h: 20 });
    assert.deepEqual(g.centroid(r), [20, 30]);
    assert.deepEqual(g.centroid({ type: "pin", pts: [[7, 9]] }), [7, 9]);
    const tri = { type: "polygon", pts: [[0, 0], [30, 0], [0, 30]] };
    const c = g.centroid(tri);
    near(c[0], 10); near(c[1], 10);
    const L = { type: "polygon", pts: [[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]] };
    const cl = g.centroid(L);
    near(cl[0], 25 / 3, 1e-9); near(cl[1], 25 / 3, 1e-9);
    const flat = { type: "polygon", pts: [[0, 0], [10, 0], [20, 0]] };
    assert.deepEqual(g.centroid(flat), [10, 0], "degenerate polygon falls back to the box");
});

t("inside: rect, ellipse, polygon, pin", () => {
    const r = { type: "rect", pts: [[10, 10], [20, 20]] };
    assert.ok(g.inside(r, 10, 10) && g.inside(r, 15, 19.9));
    assert.ok(!g.inside(r, 21, 15));
    const e = { type: "ellipse", pts: [[0, 0], [20, 10]] };
    assert.ok(g.inside(e, 10, 5));
    assert.ok(!g.inside(e, 1, 1), "corner of the box is outside the ellipse");
    assert.ok(g.inside(e, 19.9, 5));
    const flatE = { type: "ellipse", pts: [[0, 5], [10, 5]] };
    assert.ok(!g.inside(flatE, 5, 5), "zero-height ellipse");
    const L = { type: "polygon", pts: [[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]] };
    assert.ok(g.inside(L, 5, 15));
    assert.ok(!g.inside(L, 15, 15), "notch of the L");
    assert.ok(g.inside(L, 15, 5));
    assert.ok(!g.inside({ type: "pin", pts: [[5, 5]] }, 5, 5), "pins are hit by their marker, not by area");
});

t("shapeJson rounds and round-trips", () => {
    const s = { type: "polygon", pts: [[1 / 3, 2 / 3], [50, 50.1234567891], [99.9999999, 0]] };
    const j = g.shapeJson(s);
    assert.equal(j, '{"type":"polygon","points":[[0.333333,0.666667],[50,50.123457],[100,0]]}');
    assert.deepEqual(g.parseShape(j).pts[1], [50, 50.123457]);
});

t("demo seed shapes all parse and their centre is inside", () => {
    const seed = JSON.parse(readFileSync(new URL("../demo/seed.json", import.meta.url), "utf8"));
    for (const a of seed.areas) {
        const s = g.parseShape(JSON.stringify(a.shape));
        assert.ok(s, a.code);
        if (s.type !== "pin") { const c = g.centroid(s); assert.ok(g.inside(s, c[0], c[1]), `${a.code} centroid inside`); }
    }
    const codes = new Set();
    for (const a of seed.areas) { const k = a.file + ":" + a.code; assert.ok(!codes.has(k), "unique " + k); codes.add(k); }
    for (const r of seed.results) { assert.ok(codes.has(r.file + ":" + r.code), "result area exists " + r.code); }
});

console.log(`unit: ${n} groups passed`);
