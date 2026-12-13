/* A small stand-in for the APEX JavaScript API and the plug-in's AJAX callback, for local tests.
   The "server" keeps the demo areas in memory, so a save followed by a refresh behaves like the real one. */
(function () {
    "use strict";
    var log = window.PPT_LOG = { events: [], items: {}, redirects: [], errors: [], calls: [], saves: [] };
    var regions = {};
    var db = null, nextId = 1000;

    function deferred(fn, ms) {
        var ok = [], ko = [], done = false, val, err;
        setTimeout(function () {
            try { val = fn(); done = "ok"; ok.forEach(function (f) { f(val); }); }
            catch (e) { err = e; done = "ko"; ko.forEach(function (f) { f({}, "error", e.message); }); }
        }, ms == null ? 25 : ms);
        var p = {
            done: function (f) { if (done === "ok") { f(val); } else { ok.push(f); } return p; },
            fail: function (f) { if (done === "ko") { f({}, "error", err.message); } else { ko.push(f); } return p; }
        };
        return p;
    }

    window.PPT_DB = function () { return db; };
    window.PPT_SETUP = function (seed, scenario) {
        db = { scenario: scenario, areas: [], results: [] };
        seed.areas.filter(function (a) { return a.file === scenario.file; }).forEach(function (a) {
            db.areas.push({ AREA_ID: a.key, FILE_ID: a.file, PARENT_ID: a.parent, CODE: a.code, LABEL: a.label,
                SHAPE: JSON.stringify(a.shape), X: a.x, Y: a.y, PAGE_NO: a.page, COLOR: a.color, ICON: a.icon, INFO: a.info });
        });
        (scenario.extra || []).forEach(function (a) { db.areas.push(Object.assign({ FILE_ID: scenario.file }, a)); });
        db.results = seed.results.filter(function (r) { return r.file === scenario.file; }).map(function (r, i) {
            return { RESULT_ID: 500 + i, KEY: r.key, CODE: r.code, STATUS: r.status, DETAILS: r.details, AMOUNT: r.amount };
        });
    };

    var COLS = ["AREA_ID", "PARENT_ID", "CODE", "LABEL", "SHAPE", "X", "Y", "PAGE_NO", "COLOR", "ICON", "INFO",
                "STATUS", "STATUS_COLOR", "STATUS_BG", "BADGE", "RESULT_ID", "DETAILS"];
    // like the demo's region queries: the area's status joined in (claim: worst damage, count as badge when > 1)
    function rk(v) { var i = (db.scenario.rank || []).indexOf(v); return i < 0 ? 99 : i; }
    function statusOf(a) {
        var sc = db.scenario, rs = [];
        if (sc.status === "claim") { rs = db.results.filter(function (r) { return r.CODE === a.CODE && (!sc.claim || r.KEY === sc.claim); }); }
        else if (sc.status === "plain") { rs = db.results.filter(function (r) { return r.CODE === a.CODE; }).slice(0, 1); }
        if (!rs.length) { return { STATUS: null, STATUS_COLOR: null, STATUS_BG: null, BADGE: null, RESULT_ID: null, DETAILS: null }; }
        rs.sort(function (x, y) { return rk(x.STATUS) - rk(y.STATUS); });
        var c = (sc.colors || {})[rs[0].STATUS] || [];
        return { STATUS: rs[0].STATUS, STATUS_COLOR: c[0] || null, STATUS_BG: c[1] || null,
                 BADGE: sc.status === "claim" && rs.length > 1 ? String(rs.length) : null, RESULT_ID: String(rs[0].RESULT_ID),
                 DETAILS: rs.map(function (r) { return r.DETAILS; }).join("; ") };
    }
    function rowsOf() {
        var list = db.areas.map(function (a) { return Object.assign({}, a, statusOf(a)); });
        list.sort(function (x, y) { return (x.STATUS ? rk(x.STATUS) : 100) - (y.STATUS ? rk(y.STATUS) : 100); });
        return list;
    }
    function handle(data) {
        var sc = db.scenario;
        log.calls.push(data.x01);
        if (sc.failOn === data.x01) { return { ok: false, reason: "Mock refused " + data.x01 }; }
        switch (data.x01) {
            case "INFO":
                if (!sc.fileUrl && !sc.fileKey) { return { ok: true, none: true }; }
                return sc.fileUrl ? { ok: true, url: sc.fileUrl } : { ok: true, mime: sc.mime, name: sc.fileKey, size: 1, key: sc.fileKey };
            case "DATA":
                return {
                    ok: true, cols: COLS, more: false, edit: !!sc.canEdit,
                    rows: rowsOf().map(function (a) {
                        return COLS.map(function (c) { return a[c] == null ? null : (typeof a[c] === "number" ? String(a[c]) : a[c]); });
                    }),
                    labels: sc.canEdit && sc.labels ? sc.labels : []
                };
            case "LINK":
                log.links = (log.links || []).concat([data]);
                var a = db.areas.filter(function (x) { return String(x.AREA_ID) === data.x03; })[0];
                if (data.x02 !== "S" && !a) { return { ok: false, reason: "Unknown area" }; }
                if (data.x02 === "S") { return { ok: true, url: "f?p=1530:604:1:::604:P604_X,P604_Y:" + data.x05 + "," + data.x06 }; }
                var st = statusOf(a);
                return { ok: true, url: "f?p=1530:604:1:::604:P604_AREA,P604_RESULT_ID:" + a.CODE + "," + (st.RESULT_ID || "") };
            case "SAVE":
                var ch = JSON.parse(data.p_clob_01).ch, ids = {}, before = JSON.parse(JSON.stringify(db.areas));
                log.saves.push(ch);
                // like the server: refused when a row changed since it was loaded (ck = the mapped values as loaded)
                var ro = window.PPT_CFG.roles, keys = ["code", "label", "parent", "shape", "x", "y", "page", "color", "icon"].filter(function (k) { return ro[k]; });
                var stale = ch.filter(function (c) {
                    var t = before.filter(function (x) { return String(x.AREA_ID) === c.id; })[0];
                    return c.ck && t && keys.some(function (k, i) { var v = t[ro[k]]; return (v == null ? null : String(v)) !== c.ck[i]; });
                })[0];
                if (stale) { return { ok: false, reason: "Someone else changed area " + stale.id + " in the meantime. Refresh and try again." }; }
                // like the demo table: ON DELETE CASCADE on PARENT_ID
                function drop(id) { db.areas.filter(function (x) { return String(x.PARENT_ID) === id; }).forEach(function (x) { drop(String(x.AREA_ID)); }); db.areas = db.areas.filter(function (x) { return String(x.AREA_ID) !== id; }); }
                ch.forEach(function (c) {
                    if (c.op === "D") { drop(c.id); return; }
                    var par = c.pa && ids[c.pa] ? ids[c.pa] : c.pa;
                    var row = { PARENT_ID: par == null ? null : +par, CODE: c.co, LABEL: c.la, SHAPE: c.sh, X: c.x, Y: c.y, PAGE_NO: c.pg, COLOR: c.cl, ICON: c.ic };
                    if (c.op === "I") {
                        row.AREA_ID = ++nextId;
                        ids[c.id] = String(row.AREA_ID);
                        db.areas.push(row);
                    } else {
                        var t = db.areas.filter(function (x) { return String(x.AREA_ID) === c.id; })[0];
                        if (!t) { db.areas = before; throw new Error("Area " + c.id + " was not found"); }
                        Object.assign(t, row);
                    }
                });
                return { ok: true, ids: ids };
        }
        return { ok: false, reason: "unknown request" };
    }

    var region = function (id) { return regions[id]; };
    region.create = function (id, api) { regions[id] = api; };
    window.apex = {
        server: {
            plugin: function (ajaxId, data) { return deferred(function () { return handle(data); }, db.scenario.delay); },
            pluginUrl: function (ajaxId, data) { return "/demo/files/" + data.x02; }
        },
        region: region,
        event: { trigger: function (el, name, data) { log.events.push({ name: name, data: data === undefined ? null : JSON.parse(JSON.stringify(data)) }); } },
        item: function (name) {
            return {
                setValue: function (v) { log.items[name] = v; },
                getValue: function () { return log.items[name] == null ? "" : log.items[name]; }
            };
        },
        navigation: { redirect: function (url) { log.redirects.push(url); } },
        message: { clearErrors: function () {}, showErrors: function (list) { list.forEach(function (e) { log.errors.push(e.message); }); } },
        jQuery: function (target) { return { on: function (name, fn) { target.addEventListener(name, fn); } }; }
    };
})();
