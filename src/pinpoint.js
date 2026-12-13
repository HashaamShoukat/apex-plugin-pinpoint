/*!
 * PinPoint for Oracle APEX - pins, areas and status colours on images and PDFs.
 * (c) Hashaam Shoukat - MIT License. Uses PDF.js (Apache-2.0) for PDF files, loaded only when a PDF is shown.
 */
(function (w, d) {
    "use strict";

    var VERSION = "@@VERSION@@";
    var NS = "http://www.w3.org/2000/svg";
    var instances = {};

    // colours for status values without a Status Color (in the order the values first appear)
    var AUTO = ["#1a73e8", "#d93025", "#188038", "#f29900", "#9334e6", "#e8710a", "#12b5cb", "#c5221f", "#5f6368"];

    var MSG = {
        LOADING: "Loading...",
        NO_FILE: "There is no plan to show.",
        FILE_ERROR: "The plan could not be loaded.",
        PDF_ERROR: "The PDF could not be shown.",
        DATA_ERROR: "The areas could not be loaded.",
        SEARCH: "Search",
        NO_MATCH: "No match",
        CLEAR: "Clear search",
        PREV_MATCH: "Previous match",
        NEXT_MATCH: "Next match",
        EXIT_FULLSCREEN: "Exit full screen",
        RETRY: "Try again",
        ZOOM_IN: "Zoom in",
        ZOOM_OUT: "Zoom out",
        FIT: "Fit to view",
        PREV_PAGE: "Previous page",
        NEXT_PAGE: "Next page",
        PAGE: "Page",
        STATUS_ONLY: "With status only",
        FULLSCREEN: "Full screen",
        EXPORT: "Download as PNG",
        EDIT: "Edit areas",
        DONE: "Done",
        SELECT: "Select and move",
        PIN: "Pin",
        RECT: "Rectangle",
        ELLIPSE: "Ellipse",
        POLYGON: "Polygon",
        UNDO: "Undo",
        REDO: "Redo",
        DELETE: "Delete",
        SAVE: "Save",
        DISCARD: "Discard changes",
        SAVED: "Saved",
        SAVING: "Saving...",
        UNSAVED: "Unsaved changes",
        KEPT_IN_ITEM: "Changes are saved with the page",
        AREAS: "Areas",
        FILTER: "Filter areas",
        LABEL: "Label",
        CODE: "Code",
        PARENT: "Inside of",
        NONE: "(none)",
        COLOR: "Color",
        ICON: "Pin style",
        AUTO: "(default)",
        ADD_SUB: "Add a sub-area",
        NEW_AREA: "New area",
        NEW_PIN: "New pin",
        NOTHING_SELECTED: "Pick an area or draw a new one.",
        HINT_PIN: "Click where the pin goes.",
        HINT_DRAG: "Drag to draw. Hold Shift for a square or circle.",
        HINT_POLY: "Click to add corners. Double-click or click the first corner to finish, Esc to cancel.",
        HINT_SUB: "Draw the sub-area inside \"%0\".",
        CONFIRM_DELETE: "Delete \"%0\" and its %1 sub-areas?",
        CONFIRM_DISCARD: "Discard your changes?",
        CONFIRM_LEAVE: "You have unsaved changes.",
        LEGEND_ALL: "All",
        STATUS: "Status",
        MORE: "more",
        SAVE_ERROR: "The changes could not be saved.",
        LINK_ERROR: "The link could not be opened.",
        DUP_CODE: "Another area already uses this code.",
        EXPORT_ERROR: "The image could not be exported (the plan comes from another site).",
        TRUNCATED: "Only the first %0 areas are shown.",
        UNPLACED: "Not on the plan",
        HINT_PLACE: "Draw \"%0\" on the plan.",
        PAGE1_ONLY: "Areas can only be drawn on page 1 of this plan.",
        LOST_PAGES: "Areas on pages this plan does not have: %0. Edit mode lists them under \"Not on the plan\".",
        FINISH: "Finish",
        CANCEL: "Cancel"
    };

    var ICONS = {
        PIN: { w: 24, h: 32, ax: 0.5, ay: 1, p: "M12 0C5.4 0 0 5.2 0 11.7 0 20.4 12 32 12 32s12-11.6 12-20.3C24 5.2 18.6 0 12 0z", hole: [12, 11.5, 4.6] },
        DOT: { w: 20, h: 20, ax: 0.5, ay: 0.5, p: "M10 1a9 9 0 1 0 0 18 9 9 0 1 0 0-18z", hole: [10, 10, 3.6] },
        SQUARE: { w: 20, h: 20, ax: 0.5, ay: 0.5, p: "M4 1h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z", hole: null },
        DIAMOND: { w: 22, h: 22, ax: 0.5, ay: 0.5, p: "M11 0.8 21.2 11 11 21.2 0.8 11z", hole: null },
        STAR: { w: 24, h: 24, ax: 0.5, ay: 0.5, p: "M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6l-6.4 3.5L7 14l-5.3-5 7.2-.9z", hole: null },
        FLAG: { w: 22, h: 30, ax: 0.12, ay: 1, p: "M2 0h2v30H2zM4 1.5h16l-4 6 4 6H4z", hole: null }
    };

    // ---------------------------------------------------------------------------------------------
    // small helpers
    // ---------------------------------------------------------------------------------------------
    function esc(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
        });
    }
    function fmt(s) {
        var args = arguments;
        return String(s).replace(/%(\d)/g, function (m, i) { return args[+i + 1] == null ? "" : args[+i + 1]; });
    }
    function el(tag, cls, html) {
        var e = d.createElement(tag);
        if (cls) { e.className = cls; }
        if (html != null) { e.innerHTML = html; }
        return e;
    }
    function sv(tag, attrs) {
        var e = d.createElementNS(NS, tag);
        if (attrs) { Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); }
        return e;
    }
    function num(v, def) {
        var n = typeof v === "number" ? v : parseFloat(v);
        return isFinite(n) ? n : def;
    }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function r6(n) { return Math.round(n * 1e6) / 1e6; }
    function opt(list, v) { return (":" + (list || "") + ":").toUpperCase().indexOf(":" + String(v).toUpperCase() + ":") >= 0; }
    function icon(name) { return "<span class=\"fa " + name + "\" aria-hidden=\"true\"></span>"; }
    function btn(cls, ic, title, label) {
        return "<button type=\"button\" class=\"ppt-btn " + cls + "\" title=\"" + esc(title) + "\" aria-label=\"" + esc(title) + "\">"
            + icon(ic) + (label ? "<span class=\"ppt-btn-l\">" + esc(label) + "</span>" : "") + "</button>";
    }
    function absUrl(u) {
        try { return new URL(u, d.baseURI).href; } catch (e) { return u; }
    }
    function apexOk() { return !!(w.apex && apex.server); }
    function cssStr(v) { return "\"" + String(v).replace(/["\\]/g, "\\$&") + "\""; }
    // a colour from the data, only if it is one colour (no "red;background:url(...)" in a style attribute)
    function cssColor(v) {
        if (v == null || String(v).trim() === "") { return null; }
        v = String(v).trim();
        var ok = w.CSS && CSS.supports ? CSS.supports("color", v) : /^[#\w(),.%\s-]+$/.test(v);
        return ok && !/[;{}<>"\\]/.test(v) ? v : null;
    }

    // shape geometry, all in percent of the page (0..100)
    function bbox(s) {
        var x1 = 101, y1 = 101, x2 = -1, y2 = -1;
        s.pts.forEach(function (p) {
            x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]);
            x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]);
        });
        return { x1: x1, y1: y1, x2: x2, y2: y2, w: x2 - x1, h: y2 - y1 };
    }
    function centroid(s) {
        if (s.type === "pin") { return s.pts[0]; }
        if (s.type === "polygon" && s.pts.length > 2) {
            var a = 0, cx = 0, cy = 0, i, p, q, f;
            for (i = 0; i < s.pts.length; i++) {
                p = s.pts[i]; q = s.pts[(i + 1) % s.pts.length];
                f = p[0] * q[1] - q[0] * p[1];
                a += f; cx += (p[0] + q[0]) * f; cy += (p[1] + q[1]) * f;
            }
            if (Math.abs(a) > 1e-9) { return [cx / (3 * a), cy / (3 * a)]; }
        }
        var b = bbox(s);
        return [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
    }
    function inside(s, x, y) {
        var b = bbox(s);
        if (x < b.x1 || x > b.x2 || y < b.y1 || y > b.y2) { return false; }
        if (s.type === "rect") { return true; }
        if (s.type === "ellipse") {
            var rx = b.w / 2, ry = b.h / 2;
            if (rx <= 0 || ry <= 0) { return false; }
            var dx = (x - b.x1 - rx) / rx, dy = (y - b.y1 - ry) / ry;
            return dx * dx + dy * dy <= 1;
        }
        if (s.type === "polygon") {
            var c = false, i, j, p = s.pts;
            for (i = 0, j = p.length - 1; i < p.length; j = i++) {
                if (((p[i][1] > y) !== (p[j][1] > y)) && (x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) { c = !c; }
            }
            return c;
        }
        return false;
    }
    function areaOf(s) { var b = bbox(s); return s.type === "pin" ? 0 : b.w * b.h; }
    function parseShape(txt) {
        if (!txt) { return null; }
        var o;
        try { o = typeof txt === "string" ? JSON.parse(txt) : txt; } catch (e) { return null; }
        if (!o) { return null; }
        var t = String(o.type || o.t || "").toLowerCase(), p = o.points || o.p || [];
        if (t === "circle") { t = "ellipse"; }
        if (t === "point" || t === "marker") { t = "pin"; }
        if (["pin", "rect", "ellipse", "polygon"].indexOf(t) < 0 || !Array.isArray(p) || !p.length) { return null; }
        p = p.map(function (q) { return [clamp(num(q[0], 0), 0, 100), clamp(num(q[1], 0), 0, 100)]; });
        if (t === "pin") { p = [p[0]]; }
        if ((t === "rect" || t === "ellipse") && p.length < 2) { return null; }
        if (t === "polygon" && p.length < 3) { return null; }
        if (t === "rect" || t === "ellipse") { p = [p[0], p[1]]; }
        return { type: t, pts: p };
    }
    function shapeJson(s) {
        return JSON.stringify({ type: s.type, points: s.pts.map(function (p) { return [r6(p[0]), r6(p[1])]; }) });
    }
    function path(s) {
        var b;
        if (s.type === "rect") { b = bbox(s); return "M" + b.x1 + " " + b.y1 + "H" + b.x2 + "V" + b.y2 + "H" + b.x1 + "Z"; }
        if (s.type === "polygon") { return "M" + s.pts.map(function (p) { return p[0] + " " + p[1]; }).join("L") + "Z"; }
        return "";
    }

    // ---------------------------------------------------------------------------------------------
    // PDF.js, loaded once per page from the plug-in files
    // ---------------------------------------------------------------------------------------------
    var pdfLib = null;
    function loadPdfJs(files) {
        if (!pdfLib) {
            var base = absUrl(files + "pdfjs/");
            pdfLib = import(base + "pdf.min.mjs").then(function (m) {
                m.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.mjs";
                return m;
            });
            pdfLib["catch"](function () { pdfLib = null; });
        }
        return pdfLib;
    }

    // ---------------------------------------------------------------------------------------------
    // the region
    // ---------------------------------------------------------------------------------------------
    function PinPoint(id, cfg, initFn) {
        var self = this;
        this.id = id;
        this.regionEl = d.getElementById(id) || d.getElementById(id + "_ppt");
        this.root = d.getElementById(id + "_ppt");
        this.o = Object.assign({
            ajaxId: null, items: "", files: "", fileSource: "SQL", hasFile: true, roles: {},
            statusStyle: "FILL:BADGE:PARENT", click: "NONE", dblClick: "NONE", spotClick: "NONE",
            setItems: "", link: false, spotLink: false, canEdit: false, saveTo: "TABLE",
            saveItem: null, shapes: "PIN:RECT:ELLIPSE:POLYGON", labelList: false, startIn: "VIEW", height: 560,
            showAreas: "ALWAYS", showLabels: "HOVER", pinStyle: "PIN", pinSize: 30, color: null,
            toolbar: "SEARCH:PAGES:ZOOM:FIT:LEGEND:STATUS:FULLSCREEN:EXPORT", tooltip: null, wheel: "ZOOM",
            noData: null, refreshAfterDialog: true, maxZoom: 12
        }, cfg || {});
        if (typeof initFn === "function") {
            this.o = initFn(this.o) || this.o;
        }
        this.m = Object.assign({}, MSG, this.o.messages || {});
        this.shapes = [];
        this.byId = {};
        this.unplaced = [];
        this.rowData = {};
        this.editOk = true;
        this.labels = [];
        this.orig = {};
        this.undoStack = [];
        this.redoStack = [];
        this.mode = "view";
        this.tool = "select";
        this.sel = null;
        this.page = 1;
        this.pages = 1;
        this.z = 1; this.px = 0; this.py = 0;
        this.W = 0; this.H = 0;
        this.filter = { values: {}, statusOnly: false, q: "" };
        this.matches = []; this.matchAt = -1;
        this.seq = 0;
        this.newSeq = 0;
        this.fitted = true;
        this.ready = false;
        this.rankOf = {};
        this.build();
        this.bind();
        instances[id] = this;
        if (w.apex && apex.region && apex.region.create) {
            apex.region.create(id, this.api());
        }
        if (this.o.canEdit && this.o.startIn === "EDIT") { this.setMode("edit", true); }
        this.load();
    }

    PinPoint.prototype = {
        // -------------------------------------------------------------------------------- setup
        build: function () {
            var o = this.o, m = this.m, tb = o.toolbar || "", h = "";
            this.root.classList.add("ppt");
            this.root.setAttribute("data-version", VERSION);
            if (opt(tb, "SEARCH")) {
                h += "<div class=\"ppt-search\" role=\"search\"><span class=\"fa fa-search ppt-search-i\" aria-hidden=\"true\"></span>"
                    + "<input type=\"search\" class=\"ppt-q\" placeholder=\"" + esc(m.SEARCH) + "\" aria-label=\"" + esc(m.SEARCH)
                    + "\" autocomplete=\"off\" enterkeyhint=\"search\"><span class=\"ppt-qn\" aria-live=\"polite\"></span>"
                    + btn("ppt-qb ppt-qprev", "fa-chevron-up", m.PREV_MATCH) + btn("ppt-qb ppt-qnext", "fa-chevron-down", m.NEXT_MATCH)
                    + btn("ppt-qb ppt-qx", "fa-times", m.CLEAR) + "</div>";
            }
            h += "<div class=\"ppt-grow\"></div>";
            h += "<div class=\"ppt-pages\" hidden>" + btn("ppt-prev", "fa-chevron-left", m.PREV_PAGE)
                + "<span class=\"ppt-pageno\"></span>" + btn("ppt-next", "fa-chevron-right", m.NEXT_PAGE) + "</div>";
            if (opt(tb, "ZOOM")) {
                h += "<div class=\"ppt-group\">" + btn("ppt-zout", "fa-search-minus", m.ZOOM_OUT)
                    + "<span class=\"ppt-zv\">100%</span>" + btn("ppt-zin", "fa-search-plus", m.ZOOM_IN) + "</div>";
            }
            if (opt(tb, "FIT")) { h += btn("ppt-fit", "fa-arrows-alt", m.FIT); }
            if (opt(tb, "STATUS") && o.roles.status) {
                h += "<button type=\"button\" class=\"ppt-btn ppt-only\" aria-pressed=\"false\" title=\"" + esc(m.STATUS_ONLY) + "\">"
                    + icon("fa-filter") + "<span class=\"ppt-btn-l\">" + esc(m.STATUS_ONLY) + "</span></button>";
            }
            if (opt(tb, "FULLSCREEN")) { h += btn("ppt-full", "fa-expand", m.FULLSCREEN); }
            if (opt(tb, "EXPORT")) { h += btn("ppt-png", "fa-download", m.EXPORT); }
            if (o.canEdit) {
                h += "<button type=\"button\" class=\"ppt-btn ppt-edit\" aria-pressed=\"false\">" + icon("fa-pencil")
                    + "<span class=\"ppt-btn-l\">" + esc(m.EDIT) + "</span></button>";
            }
            var tools = "";
            if (o.canEdit) {
                tools = "<div class=\"ppt-group\" role=\"radiogroup\">" + this.toolBtn("select", "fa-mouse-pointer", m.SELECT);
                [["PIN", "pin", "fa-map-marker", m.PIN], ["RECT", "rect", "fa-square-o", m.RECT],
                 ["ELLIPSE", "ellipse", "fa-circle-o", m.ELLIPSE], ["POLYGON", "polygon", "fa-star-o", m.POLYGON]].forEach(function (t) {
                    if (opt(o.shapes, t[0]) && (t[1] === "pin" || o.roles.shape)) { tools += this.toolBtn(t[1], t[2], t[3]); }
                }, this);
                tools += "</div><div class=\"ppt-group\">" + btn("ppt-undo", "fa-undo", m.UNDO) + btn("ppt-redo", "fa-repeat", m.REDO)
                    + btn("ppt-del", "fa-trash-o", m.DELETE) + "</div><div class=\"ppt-grow\"></div><span class=\"ppt-status\" aria-live=\"polite\"></span>";
                if (o.saveTo !== "ITEM") {
                    tools += btn("ppt-discard", "fa-times", m.DISCARD)
                        + "<button type=\"button\" class=\"ppt-btn ppt-save is-hot\">" + icon("fa-save") + "<span class=\"ppt-btn-l\">" + esc(m.SAVE) + "</span></button>";
                }
            }
            this.root.innerHTML =
                "<div class=\"ppt-bar\" role=\"toolbar\" aria-label=\"" + esc(o.name || "PinPoint") + "\">" + h + "</div>"
                + (o.canEdit ? "<div class=\"ppt-bar ppt-tools\" role=\"toolbar\" hidden>" + tools + "</div>" : "")
                + "<div class=\"ppt-main\"><div class=\"ppt-vp\" tabindex=\"0\" role=\"application\" aria-roledescription=\"plan\" aria-label=\"" + esc(o.name || "Plan") + "\">"
                + "<div class=\"ppt-stage\"><div class=\"ppt-media\"></div></div>"
                + "<div class=\"ppt-msg\" role=\"status\"><span class=\"ppt-spin\"></span><span class=\"ppt-msg-t\">" + esc(m.LOADING) + "</span>" + btn("ppt-retry", "fa-refresh", m.RETRY, m.RETRY).replace("<button", "<button hidden") + "</div>"
                + "<div class=\"ppt-hint\" hidden></div></div>"
                + (o.canEdit ? "<aside class=\"ppt-side\" hidden></aside>" : "") + "</div>"
                + "<div class=\"ppt-legend\" hidden></div><div class=\"ppt-tip\" role=\"tooltip\" hidden></div>";
            var q = this.root.querySelector.bind(this.root);
            this.vp = q(".ppt-vp");
            this.stage = q(".ppt-stage");
            this.media = q(".ppt-media");
            this.svg = sv("svg", { "class": "ppt-svg", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "false" });
            this.ov = el("div", "ppt-ov");
            this.stage.appendChild(this.svg);
            this.stage.appendChild(this.ov);
            this.msgEl = q(".ppt-msg");
            this.hintEl = q(".ppt-hint");
            this.tip = q(".ppt-tip");
            this.legend = q(".ppt-legend");
            this.side = q(".ppt-side");
            this.toolsBar = q(".ppt-tools");
            this.setHeight();
            this.updateSearch();
        },

        toolBtn: function (t, ic, title) {
            return "<button type=\"button\" class=\"ppt-btn ppt-tool\" data-tool=\"" + t + "\" role=\"radio\" aria-checked=\"false\" title=\"" + esc(title)
                + "\" aria-label=\"" + esc(title) + "\">" + icon(ic) + "</button>";
        },

        setHeight: function () {
            var h = num(this.o.height, 560);
            if (h <= 0) {
                h = Math.max(320, w.innerHeight - this.root.getBoundingClientRect().top - 24);
            }
            if (this.isNarrow()) {
                // phones and narrow regions: no taller than the plan needs at this width, at most 72% of the screen
                var cap = Math.max(320, Math.round(w.innerHeight * 0.72));
                if (this.W && this.H) { cap = Math.min(cap, Math.max(240, Math.round((this.root.clientWidth || w.innerWidth) * this.H / this.W) + 24)); }
                h = Math.min(h, cap);
            }
            this.root.style.setProperty("--ppt-h", h + "px");
            this.root.style.setProperty("--ppt-pin", num(this.o.pinSize, 30) + "px");
            if (this.o.color) { this.root.style.setProperty("--ppt-accent", this.o.color); }
        },

        isNarrow: function () { return (this.root.clientWidth || w.innerWidth) <= 640; },

        api: function () {
            var self = this;
            return {
                type: "PinPoint",
                widgetName: "pinPoint",
                refresh: function () { return self.refresh(); },
                focus: function () { self.vp.focus(); },
                fit: function () { self.fit(); },
                zoomIn: function () { self.zoomBy(1.25); },
                zoomOut: function () { self.zoomBy(0.8); },
                zoomTo: function (key) { return self.zoomTo(key); },
                setPage: function (n) { return self.setPage(n); },
                getPage: function () { return self.page; },
                getPageCount: function () { return self.pages; },
                setMode: function (m) { self.setMode(m); },
                getMode: function () { return self.mode; },
                getShapes: function () { return self.shapes.map(function (s) { return self.publicShape(s); }); },
                getShape: function (key) { var s = self.find(key); return s ? self.publicShape(s) : null; },
                getSelected: function () { return self.sel ? self.publicShape(self.byId[self.sel]) : null; },
                select: function (key) {
                    var s = self.find(key);
                    self.select(s ? s.id : null);
                    if (s && s.page !== self.page && s.page <= self.pages) { self.setPage(s.page); }
                },
                highlight: function (keys) { self.highlight(keys); },
                clearHighlight: function () { self.highlight(null); },
                showStatusOnly: function (b) { self.setStatusOnly(b !== false); },
                filterStatus: function (values) { self.filterStatus(values); },
                search: function (q) { self.search(q); },
                isChanged: function () { return self.isChanged(); },
                save: function () { return self.save(); },
                discard: function () { self.discard(true); },
                undo: function () { self.undo(); },
                redo: function () { self.redo(); },
                setFile: function (f) { return self.setFile(f); },
                exportImage: function () { return self.exportPng(); },
                getStatusCounts: function () { return self.statusCounts(); },
                options: function () { return self.o; },
                version: VERSION
            };
        },

        // -------------------------------------------------------------------------------- events
        bind: function () {
            var self = this, r = this.root;
            r.addEventListener("click", function (e) {
                var b = e.target.closest(".ppt-btn");
                if (!b || !r.contains(b)) { return; }
                var c = b.classList;
                if (c.contains("ppt-zin")) { self.zoomBy(1.25); }
                else if (c.contains("ppt-zout")) { self.zoomBy(0.8); }
                else if (c.contains("ppt-fit")) { self.fit(); }
                else if (c.contains("ppt-prev")) { self.setPage(self.page - 1); }
                else if (c.contains("ppt-next")) { self.setPage(self.page + 1); }
                else if (c.contains("ppt-only")) { self.setStatusOnly(!self.filter.statusOnly); }
                else if (c.contains("ppt-full")) { self.toggleFullscreen(); }
                else if (c.contains("ppt-png")) { self.exportPng(); }
                else if (c.contains("ppt-edit")) { self.setMode(self.mode === "edit" ? "view" : "edit"); }
                else if (c.contains("ppt-tool")) { self.setTool(b.getAttribute("data-tool")); }
                else if (c.contains("ppt-undo")) { self.undo(); }
                else if (c.contains("ppt-redo")) { self.redo(); }
                else if (c.contains("ppt-del")) { self.deleteSelected(); }
                else if (c.contains("ppt-save")) { self.save(); }
                else if (c.contains("ppt-discard")) { self.discard(); }
                else if (c.contains("ppt-chip-all")) { self.filterStatus([]); }
                else if (c.contains("ppt-chip")) { self.toggleFlagValue(b.getAttribute("data-v")); }
                else if (c.contains("ppt-pfin")) { self.finishPolygon(); self.vp.focus({ preventScroll: true }); }
                else if (c.contains("ppt-pcancel")) { self.cancelDraft(); self.vp.focus({ preventScroll: true }); }
                else if (c.contains("ppt-qx")) { var qi = r.querySelector(".ppt-q"); qi.value = ""; self.search(""); qi.focus(); }
                else if (c.contains("ppt-qprev")) { self.nextMatch(-1); }
                else if (c.contains("ppt-qnext")) { self.nextMatch(1); }
                else if (c.contains("ppt-retry")) { self.load(); }
            });
            var q = r.querySelector(".ppt-q");
            if (q) {
                q.addEventListener("input", function () {
                    clearTimeout(self.searchTimer);
                    self.searchTimer = setTimeout(function () { self.search(q.value); }, 140);
                });
                q.addEventListener("keydown", function (e) {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        if (self.searchTimer) { clearTimeout(self.searchTimer); self.searchTimer = null; if (self.filter.q !== q.value.trim().toLowerCase()) { self.search(q.value); } }
                        self.nextMatch(e.shiftKey ? -1 : 1);
                    } else if (e.key === "Escape" && q.value) { e.preventDefault(); e.stopPropagation(); clearTimeout(self.searchTimer); q.value = ""; self.search(""); }
                });
                r.querySelector(".ppt-search").addEventListener("click", function (e) { if (!e.target.closest("button")) { q.focus(); } });
            }
            // pointer input on the viewport: pan, pinch, click, draw, move
            this.pointers = {};
            var vp = this.vp;
            vp.addEventListener("pointerdown", function (e) { self.onDown(e); });
            vp.addEventListener("pointermove", function (e) { self.onMove(e); });
            vp.addEventListener("pointerup", function (e) { self.onUp(e); });
            vp.addEventListener("pointercancel", function (e) { self.onUp(e, true); });
            vp.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") { self.hover(null); } });
            vp.addEventListener("dblclick", function (e) { self.onDbl(e); });
            vp.addEventListener("contextmenu", function (e) { if (self.drawing) { e.preventDefault(); } });
            vp.addEventListener("wheel", function (e) {
                if (self.o.wheel === "CTRL" && !e.ctrlKey && !e.metaKey && !d.fullscreenElement) { return; }
                e.preventDefault();
                var dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? self.vp.clientHeight : 1);
                var f = Math.exp(-clamp(dy, -120, 120) * (e.ctrlKey ? 0.01 : 0.0022));
                self.zoomAt(f, e.clientX, e.clientY);
            }, { passive: false });
            vp.addEventListener("keydown", function (e) { self.onKey(e); });
            vp.addEventListener("focusin", function (e) {
                var s = self.shapeFromEl(e.target);
                if (s && e.target !== vp) { self.rove(s); }
                if (s && e.target !== vp && e.target.matches(":focus-visible")) { self.ensureVisible(s); }
            });
            this.resizeObs = new ResizeObserver(function () {
                if (!self.W) { return; }
                if (self.isNarrow() || num(self.o.height, 560) <= 0) { self.setHeight(); }
                var b = self.vp.getBoundingClientRect();
                if (self.lastVp && Math.abs(b.width - self.lastVp.w) < 1 && Math.abs(b.height - self.lastVp.h) < 1) { return; }
                var first = !self.lastVp || !self.lastVp.w, was = self.lastVp;
                self.lastVp = { w: b.width, h: b.height };
                if (first || self.fitted) { self.fit(true); return; }
                // zoomed in: the spot in the middle of the view stays in the middle (window, side panel, full screen)
                self.px += (b.width - was.w) / 2;
                self.py += (b.height - was.h) / 2;
                self.apply();
            });
            this.resizeObs.observe(this.vp);
            d.addEventListener("fullscreenchange", function () {
                r.classList.toggle("is-full", d.fullscreenElement === r);
                self.updateFull();
                // fitted plans fit the new size; a zoomed-in view keeps its zoom (the resize keeps its middle)
                setTimeout(function () { if (self.fitted) { self.fit(true); } }, 60);
            });
            // Height 0 (down to the bottom of the window) and the phone height follow the window
            w.addEventListener("resize", function () {
                clearTimeout(self.sizeTimer);
                self.sizeTimer = setTimeout(function () { self.setHeight(); }, 120);
            });
            w.addEventListener("beforeunload", function (e) {
                if (self.mode === "edit" && self.o.saveTo !== "ITEM" && self.isChanged()) {
                    e.preventDefault();
                    e.returnValue = self.m.CONFIRM_LEAVE;
                    return self.m.CONFIRM_LEAVE;
                }
            });
            // links opened as dialogs: refresh the region when the dialog closes
            if (w.apex && apex.jQuery) {
                apex.jQuery(d).on("apexafterclosedialog", function () {
                    if (self.awaitDialog && self.o.refreshAfterDialog) {
                        self.awaitDialog = false;
                        self.refresh();
                    }
                });
                apex.jQuery(d).on("apexafterclosecanceldialog", function () { self.awaitDialog = false; });
            }
            if (this.o.uploadItem) { this.bindUpload(); }
        },

        bindUpload: function () {
            var self = this, name = this.o.uploadItem;
            d.addEventListener("change", function (e) {
                var t = e.target;
                if (t.type !== "file" || !(t.id === name || t.id.indexOf(name + "_") === 0 || t.name === name
                    || (t.closest && t.closest("#" + name + "_CONTAINER")))) { return; }
                if (t.files && t.files[0]) { self.setFile(t.files[0]); }
            }, true);
        },

        trigger: function (name, data) {
            if (w.apex && apex.event) { apex.event.trigger(this.regionEl, name, data); }
        },

        // -------------------------------------------------------------------------------- server
        call: function (x01, extra, clob) {
            var self = this, data = Object.assign({ x01: x01, pageItems: this.o.items || undefined }, extra || {});
            if (clob != null) { data.p_clob_01 = clob; }
            if (!apexOk()) { return Promise.reject(new Error("apex.server is not available")); }
            return new Promise(function (resolve, reject) {
                apex.server.plugin(self.o.ajaxId, data, { dataType: "json", loadingIndicator: null })
                    .done(function (r) { resolve(r || {}); })
                    .fail(function (x, s, err) { reject(new Error(err || s || "AJAX error")); });
            });
        },

        refresh: function () {
            var self = this;
            if (this.mode === "edit" && this.o.saveTo !== "ITEM" && this.isChanged() && !w.confirm(this.m.CONFIRM_DISCARD)) {
                return Promise.resolve(false);
            }
            this.trigger("apexbeforerefresh");
            // a picked or set file stays until the File Query returns another file than the one loaded last
            var file = !this.o.hasFile ? Promise.resolve() : this.call("INFO").then(function (r) {
                return r && r.ok !== false && self.fileKeyOf(r) !== self.fileKey ? self.openFile(r) : null;
            });
            return Promise.all([file, this.loadData(true)]).then(function () {
                self.render();
                self.trigger("apexafterrefresh");
                return true;
            })["catch"](function (e) {
                if (w.console) { console.error("PinPoint:", e); }
                self.trigger("apexafterrefresh");
                return false;
            });
        },

        fileKeyOf: function (r) { return r.none ? "none" : (r.url || r.key || ""); },

        load: function () {
            var self = this;
            this.showMsg(this.m.LOADING, true);
            var file = this.o.hasFile ? this.call("INFO").then(function (r) { return self.openFile(r); }) : Promise.resolve(this.blank());
            return Promise.all([file, this.loadData(false)]).then(function () {
                self.ready = true;
                self.render();
                self.trigger("pinpoint_load", { shapes: self.shapes.length, pages: self.pages });
            })["catch"](function (e) {
                if (w.console) { console.error("PinPoint:", e); }
                var rb = self.msgEl.querySelector(".ppt-retry");
                if (rb && !self.msgEl.hidden) { rb.hidden = false; }
            });
        },

        blank: function () {
            this.W = 1000; this.H = 700;
            this.media.innerHTML = "<div class=\"ppt-blank\"></div>";
            this.sizeStage();
            this.fit(true);
            return true;
        },

        openFile: function (r) {
            if (!r || r.ok === false) { this.showMsg((r && r.reason) || this.m.FILE_ERROR); throw new Error("no file"); }
            var self = this;
            this.fileKey = this.fileKeyOf(r);
            this.localFile = false;
            if (r.none) {
                this.dropPdf(); this.img = null; this.media.innerHTML = ""; this.svg.innerHTML = ""; this.ov.innerHTML = "";
                this.pages = 1; this.page = 1; this.updatePages();
                this.showMsg(this.o.noData || this.m.NO_FILE); this.W = 0; return null;
            }
            // absolute: PDF.js resolves relative URLs against the page path, not the document base (wwv_flow.show)
            var url = absUrl(r.url || (apex.server.pluginUrl ? apex.server.pluginUrl(this.o.ajaxId, { x01: "FILE", x02: r.key }) : ""));
            var isPdf = /pdf/i.test(r.mime || "") || (!r.mime && /\.pdf(\?|#|$)/i.test(url));
            this.fileName = r.name || (url || "").split(/[?#]/)[0].split("/").pop() || "plan";
            if (isPdf) { return this.openPdf(url); }
            // a File URL without a file type (e.g. a download link) can still be a PDF
            return this.openImage(url, r.mime)["catch"](function (e) {
                if (r.mime) { throw e; }
                self.showMsg(self.m.LOADING, true);
                return self.openPdf(url);
            });
        },

        setFile: function (f) {
            var self = this, url, isPdf;
            if (!f) { return Promise.resolve(); }
            var blob = typeof f !== "string";
            if (!blob) { url = absUrl(f); isPdf = /\.pdf(\?|#|$)/i.test(f); }
            else { url = URL.createObjectURL(f); isPdf = /pdf/i.test(f.type) || /\.pdf$/i.test(f.name || ""); this.fileName = f.name; }
            this.showMsg(this.m.LOADING, true);
            var mime = blob ? f.type || (/\.svg$/i.test(f.name || "") ? "image/svg+xml" : "") : "";
            return (isPdf ? this.openPdf(url) : this.openImage(url, mime)).then(function () {
                if (self.objUrl && self.objUrl !== url) { URL.revokeObjectURL(self.objUrl); }
                self.objUrl = blob ? url : null;
                self.localFile = true;
                self.render();
            });
        },

        openImage: function (url, mime) {
            var self = this, isSvg = /svg/i.test(mime || "") || /\.svg(\?|#|$)|svg\+xml/i.test(url);
            return new Promise(function (resolve, reject) {
                var img = new Image();
                img.decoding = "async";
                img.onload = function () {
                    self.dropPdf();
                    self.pages = 1; self.page = 1;
                    self.W = img.naturalWidth || 1000; self.H = img.naturalHeight || 700;
                    if (isSvg) {
                        // an SVG with only a viewBox has no natural size (Firefox: 0, Chrome: 300 x 150): its shape comes from layout
                        img.style.cssText = "position:absolute;visibility:hidden;width:1200px;height:auto";
                        self.root.appendChild(img);
                        var ratio = img.getBoundingClientRect().height / 1200;
                        img.remove();
                        img.style.cssText = "";
                        if (self.W < 400) { self.W = 1200; }
                        var nr = img.naturalWidth && img.naturalHeight ? img.naturalHeight / img.naturalWidth : 0;
                        // its own width and height when they agree with the layout (exact), else the layout's shape
                        self.H = self.W * (nr && (!ratio || Math.abs(nr - ratio) < 0.01) ? nr : ratio || 0.7);
                    }
                    img.className = "ppt-img";
                    img.alt = "";
                    img.draggable = false;
                    self.media.innerHTML = "";
                    self.media.appendChild(img);
                    self.img = img;
                    self.sizeStage();
                    self.fit(true);
                    self.hideMsg();
                    resolve(img);
                };
                img.onerror = function () { self.showMsg(self.m.FILE_ERROR); reject(new Error("image")); };
                img.src = url;
            });
        },

        openPdf: function (url) {
            var self = this;
            return loadPdfJs(this.o.files).then(function (lib) {
                return lib.getDocument({ url: url, disableRange: true, disableStream: true, isEvalSupported: false }).promise;
            }).then(function (doc) {
                self.dropPdf();
                self.pdf = doc;
                self.img = null;
                self.pages = doc.numPages;
                return self.showPdfPage(clamp(self.page, 1, self.pages), true);
            })["catch"](function (e) {
                self.showMsg(self.m.PDF_ERROR);
                throw e;
            });
        },

        // the PDF document goes (its worker memory too) when another file is shown
        dropPdf: function () {
            if (this.task) { try { this.task.cancel(); } catch (e) { /* ignore */ } this.task = null; }
            clearTimeout(this.paintTimer);
            this.paintDone();
            if (this.pdf) { try { this.pdf.destroy(); } catch (e) { /* ignore */ } }
            this.pdf = null; this.pdfPage = null; this.canvas = null; this.res = 0;
        },

        showPdfPage: function (n, first, seq) {
            var self = this, doc = this.pdf;
            return doc.getPage(n).then(function (pg) {
                // a newer page or file asked for in the meantime wins
                if (self.pdf !== doc || (seq && seq !== self.pageSeq)) { return; }
                var vp = pg.getViewport({ scale: 96 / 72 });
                self.pdfPage = pg;
                self.page = n;
                self.W = vp.width; self.H = vp.height;
                var c = d.createElement("canvas");
                c.className = "ppt-canvas";
                self.media.innerHTML = "";
                self.media.appendChild(c);
                self.canvas = c;
                self.res = 0;
                self.sizeStage();
                self.fit(true);
                self.hideMsg();
                return self.paintPdf(true);
            });
        },

        // renders the PDF page at the zoom level (sharp text at every zoom), at most ~16 MP
        paintPdf: function (now) {
            var self = this;
            if (!this.pdfPage || !this.canvas) { return Promise.resolve(); }
            var dpr = w.devicePixelRatio || 1;
            var want = Math.min(this.z * dpr, Math.sqrt(16e6 / (this.W * this.H)), 6);
            want = Math.max(want, 0.25);
            if (this.res && want / this.res < 1.3 && want / this.res > 0.6) { return Promise.resolve(); }
            clearTimeout(this.paintTimer);
            return new Promise(function (resolve) {
                (self.paintWait = self.paintWait || []).push(resolve);
                self.paintTimer = setTimeout(function () {
                    if (self.task) { try { self.task.cancel(); } catch (e) { /* ignore */ } }
                    var vp = self.pdfPage.getViewport({ scale: 96 / 72 * want });
                    var c = d.createElement("canvas");
                    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
                    c.className = "ppt-canvas";
                    var task = self.pdfPage.render({ canvasContext: c.getContext("2d"), viewport: vp });
                    self.task = task;
                    task.promise.then(function () {
                        if (self.task !== task) { return; }
                        self.task = null;
                        self.res = want;
                        self.media.innerHTML = "";
                        self.media.appendChild(c);
                        self.canvas = c;
                        self.paintDone();
                    }, function () {
                        if (self.task === task) { self.task = null; self.paintDone(); }
                    });
                }, now ? 0 : 180);
            });
        },

        paintDone: function () {
            var list = this.paintWait || [];
            this.paintWait = [];
            list.forEach(function (f) { f(); });
        },

        loadData: function (keepView) {
            var self = this, seq = ++this.seq;
            return this.call("DATA").then(function (r) {
                if (seq !== self.seq) { return; }
                if (!r || r.ok === false || !r.cols) { throw new Error((r && r.reason) || self.m.DATA_ERROR); }
                self.ingest(r);
                if (self.ready) { self.render(); }
                if (r.more) { self.flash(fmt(self.m.TRUNCATED, r.rows.length)); }
                else if (!self.shapes.length && self.o.noData && self.mode === "view") { self.flash(self.o.noData); }
            })["catch"](function (e) {
                self.showMsg(self.m.DATA_ERROR);
                if (w.console) { console.error("PinPoint:", e); }
                throw e;
            });
        },

        ingest: function (r) {
            var self = this, ro = this.o.roles, idx = {};
            r.cols.forEach(function (c, i) { idx[c] = i; });
            function get(row, role) { return ro[role] != null && idx[ro[role]] != null ? row[idx[ro[role]]] : null; }
            this.cols = r.cols;
            this.shapes = [];
            this.byId = {};
            this.unplaced = [];
            this.rowData = {};
            r.rows.forEach(function (row) {
                var id = get(row, "id");
                if (id == null || self.rowData[id]) { return; }
                var g = parseShape(get(row, "shape"));
                var x = num(get(row, "x"), null), y = num(get(row, "y"), null);
                if (!g && x != null && y != null) { g = { type: "pin", pts: [[clamp(x, 0, 100), clamp(y, 0, 100)]] }; }
                var data = {};
                r.cols.forEach(function (c, i) { data[c] = row[i]; });
                self.rowData[id] = data;
                var s = {
                    id: String(id), code: get(row, "code") != null ? String(get(row, "code")) : String(id),
                    label: get(row, "label") || "", parent: get(row, "parent") != null ? String(get(row, "parent")) : null,
                    page: Math.max(1, Math.round(num(get(row, "page"), 1))), type: g ? g.type : null, pts: g ? g.pts : [],
                    color: cssColor(get(row, "color")), icon: get(row, "icon") || null, tipText: get(row, "tooltip") || null,
                    status: get(row, "status"), stColor: cssColor(get(row, "statusColor")), stBg: cssColor(get(row, "statusBg")),
                    badge: get(row, "badge"), data: data
                };
                // rows without a shape or X/Y: listed in the edit panel, to be drawn on the plan
                if (!g) { self.unplaced.push(s); return; }
                self.shapes.push(s);
                self.byId[s.id] = s;
            });
            this.labels = (r.labels || []).map(function (l) { return { d: l[0], r: l[1] }; });
            // editing can stop being allowed (the condition is checked on every request): no Edit button then
            this.editOk = r.edit !== false;
            var eb = this.root.querySelector(".ppt-edit");
            if (eb) { eb.hidden = !this.editOk; }
            if (!this.editOk && this.mode === "edit") { this.setMode("view", true); }
            this.applyStatus();
            this.snapshotOrig();
            this.base = this.state();
            this.undoStack = []; this.redoStack = [];
            if (this.sel && !this.byId[this.sel]) { this.sel = null; }
            this.updateUndo();
        },

        // status values rank in the order they first appear in the region query; values without a colour get one of AUTO
        applyStatus: function () {
            var self = this, n = 0;
            this.rankOf = {};
            this.stColor = {};
            this.shapes.forEach(function (s) {
                var v = s.status == null ? "" : String(s.status);
                s.top = v === "" ? null : { value: v, color: s.stColor, bg: s.stBg };
                if (!s.top) { return; }
                var k = v.toUpperCase();
                if (!(k in self.rankOf)) { self.rankOf[k] = n++; }
                if (!self.stColor[k] && (s.stColor || s.stBg)) { self.stColor[k] = { c: s.stColor || s.stBg, bg: s.stBg }; }
            });
        },

        statusCounts: function () {
            var out = {};
            this.shapes.forEach(function (s) { if (s.top) { out[s.top.value] = (out[s.top.value] || 0) + 1; } });
            return out;
        },

        rank: function (v) {
            var i = this.rankOf[String(v).toUpperCase()];
            return i == null ? 1e6 : i;
        },

        // a status value's colours: its own row's, else the first row's with that value, else an automatic one
        valueColors: function (v, own) {
            var k = String(v).toUpperCase(), c = own && (own.color || own.bg) ? { c: own.color || own.bg, bg: own.bg } : this.stColor[k];
            return c || { c: AUTO[this.rank(v) % AUTO.length], bg: null };
        },

        colorOf: function (s) {
            return s.top ? this.valueColors(s.top.value, s.top).c : (s.color || "var(--ppt-accent)");
        },

        bgOf: function (s) {
            return s.top ? this.valueColors(s.top.value, s.top).bg : null;
        },

        // -------------------------------------------------------------------------------- view transform
        sizeStage: function () {
            this.setHeight();
            this.stage.style.width = this.W + "px";
            this.stage.style.height = this.H + "px";
            this.updatePages();
        },

        vpBox: function () { return this.vp.getBoundingClientRect(); },

        fitZoom: function () {
            var b = this.vpBox();
            if (!this.W || !b.width) { return 1; }
            return Math.min((b.width - 16) / this.W, (b.height - 16) / this.H);
        },

        // the zoom goes from half the fitted size up to Max Zoom (at least twice the fitted size)
        zoomLimits: function () {
            var fz = this.fitZoom();
            return [fz * 0.5, Math.max(fz * 2, this.o.maxZoom)];
        },

        isFitted: function () { return Math.abs(this.z - this.fitZoom()) < 1e-3; },

        fit: function (quiet) {
            var b = this.vpBox();
            if (!this.W || !b.width) { return; }
            this.z = this.fitZoom();
            this.px = (b.width - this.W * this.z) / 2;
            this.py = (b.height - this.H * this.z) / 2;
            this.lastVp = { w: b.width, h: b.height };
            this.fitted = true;
            this.apply();
            if (!quiet) { this.vp.focus({ preventScroll: true }); }
        },

        zoomBy: function (f) {
            var b = this.vpBox();
            this.zoomAt(f, b.left + b.width / 2, b.top + b.height / 2);
        },

        zoomAt: function (f, cx, cy) {
            if (!this.W) { return; }
            var b = this.vpBox(), lim = this.zoomLimits();
            var nz = clamp(this.z * f, lim[0], lim[1]);
            var k = nz / this.z, mx = cx - b.left, my = cy - b.top;
            this.px = mx - (mx - this.px) * k;
            this.py = my - (my - this.py) * k;
            this.z = nz;
            this.fitted = false;
            this.apply();
        },

        clampPan: function () {
            var b = this.vpBox(), m = 60;
            var sw = this.W * this.z, sh = this.H * this.z;
            this.px = sw < b.width ? clamp(this.px, Math.min(0, b.width - sw), Math.max(0, b.width - sw)) : clamp(this.px, b.width - sw - m, m);
            this.py = sh < b.height ? clamp(this.py, Math.min(0, b.height - sh), Math.max(0, b.height - sh)) : clamp(this.py, b.height - sh - m, m);
        },

        apply: function () {
            var r = this.root;
            this.clampPan();
            // a compositor layer while the plan moves (smooth), none when it rests (repainted sharp at the zoom)
            r.classList.add("is-moving");
            clearTimeout(this.moveTimer);
            this.moveTimer = setTimeout(function () { r.classList.remove("is-moving"); }, 220);
            this.stage.style.transform = "translate(" + this.px + "px," + this.py + "px) scale(" + this.z + ")";
            this.coop();
            this.root.style.setProperty("--ppt-k", (1 / this.z).toFixed(5));
            var zv = this.root.querySelector(".ppt-zv");
            if (zv) { zv.textContent = Math.round(this.z / (this.fitZoom() || 1) * 100) + "%"; }
            var lim = this.zoomLimits(), zi = r.querySelector(".ppt-zin"), zo = r.querySelector(".ppt-zout");
            if (zi) { zi.setAttribute("aria-disabled", String(this.z >= lim[1] - 1e-6)); }
            if (zo) { zo.setAttribute("aria-disabled", String(this.z <= lim[0] + 1e-6)); }
            if (this.pdf) { this.paintPdf(false); }
            this.fitLabels();
            if (this.tip && !this.tip.hidden && this.tipShape) { this.placeTip(); }
        },

        // touch: while the whole plan is in view, one finger scrolls the page (two fingers zoom and move the plan)
        coop: function () {
            this.root.classList.toggle("is-coop", this.fitted && this.mode !== "edit" && !this.root.classList.contains("is-full"));
        },

        toPct: function (cx, cy) {
            var b = this.vpBox();
            return [((cx - b.left - this.px) / (this.W * this.z)) * 100, ((cy - b.top - this.py) / (this.H * this.z)) * 100];
        },

        toClient: function (x, y) {
            var b = this.vpBox();
            return [b.left + this.px + x / 100 * this.W * this.z, b.top + this.py + y / 100 * this.H * this.z];
        },

        // one area (ID, code or shape), or a list of them: zooms so that all of them (on the first one's page) fill the view
        zoomTo: function (key) {
            var self = this, many = Array.isArray(key);
            var list = (many ? key : [key]).map(function (k) { return typeof k === "object" && k ? k : self.find(k); }).filter(Boolean);
            if (!list.length) { return false; }
            var s = list[0];
            list = list.filter(function (x) { return x.page === s.page; });
            var go = function () {
                var b = self.vpBox(), fz = self.fitZoom(), bb = { x1: 100, y1: 100, x2: 0, y2: 0 };
                list.forEach(function (x) {
                    var q = bbox(x);
                    bb.x1 = Math.min(bb.x1, q.x1); bb.y1 = Math.min(bb.y1, q.y1); bb.x2 = Math.max(bb.x2, q.x2); bb.y2 = Math.max(bb.y2, q.y2);
                });
                var share = many ? 0.92 : 0.5;
                var ww = Math.max(bb.x2 - bb.x1, 4) / 100 * self.W, hh = Math.max(bb.y2 - bb.y1, 4) / 100 * self.H;
                self.z = clamp(Math.min(b.width * share / ww, b.height * share / hh), fz, self.zoomLimits()[1] / 2);
                var c = many ? [(bb.x1 + bb.x2) / 2, (bb.y1 + bb.y2) / 2] : centroid(s);
                self.px = b.width / 2 - c[0] / 100 * self.W * self.z;
                self.py = b.height / 2 - c[1] / 100 * self.H * self.z;
                self.fitted = false;
                self.apply();
                if (!many) { self.pulse(s); }
            };
            if (s.page !== this.page) { this.setPage(s.page).then(go); } else { go(); }
            return true;
        },

        ensureVisible: function (s) {
            var c = centroid(s), p = this.toClient(c[0], c[1]), b = this.vpBox();
            if (p[0] < b.left + 20 || p[0] > b.right - 20 || p[1] < b.top + 20 || p[1] > b.bottom - 20) {
                this.px += b.left + b.width / 2 - p[0];
                this.py += b.top + b.height / 2 - p[1];
                this.apply();
            }
        },

        setPage: function (n) {
            var self = this;
            n = clamp(Math.round(n), 1, this.pages);
            if (!this.pdf || (n === this.page && this.pdfPage && this.pdfPage.pageNumber === n)) { return Promise.resolve(); }
            this.page = n;
            this.cancelDraw();
            // a selected area (or the area a sub-area is drawn in) on another page is not kept: keys would change it unseen
            if (this.sel && this.byId[this.sel] && this.byId[this.sel].page !== n) { this.sel = null; }
            if (this.subOf && this.byId[this.subOf] && this.byId[this.subOf].page !== n) { this.subOf = null; }
            var seq = this.pageSeq = (this.pageSeq || 0) + 1;
            return this.showPdfPage(n, false, seq).then(function () {
                if (seq !== self.pageSeq) { return; }
                self.render();
                self.updateUndo();
                self.trigger("pinpoint_page_change", { page: n, pages: self.pages });
            });
        },

        updatePages: function () {
            var p = this.root.querySelector(".ppt-pages");
            if (!p) { return; }
            p.hidden = !(this.pages > 1 && opt(this.o.toolbar, "PAGES"));
            p.querySelector(".ppt-pageno").textContent = this.m.PAGE + " " + this.page + " / " + this.pages;
            p.querySelector(".ppt-prev").disabled = this.page <= 1;
            p.querySelector(".ppt-next").disabled = this.page >= this.pages;
        },

        toggleFullscreen: function () {
            var self = this, r = this.root;
            if (d.fullscreenElement) { d.exitFullscreen(); return; }
            if (r.classList.contains("is-pseudo")) { this.setPseudoFull(false); return; }
            if (d.fullscreenEnabled && r.requestFullscreen) {
                var p = r.requestFullscreen();
                if (p && p["catch"]) { p["catch"](function () { self.setPseudoFull(true); }); }
            } else { this.setPseudoFull(true); }
        },

        // the region over the whole window, where the browser has no full screen for elements (iPhone)
        setPseudoFull: function (on) {
            var self = this;
            this.root.classList.toggle("is-pseudo", on);
            this.root.classList.toggle("is-full", on);
            d.documentElement.classList.toggle("ppt-lock", on && !!d.querySelector(".ppt.is-pseudo"));
            if (on && !this.escFull) {
                this.escFull = function (e) { if (e.key === "Escape" && !(e.target && e.target.closest && e.target.closest("input,select,textarea"))) { self.setPseudoFull(false); } };
                d.addEventListener("keydown", this.escFull);
            } else if (!on && this.escFull) { d.removeEventListener("keydown", this.escFull); this.escFull = null; }
            this.updateFull();
            setTimeout(function () { self.fit(true); }, 60);
        },

        updateFull: function () {
            var b = this.root.querySelector(".ppt-full"), on = this.root.classList.contains("is-full");
            if (!b) { return; }
            b.title = on ? this.m.EXIT_FULLSCREEN : this.m.FULLSCREEN;
            b.setAttribute("aria-label", b.title);
            b.setAttribute("aria-pressed", String(on));
            var i = b.querySelector(".fa");
            if (i) { i.classList.toggle("fa-expand", !on); i.classList.toggle("fa-compress", on); }
            this.coop();
        },

        // -------------------------------------------------------------------------------- drawing the shapes
        visible: function (s) {
            if (s.page !== this.page) { return false; }
            if (this.mode === "edit") { return true; }
            if (this.filter.statusOnly && !s.top) { return false; }
            var vals = Object.keys(this.filter.values);
            if (vals.length && !(s.top && this.filter.values[String(s.top.value).toUpperCase()])) { return false; }
            return true;
        },

        depth: function (s) {
            var n = 0, p = s;
            while (p && p.parent && this.byId[p.parent] && n < 50) { p = this.byId[p.parent]; n++; }
            return n;
        },

        pathOf: function (s) {
            var out = [], p = s, n = 0;
            while (p && n < 50) { out.unshift(p.label || p.code); p = p.parent ? this.byId[p.parent] : null; n++; }
            return out.join(" \u203a ");
        },

        // while dragging: at most one redraw per frame
        renderSoon: function () {
            var self = this;
            if (!this.raf) { this.raf = w.requestAnimationFrame(function () { self.raf = 0; self.render(true); }); }
        },

        render: function (keepSide) {
            if (this.raf) { w.cancelAnimationFrame(this.raf); this.raf = 0; }
            if (!this.W) { return; }
            var self = this, o = this.o, fs = o.statusStyle, edit = this.mode === "edit";
            var svg = this.svg, ov = this.ov;
            // keyboard focus on an area survives the redraw
            var ae = d.activeElement, hadFocus = ae && ae !== this.vp && this.shapeFromEl(ae) ? ae.getAttribute("data-id") : null;
            this.tabEl = null;
            svg.innerHTML = "";
            ov.innerHTML = "";
            this.lbls = [];
            this.root.classList.toggle("is-edit", edit);
            this.root.classList.toggle("show-hover", o.showAreas === "HOVER" && !edit);
            this.root.classList.toggle("show-flagged", o.showAreas === "STATUS" && !edit);
            this.root.classList.toggle("labels-always", o.showLabels === "ALWAYS" || edit);
            this.root.classList.toggle("labels-none", o.showLabels === "NONE" && !edit);
            this.root.classList.toggle("has-dim", opt(fs, "DIM") && !edit);
            this.root.classList.toggle("has-search", !!this.filter.q);
            // sub-areas with a status mark the areas around them
            var subFlag = {};
            if (opt(fs, "PARENT")) {
                this.shapes.forEach(function (s) {
                    if (!s.top || s.page !== self.page) { return; }
                    var p = s.parent ? self.byId[s.parent] : null, n = 0;
                    while (p && n++ < 50) {
                        if (!subFlag[p.id] || self.rank(s.top.value) < self.rank(subFlag[p.id].top.value)) { subFlag[p.id] = s; }
                        p = p.parent ? self.byId[p.parent] : null;
                    }
                });
            }
            var list = this.shapes.filter(function (s) { return self.visible(s); });
            // big areas first, so smaller (child) areas lie on top and get the pointer
            list.sort(function (a, b) { return areaOf(b) - areaOf(a) || self.depth(a) - self.depth(b); });
            var matchSet = {};
            this.matches.forEach(function (s) { matchSet[s.id] = true; });
            list.forEach(function (s) {
                var c = self.colorOf(s), bg = self.bgOf(s), flagged = !!s.top, isSel = edit && self.sel === s.id;
                var cls = "ppt-shape" + (flagged ? " is-flagged" : "") + (isSel ? " is-sel" : "")
                    + (matchSet[s.id] ? " is-match" : "") + (subFlag[s.id] ? " is-subflag" : "")
                    + (flagged && opt(fs, "FILL") ? " f-fill" : "") + (flagged && opt(fs, "OUTLINE") ? " f-outline" : "")
                    + (flagged && opt(fs, "PULSE") ? " f-pulse" : "") + (bg ? " has-bg" : "") + (s.isNew ? " is-new" : "");
                var label = self.pathOf(s) + (s.top ? " - " + s.top.value : "");
                if (s.type === "pin") {
                    var ic = ICONS[(s.icon || o.pinStyle || "PIN").toUpperCase()] || ICONS.PIN;
                    var fa = s.icon && /^fa-/.test(s.icon) ? s.icon : null;
                    if (fa) { ic = ICONS.PIN; }
                    var pin = el("div", cls + " ppt-pin");
                    pin.setAttribute("data-id", s.id);
                    pin.setAttribute("tabindex", "-1");
                    pin.setAttribute("role", "button");
                    pin.setAttribute("aria-label", label);
                    pin.style.left = s.pts[0][0] + "%";
                    pin.style.top = s.pts[0][1] + "%";
                    pin.style.setProperty("--c", c);
                    if (bg) { pin.style.setProperty("--bg", bg); }
                    pin.style.setProperty("--ax", (-ic.ax * 100) + "%");
                    pin.style.setProperty("--ay", (-ic.ay * 100) + "%");
                    pin.style.setProperty("--ar", ic.w / ic.h);
                    pin.innerHTML = "<svg viewBox=\"0 0 " + ic.w + " " + ic.h + "\" aria-hidden=\"true\"><path d=\"" + ic.p + "\"/>"
                        + (ic.hole && !fa ? "<circle cx=\"" + ic.hole[0] + "\" cy=\"" + ic.hole[1] + "\" r=\"" + ic.hole[2] + "\"/>" : "") + "</svg>"
                        + (fa ? "<span class=\"fa " + esc(fa) + " ppt-pin-fa\" aria-hidden=\"true\"></span>" : "");
                    ov.appendChild(pin);
                    s.el = pin;
                } else {
                    var b = bbox(s), node;
                    if (s.type === "ellipse") {
                        node = sv("ellipse", { cx: (b.x1 + b.x2) / 2, cy: (b.y1 + b.y2) / 2, rx: b.w / 2, ry: b.h / 2 });
                    } else {
                        node = sv("path", { d: path(s) });
                    }
                    node.setAttribute("class", cls);
                    node.setAttribute("data-id", s.id);
                    node.setAttribute("vector-effect", "non-scaling-stroke");
                    node.setAttribute("tabindex", "-1");
                    node.setAttribute("role", "button");
                    node.setAttribute("aria-label", label);
                    node.style.setProperty("--c", subFlag[s.id] && !flagged ? self.colorOf(subFlag[s.id]) : c);
                    if (bg) { node.style.setProperty("--bg", bg); }
                    svg.appendChild(node);
                    s.el = node;
                }
                // label and badge in the overlay (constant size at every zoom)
                if (s.label && !(o.showLabels === "NONE" && !edit)) {
                    var cc = centroid(s), lb = el("div", "ppt-label" + (s.type === "pin" ? " for-pin" : "") + (flagged ? " is-flagged" : "") + (isSel ? " is-sel" : ""));
                    lb.textContent = s.label;
                    lb.setAttribute("data-for", s.id);
                    lb.style.left = cc[0] + "%";
                    lb.style.top = cc[1] + "%";
                    ov.appendChild(lb);
                    self.lbls.push({ el: lb, s: s });
                }
                if (opt(fs, "BADGE") && s.badge != null && s.badge !== "") {
                    var bp = s.type === "pin" ? s.pts[0] : [bbox(s).x2, bbox(s).y1];
                    var bd = el("div", "ppt-badge" + (s.type === "pin" ? " for-pin" : ""));
                    bd.textContent = s.badge;
                    bd.style.left = bp[0] + "%";
                    bd.style.top = bp[1] + "%";
                    bd.style.setProperty("--c", c);
                    ov.appendChild(bd);
                }
            });
            // one Tab stop for all areas (the last focused one, else the top left one); arrow keys go from area to area
            var cur = this.focusId && this.byId[this.focusId] && list.indexOf(this.byId[this.focusId]) >= 0 ? this.byId[this.focusId] : null;
            if (!cur && list.length) {
                cur = list.reduce(function (a, b) {
                    var ca = centroid(a), cb = centroid(b);
                    return cb[1] < ca[1] - 1 || (Math.abs(cb[1] - ca[1]) <= 1 && cb[0] < ca[0]) ? b : a;
                });
            }
            if (cur) { this.rove(cur); }
            if (hadFocus && this.byId[hadFocus] && this.byId[hadFocus].el && this.byId[hadFocus].el.isConnected) {
                this.byId[hadFocus].el.focus({ preventScroll: true });
            }
            if (edit) { this.renderHandles(); if (!keepSide) { this.renderSide(); } }
            this.fitLabels();
            this.renderLegend();
            this.updatePages();
            this.updateOnly();
            if (this.drawing) { this.renderDraft(); }
            if (this.msgEl.classList.contains("is-busy")) { this.hideMsg(); }
            this.noteLost();
        },

        // areas on pages the file does not have (another PDF, or a page number in the data that is too high)
        lost: function () {
            var n = this.pages;
            return this.shapes.filter(function (s) { return s.page > n; });
        },

        noteLost: function () {
            if (!this.ready) { return; }
            var k = this.lost().length, key = k + "/" + this.pages + "/" + (this.fileKey || "");
            if (!k || this.lostKey === key) { this.lostKey = k ? key : null; return; }
            this.lostKey = key;
            this.flash(fmt(this.m.LOST_PAGES, k));
            if (w.console) { console.warn("PinPoint: " + k + " areas have a page number above the file's " + this.pages + " page(s)."); }
        },

        rove: function (s) {
            if (!s || !s.el) { return; }
            if (this.tabEl && this.tabEl !== s.el) { this.tabEl.setAttribute("tabindex", "-1"); }
            s.el.setAttribute("tabindex", "0");
            this.tabEl = s.el;
            this.focusId = s.id;
        },

        // arrow keys on a focused area: the nearest area in that direction
        focusNext: function (s, k) {
            var self = this, c = centroid(s), best = null, bs = Infinity;
            var dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
            this.shapes.forEach(function (x) {
                if (x === s || !x.el || !x.el.isConnected || !self.visible(x)) { return; }
                var q = centroid(x), dx = (q[0] - c[0]) * self.W / 100, dy = (q[1] - c[1]) * self.H / 100;
                var along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1] + dy * dir[0]);
                if (along <= 0.5) { return; }
                var sc = along + across * 2;
                if (sc < bs) { bs = sc; best = x; }
            });
            if (best) { best.el.focus({ preventScroll: true }); }
            return !!best;
        },

        // with labels always shown, a label wider or taller than its area on screen waits for hover or zoom
        fitLabels: function () {
            var self = this, z = this.z;
            (this.lbls || []).forEach(function (x) {
                var s = x.s, tight = false;
                if (s.type !== "pin") {
                    var b = bbox(s), need = Math.min(220, String(s.label).length * 7 + 16);
                    tight = b.w / 100 * self.W * z < need || b.h / 100 * self.H * z < 20;
                }
                if (x.tight !== tight) { x.tight = tight; x.el.classList.toggle("is-tight", tight); }
            });
        },

        pulse: function (s) {
            var e = s.el;
            if (!e) { return; }
            e.classList.remove("is-ping");
            void e.getBoundingClientRect();
            e.classList.add("is-ping");
            setTimeout(function () { e.classList.remove("is-ping"); }, 1600);
        },

        renderLegend: function () {
            var self = this, lg = this.legend, counts = {}, order = [];
            if (!opt(this.o.toolbar, "LEGEND")) { lg.hidden = true; return; }
            this.shapes.forEach(function (s) {
                if (!s.top || s.page !== self.page) { return; }
                var k = String(s.top.value);
                if (!(k.toUpperCase() in counts)) { counts[k.toUpperCase()] = 0; order.push(k); }
                counts[k.toUpperCase()]++;
            });
            var active = this.filter.values, any = Object.keys(active).length > 0;
            if (!order.length && !any) { lg.hidden = true; return; }
            order.sort(function (a, b) { return self.rank(a) - self.rank(b) || (a < b ? -1 : 1); });
            // with a filter on, "All" turns it off (also when the filtered values are on another page)
            lg.innerHTML = "<span class=\"ppt-legend-t\">" + esc(this.m.STATUS) + "</span>"
                + (any ? "<button type=\"button\" class=\"ppt-btn ppt-chip ppt-chip-all is-on\">" + esc(this.m.LEGEND_ALL) + "</button>" : "") + order.map(function (v) {
                var vc = self.valueColors(v), c = vc.c;
                var on = !any || active[v.toUpperCase()];
                return "<button type=\"button\" class=\"ppt-btn ppt-chip" + (on ? " is-on" : "") + "\" data-v=\"" + esc(v) + "\" aria-pressed=\""
                    + (any && on) + "\" style=\"--c:" + esc(c) + (vc.bg ? ";--bg:" + esc(vc.bg) : "") + "\"><i></i>" + esc(v) + " <b>" + counts[v.toUpperCase()] + "</b></button>";
            }).join("");
            lg.hidden = false;
        },

        toggleFlagValue: function (v) {
            var k = String(v).toUpperCase();
            if (this.filter.values[k]) { delete this.filter.values[k]; } else { this.filter.values[k] = true; }
            this.render();
            this.trigger("pinpoint_filter", { values: Object.keys(this.filter.values), statusOnly: this.filter.statusOnly });
        },

        filterStatus: function (values) {
            var self = this;
            this.filter.values = {};
            (values || []).forEach(function (v) { self.filter.values[String(v).toUpperCase()] = true; });
            this.render();
            this.trigger("pinpoint_filter", { values: Object.keys(this.filter.values), statusOnly: this.filter.statusOnly });
        },

        setStatusOnly: function (b) {
            this.filter.statusOnly = !!b;
            this.render();
            this.trigger("pinpoint_filter", { values: Object.keys(this.filter.values), statusOnly: this.filter.statusOnly });
        },

        updateOnly: function () {
            var b = this.root.querySelector(".ppt-only");
            if (b) {
                b.setAttribute("aria-pressed", String(this.filter.statusOnly));
                b.classList.toggle("is-on", this.filter.statusOnly);
                b.hidden = this.mode === "edit";
            }
        },

        highlight: function (keys) {
            var self = this;
            this.matches = [];
            (keys || []).forEach(function (k) { var s = self.find(k); if (s) { self.matches.push(s); } });
            this.filter.q = this.matches.length ? "*" : "";
            this.render();
        },

        search: function (q) {
            var self = this, n = this.root.querySelector(".ppt-qn");
            q = String(q || "").trim().toLowerCase();
            this.filter.q = q;
            this.matches = !q ? [] : this.shapes.filter(function (s) {
                var t = [s.label, s.code, self.pathOf(s), s.tipText, s.top ? s.top.value : "", s.badge].join(" ").toLowerCase();
                return t.indexOf(q) >= 0;
            });
            this.matches.sort(function (a, b) { return a.page - b.page || centroid(a)[1] - centroid(b)[1] || centroid(a)[0] - centroid(b)[0]; });
            this.matchAt = -1;
            this.searchTimer = null;
            this.updateSearch();
            this.render();
        },

        nextMatch: function (dir) {
            if (!this.matches.length) { return; }
            this.matchAt = this.matchAt < 0 && dir < 0 ? this.matches.length - 1 : (this.matchAt + dir + this.matches.length) % this.matches.length;
            this.updateSearch();
            this.zoomTo(this.matches[this.matchAt]);
        },

        updateSearch: function () {
            var r = this.root, n = r.querySelector(".ppt-qn"), q = r.querySelector(".ppt-q");
            if (!n) { return; }
            var has = !!(q && q.value.trim()), k = this.matches.length;
            n.textContent = !this.filter.q || this.filter.q === "*" ? "" : !k ? this.m.NO_MATCH : this.matchAt >= 0 ? (this.matchAt + 1) + " / " + k : String(k);
            r.querySelector(".ppt-qprev").hidden = r.querySelector(".ppt-qnext").hidden = !(has && k > 0);
            r.querySelector(".ppt-qx").hidden = !has;
        },

        find: function (key) {
            if (key == null) { return null; }
            key = String(key);
            return this.byId[key] || this.shapes.filter(function (s) { return s.code === key; })[0] || null;
        },

        shapeFromEl: function (t) {
            var e = t && t.closest ? t.closest("[data-id]") : null;
            return e && this.root.contains(e) ? this.byId[e.getAttribute("data-id")] : null;
        },

        // the shape under a point: a pin's element, else the smallest area containing it
        hit: function (e) {
            var s = this.shapeFromEl(e.target);
            if (s && s.type === "pin") { return s; }
            var p = this.toPct(e.clientX, e.clientY), best = null, self = this;
            this.shapes.forEach(function (x) {
                if (x.type === "pin" || !self.visible(x) || !inside(x, p[0], p[1])) { return; }
                if (!best || areaOf(x) < areaOf(best)) { best = x; }
            });
            return best;
        },

        // -------------------------------------------------------------------------------- tooltip
        hover: function (s, e) {
            if (this.hoverId && (!s || s.id !== this.hoverId)) {
                this.root.querySelectorAll(".is-hover").forEach(function (x) { x.classList.remove("is-hover"); });
            }
            this.hoverId = s ? s.id : null;
            if (!s || this.drag) { this.hideTip(); return; }
            if (s.el) { s.el.classList.add("is-hover"); }
            this.root.querySelectorAll(".ppt-label[data-for=" + cssStr(s.id) + "]").forEach(function (x) { x.classList.add("is-hover"); });
            if (this.mode === "edit" && this.tool !== "select") { this.hideTip(); return; }
            this.showTip(s, e);
        },

        tipHtml: function (s) {
            var self = this, t = this.o.tooltip;
            if (t) {
                return t.replace(/#([A-Z0-9_$]+)#/g, function (m, k) {
                    var v = self.token(s, k, {});
                    return v == null ? "" : esc(v);
                });
            }
            var h = "<div class=\"ppt-tip-t\">" + esc(this.pathOf(s)) + "</div>";
            if (s.tipText) { h += "<div class=\"ppt-tip-d\">" + esc(s.tipText) + "</div>"; }
            if (s.top) {
                var vc = self.valueColors(s.top.value, s.top);
                h += "<div class=\"ppt-tip-f\"><i style=\"--c:" + esc(vc.c) + (vc.bg ? ";--bg:" + esc(vc.bg) : "") + "\"></i><b>" + esc(s.top.value) + "</b>"
                    + (s.badge != null && s.badge !== "" ? " <span class=\"ppt-tip-b\">" + esc(s.badge) + "</span>" : "") + "</div>";
            }
            return h;
        },

        showTip: function (s, e) {
            var h = this.tipHtml(s);
            if (!h) { this.hideTip(); return; }
            this.tip.innerHTML = h;
            this.tip.hidden = false;
            this.tipShape = s;
            this.tipAt = e && e.clientX != null ? [e.clientX, e.clientY] : null;
            this.placeTip();
        },

        placeTip: function () {
            var s = this.tipShape, r = this.root.getBoundingClientRect(), t = this.tip, at = this.tipAt;
            if (!at) { var c = s.type === "pin" ? s.pts[0] : [centroid(s)[0], bbox(s).y1]; at = this.toClient(c[0], c[1]); }
            var x = at[0] - r.left + 14, y = at[1] - r.top + 16;
            var tw = t.offsetWidth, th = t.offsetHeight;
            if (x + tw > r.width - 4) { x = Math.max(4, at[0] - r.left - tw - 12); }
            if (y + th > r.height - 4) { y = Math.max(4, at[1] - r.top - th - 12); }
            t.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
        },

        hideTip: function () { this.tip.hidden = true; this.tipShape = null; },

        // -------------------------------------------------------------------------------- pointer input
        onDown: function (e) {
            if (e.button > 0 && e.pointerType === "mouse") { return; }
            if (e.target.closest(".ppt-msg") && !this.W) { return; }
            if (e.target.closest(".ppt-hint button")) { return; }
            try { this.vp.setPointerCapture(e.pointerId); } catch (x) { /* the pointer is already gone */ }
            this.pointers[e.pointerId] = [e.clientX, e.clientY];
            var ids = Object.keys(this.pointers);
            if (ids.length === 2) {
                var a = this.pointers[ids[0]], b = this.pointers[ids[1]];
                this.drag = { kind: "pinch", dist: Math.hypot(a[0] - b[0], a[1] - b[1]), z: this.z, moved: true,
                              mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
                this.cancelDraft();
                return;
            }
            if (ids.length > 2) { return; }
            var edit = this.mode === "edit", s;
            var h = e.target.closest(".ppt-handle");
            this.drag = { kind: "pan", x0: e.clientX, y0: e.clientY, px: this.px, py: this.py, moved: false, type: e.pointerType };
            if (edit && h) {
                this.drag = Object.assign(this.drag, { kind: "handle", h: +h.getAttribute("data-h"), mid: h.classList.contains("is-mid"), start: this.toPct(e.clientX, e.clientY) });
                this.beginChange();
                return;
            }
            if (edit && this.tool !== "select") {
                if (!this.canDrawHere()) { this.drag = null; return; }
                var p = this.toPct(e.clientX, e.clientY);
                if (p[0] < 0 || p[0] > 100 || p[1] < 0 || p[1] > 100) { return; }
                if (this.tool === "rect" || this.tool === "ellipse") {
                    this.drag = Object.assign(this.drag, { kind: "draw", start: p });
                    this.drawing = { type: this.tool, pts: [p, p] };
                } else {
                    this.drag.kind = "tap";
                }
                return;
            }
            s = this.hit(e);
            if (edit && s) {
                if (this.sel !== s.id) { this.select(s.id); }
                this.drag = Object.assign(this.drag, { kind: "move", id: s.id, start: this.toPct(e.clientX, e.clientY) });
                return;
            }
            this.drag.hit = s ? s.id : null;
        },

        onMove: function (e) {
            if (this.pointers[e.pointerId]) { this.pointers[e.pointerId] = [e.clientX, e.clientY]; }
            var g = this.drag;
            if (!g) {
                if (e.pointerType === "mouse") {
                    if (this.drawing && this.drawing.type === "polygon") { this.drawing.cursor = this.toPct(e.clientX, e.clientY); this.renderDraft(); }
                    var s = this.hit(e);
                    this.hover(s, e);
                    this.vp.style.cursor = this.mode === "edit" && this.tool !== "select" ? "crosshair" : (s ? "pointer" : "");
                    if (s && this.tipShape === s) { this.tipAt = [e.clientX, e.clientY]; this.placeTip(); }
                }
                return;
            }
            if (g.kind === "pinch") {
                var ids = Object.keys(this.pointers);
                if (ids.length < 2) { return; }
                var a = this.pointers[ids[0]], b = this.pointers[ids[1]];
                var dist = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
                // two fingers also move the plan
                this.px += mx - g.mx; this.py += my - g.my;
                g.mx = mx; g.my = my;
                this.zoomAt(g.z * dist / g.dist / this.z, mx, my);
                return;
            }
            var dx = e.clientX - g.x0, dy = e.clientY - g.y0;
            if (!g.moved && Math.hypot(dx, dy) > (g.type === "mouse" ? 3 : 8)) { g.moved = true; this.hideTip(); }
            if (!g.moved) { return; }
            var p = this.toPct(e.clientX, e.clientY);
            if (g.kind === "pan" || g.kind === "tap") {
                // one finger over the fitted plan scrolls the page: the plan stays put (and stays fitted)
                if (g.type !== "mouse" && this.root.classList.contains("is-coop")) { return; }
                this.px = g.px + dx; this.py = g.py + dy;
                this.fitted = false;
                this.apply();
            } else if (g.kind === "draw") {
                var q = [clamp(p[0], 0, 100), clamp(p[1], 0, 100)];
                if (e.shiftKey) {
                    var side = Math.max(Math.abs(q[0] - g.start[0]) * this.W, Math.abs(q[1] - g.start[1]) * this.H);
                    q = [g.start[0] + Math.sign(q[0] - g.start[0] || 1) * side / this.W, g.start[1] + Math.sign(q[1] - g.start[1] || 1) * side / this.H];
                }
                this.drawing.pts = [g.start, q];
                this.renderDraft();
            } else if (g.kind === "move") {
                if (!g.began) { this.beginChange(); g.began = true; }
                this.moveShape(g.id, p[0] - g.start[0], p[1] - g.start[1]);
                g.start = p;
            } else if (g.kind === "handle") {
                this.dragHandle(g, p, e.shiftKey);
            }
        },

        onUp: function (e, cancel) {
            delete this.pointers[e.pointerId];
            var g = this.drag;
            if (!g) { return; }
            if (g.kind === "pinch") {
                if (!Object.keys(this.pointers).length) { this.drag = null; }
                return;
            }
            this.drag = null;
            if (cancel) { this.cancelDraft(); return; }
            var p = this.toPct(e.clientX, e.clientY);
            if (g.kind === "draw") {
                var dr = this.drawing;
                this.drawing = null;
                var b = bbox(dr);
                if (b.w * this.W / 100 > 6 && b.h * this.H / 100 > 6) { this.addShape(dr.type, dr.pts); } else { this.renderDraft(); }
                return;
            }
            if (g.kind === "tap" && !g.moved) {
                if (this.tool === "pin") { this.addShape("pin", [[clamp(p[0], 0, 100), clamp(p[1], 0, 100)]]); }
                else if (this.tool === "polygon") { this.polyPoint(p, g.type); }
                return;
            }
            if (g.kind === "handle" && !g.moved) {
                this.pending = null;
                var now = Date.now(), hs = this.byId[this.sel], lt = this.lastHandleTap;
                if (lt && now - lt.t < 350 && lt.h === g.h && !g.mid && hs && hs.type === "polygon" && hs.pts.length > 3) {
                    this.lastHandleTap = null;
                    this.beginChange();
                    hs.pts.splice(g.h, 1);
                    this.endChange();
                } else { this.lastHandleTap = { t: now, h: g.h }; }
                return;
            }
            if (g.kind === "move" || g.kind === "handle") {
                if (g.began || g.kind === "handle") { this.endChange(); }
                if (!g.moved && g.kind === "move") { this.select(g.id); }
                return;
            }
            if (g.kind === "pan" && !g.moved) {
                if (this.mode === "edit") { this.select(null); return; }
                this.tap(g.hit ? this.byId[g.hit] : null, p, e);
            }
        },

        onDbl: function (e) {
            if (this.mode === "edit" && this.drawing && this.drawing.type === "polygon") { e.preventDefault(); this.finishPolygon(); }
        },

        // a click or tap in view mode; with a Double Click action the single click waits a moment
        tap: function (s, p, e) {
            var self = this, now = Date.now(), o = this.o;
            if (this.lastTap && now - this.lastTap.t < 320 && this.lastTap.id === (s && s.id)
                && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 24) {
                clearTimeout(this.tapTimer);
                this.lastTap = null;
                if (s) { this.act(s, "dblclick", p, e); }
                return;
            }
            this.lastTap = { t: now, id: s && s.id, x: e.clientX, y: e.clientY };
            var wait = s && o.dblClick !== "NONE" ? 260 : 0;
            clearTimeout(this.tapTimer);
            this.tapTimer = setTimeout(function () {
                if (s) {
                    if (e.pointerType !== "mouse" && o.click === "NONE") { self.showTip(s, null); }
                    self.act(s, "click", p, e);
                } else {
                    self.hideTip();
                    if (p[0] >= 0 && p[0] <= 100 && p[1] >= 0 && p[1] <= 100) { self.spot(p, e); }
                }
            }, wait);
        },

        eventData: function (s, p) {
            var d0 = this.publicShape(s);
            d0.clickX = p ? r6(p[0]) : null;
            d0.clickY = p ? r6(p[1]) : null;
            return d0;
        },

        publicShape: function (s) {
            var c = centroid(s);
            return {
                id: s.id, code: s.code, label: s.label, path: this.pathOf(s), parentId: s.parent, page: s.page, type: s.type,
                x: r6(c[0]), y: r6(c[1]), shape: shapeJson(s), color: s.color, icon: s.icon,
                status: s.top ? s.top.value : null, statusColor: s.top ? this.colorOf(s) : null, badge: s.badge == null ? null : s.badge,
                row: Object.assign({}, s.data || {}), isNew: !!s.isNew
            };
        },

        act: function (s, kind, p, e) {
            var o = this.o, action = kind === "dblclick" ? o.dblClick : o.click;
            // items first: a dynamic action on the event can then submit them
            if (action === "ITEMS") { this.setItemsFor(s, p); }
            this.trigger(kind === "dblclick" ? "pinpoint_dblclick" : "pinpoint_click", this.eventData(s, p));
            if (action === "LINK") { this.openLink("C", s, p, e); }
        },

        spot: function (p, e) {
            var o = this.o, data = { x: r6(p[0]), y: r6(p[1]), page: this.page };
            if (o.spotClick === "ITEMS") { this.setItemsFor(null, p); }
            this.trigger("pinpoint_spot_click", data);
            if (o.spotClick === "LINK") { this.openLink("S", null, p, e); }
        },

        token: function (s, k, p) {
            k = String(k).toUpperCase();
            var c = s ? centroid(s) : null;
            switch (k) {
                case "ID": return s ? s.id : null;
                case "CODE": return s ? s.code : null;
                case "LABEL": return s ? s.label : null;
                case "PATH": return s ? this.pathOf(s) : null;
                case "PARENT_ID": return s ? s.parent : null;
                case "PARENT_LABEL": return s && s.parent && this.byId[s.parent] ? this.byId[s.parent].label : null;
                case "PAGE": return s ? s.page : this.page;
                case "X": return p && p[0] != null ? r6(p[0]) : (c ? r6(c[0]) : null);
                case "Y": return p && p[1] != null ? r6(p[1]) : (c ? r6(c[1]) : null);
                case "SHAPE": return s ? shapeJson(s) : null;
            }
            return s && s.data && k in s.data ? s.data[k] : null;
        },

        setItemsFor: function (s, p) {
            var self = this;
            String(this.o.setItems || "").split(",").forEach(function (pair) {
                var i = pair.indexOf(":"), item = (i < 0 ? pair : pair.slice(0, i)).trim(), tok = i < 0 ? "ID" : pair.slice(i + 1).trim();
                if (!item) { return; }
                var v = self.token(s, tok || "ID", p);
                if (w.apex && apex.item) { apex.item(item).setValue(v == null ? "" : String(v)); }
            });
        },

        openLink: function (kind, s, p, e) {
            var self = this;
            if ((kind === "C" && !this.o.link) || (kind === "S" && !this.o.spotLink)) { return; }
            this.call("LINK", {
                x02: kind, x03: s ? s.id : null,
                x05: p ? String(r6(p[0])) : null, x06: p ? String(r6(p[1])) : null, x07: String(s ? s.page : this.page)
            }).then(function (r) {
                if (!r || r.ok === false || !r.url) { throw new Error((r && r.reason) || self.m.LINK_ERROR); }
                self.navigate(r.url, e);
            })["catch"](function (err) { self.error(err.message || self.m.LINK_ERROR); });
        },

        navigate: function (url, e) {
            this.awaitDialog = true;
            if (/^javascript:/i.test(url)) {
                var code = url.replace(/^javascript:/i, "");
                try { code = decodeURIComponent(code); } catch (x) { /* keep */ }
                try { new Function(code).call(this.regionEl); } catch (x) { this.error(this.m.LINK_ERROR); }
                return;
            }
            if (e && (e.ctrlKey || e.metaKey) && !/^#action\$/.test(url)) { w.open(url, "_blank", "noopener"); return; }
            if (w.apex && apex.navigation) { apex.navigation.redirect(url); } else { w.location.href = url; }
        },

        error: function (msg) {
            if (w.apex && apex.message && apex.message.showErrors) {
                apex.message.clearErrors();
                apex.message.showErrors([{ type: "error", location: "page", message: msg, unsafe: false }]);
            } else if (w.console) { console.error("PinPoint:", msg); }
        },

        flash: function (msg) {
            var self = this, h = this.hintEl;
            h.textContent = msg;
            h.removeAttribute("data-html");
            h.classList.remove("has-btn");
            h.hidden = false;
            h.classList.add("is-flash");
            clearTimeout(this.flashTimer);
            this.flashTimer = setTimeout(function () { h.classList.remove("is-flash"); self.updateHint(); }, 3200);
        },

        showMsg: function (text, busy) {
            this.msgEl.hidden = false;
            this.msgEl.classList.toggle("is-busy", !!busy);
            this.msgEl.classList.toggle("is-error", !busy);
            this.msgEl.querySelector(".ppt-msg-t").textContent = text;
            var rb = this.msgEl.querySelector(".ppt-retry");
            if (rb) { rb.hidden = true; }
        },

        hideMsg: function () { this.msgEl.hidden = true; this.msgEl.classList.remove("is-busy", "is-error"); },

        // -------------------------------------------------------------------------------- keyboard
        onKey: function (e) {
            var k = e.key, s, edit = this.mode === "edit";
            if (e.target.closest("input,select,textarea")) { return; }
            if ((k === "Enter" || k === " ") && (s = this.shapeFromEl(e.target))) {
                e.preventDefault();
                if (edit) { this.select(s.id); return; }
                var c = centroid(s);
                this.act(s, e.shiftKey ? "dblclick" : "click", c, e);
                return;
            }
            if (edit) {
                if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) { this.redo(); } else { this.undo(); } return; }
                if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "y") { e.preventDefault(); this.redo(); return; }
                if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "c" && this.sel) { this.clip = this.byId[this.sel]; return; }
                if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "v" && this.clip) { e.preventDefault(); this.duplicate(this.clip); return; }
                if (k === "Escape") { if (this.drawing) { this.cancelDraft(); } else { this.select(null); } return; }
                if (k === "Enter" && this.drawing && this.drawing.type === "polygon") { this.finishPolygon(); return; }
                if (k === "Backspace" && this.drawing && this.drawing.type === "polygon") { e.preventDefault(); this.drawing.pts.pop(); if (!this.drawing.pts.length) { this.cancelDraft(); } else { this.renderDraft(); } return; }
                if ((k === "Delete" || k === "Backspace") && this.sel) { e.preventDefault(); this.deleteSelected(); return; }
                if (/^Arrow/.test(k) && this.sel && this.byId[this.sel] && this.byId[this.sel].page === this.page) {
                    e.preventDefault();
                    var st = e.shiftKey ? 1 : 0.1;
                    this.beginChange();
                    this.moveShape(this.sel, k === "ArrowLeft" ? -st : k === "ArrowRight" ? st : 0, k === "ArrowUp" ? -st : k === "ArrowDown" ? st : 0);
                    this.endChange();
                    return;
                }
                var tools = { v: "select", p: "pin", r: "rect", e: "ellipse", g: "polygon" };
                if (!e.ctrlKey && !e.metaKey && !e.altKey && tools[k.toLowerCase()] && this.root.querySelector("[data-tool=\"" + tools[k.toLowerCase()] + "\"]")) {
                    this.setTool(tools[k.toLowerCase()]); return;
                }
            }
            if (/^Arrow/.test(k) && !e.altKey && (s = this.shapeFromEl(e.target))) { e.preventDefault(); this.focusNext(s, k); return; }
            if (k === "+" || k === "=") { e.preventDefault(); this.zoomBy(1.25); }
            else if (k === "-" || k === "_") { e.preventDefault(); this.zoomBy(0.8); }
            else if (k === "0") { e.preventDefault(); this.fit(true); }
            else if (/^Arrow/.test(k) && !this.sel) {
                e.preventDefault();
                var st2 = e.shiftKey ? 200 : 60;
                this.px += k === "ArrowLeft" ? st2 : k === "ArrowRight" ? -st2 : 0;
                this.py += k === "ArrowUp" ? st2 : k === "ArrowDown" ? -st2 : 0;
                this.fitted = false;
                this.apply();
            } else if (k === "PageDown" && this.pages > 1) { e.preventDefault(); this.setPage(this.page + 1); }
            else if (k === "PageUp" && this.pages > 1) { e.preventDefault(); this.setPage(this.page - 1); }
        },

        // -------------------------------------------------------------------------------- edit mode
        setMode: function (m, quiet) {
            m = m === "edit" && this.o.canEdit && this.editOk ? "edit" : "view";
            if (m === this.mode) { return; }
            if (m === "view" && this.o.saveTo !== "ITEM" && this.isChanged() && !quiet) {
                if (!w.confirm(this.m.CONFIRM_DISCARD)) { return; }
                this.discard(true);
            }
            this.mode = m;
            this.cancelDraft();
            this.hideTip();
            var b = this.root.querySelector(".ppt-edit");
            if (b) {
                b.setAttribute("aria-pressed", String(m === "edit"));
                b.classList.toggle("is-on", m === "edit");
                b.querySelector(".ppt-btn-l").textContent = m === "edit" ? this.m.DONE : this.m.EDIT;
            }
            if (this.toolsBar) { this.toolsBar.hidden = m !== "edit"; }
            this.coop();
            if (this.side) { this.side.hidden = m !== "edit"; }
            if (m === "view") { this.sel = null; }
            this.setTool("select");
            this.render();
            this.updateUndo();
            this.trigger("pinpoint_mode_change", { mode: m });
        },

        setTool: function (t) {
            this.tool = t || "select";
            if (this.tool === "select") { this.placing = null; }
            this.cancelDraft();
            this.root.querySelectorAll(".ppt-tool").forEach(function (b) {
                var on = b.getAttribute("data-tool") === t;
                b.setAttribute("aria-checked", String(on));
                b.classList.toggle("is-on", on);
            });
            if (t !== "select") { this.hideTip(); }
            this.updateHint();
        },

        updateHint: function () {
            var h = this.hintEl, m = this.m, t = this.tool, txt = "";
            if (h.classList.contains("is-flash")) { return; }
            if (this.mode === "edit") {
                txt = t === "pin" ? m.HINT_PIN : (t === "rect" || t === "ellipse") ? m.HINT_DRAG : t === "polygon" ? m.HINT_POLY : "";
                var pl = this.placingRow();
                if (txt && pl) { txt = fmt(m.HINT_PLACE, pl.label || pl.code) + " " + txt; }
                else if (txt && this.subOf && this.byId[this.subOf]) { txt = fmt(m.HINT_SUB, this.byId[this.subOf].label || this.byId[this.subOf].code) + " " + txt; }
            }
            // a polygon being drawn: Finish and Cancel buttons (phones have no Enter key or double-click)
            var poly = this.mode === "edit" && this.drawing && this.drawing.type === "polygon";
            var html = esc(txt) + (poly ? " " + "<button type=\"button\" class=\"ppt-btn ppt-pcancel\">" + esc(m.CANCEL) + "</button>"
                + (this.drawing.pts.length >= 3 ? "<button type=\"button\" class=\"ppt-btn ppt-pfin is-hot\">" + esc(m.FINISH) + "</button>" : "") : "");
            if (h.getAttribute("data-html") !== html) { h.innerHTML = html; h.setAttribute("data-html", html); }
            h.classList.toggle("has-btn", !!poly);
            h.hidden = !txt;
        },

        // the row without a shape that is being drawn on the plan
        placingRow: function () {
            var id = this.placing;
            if (!id) { return null; }
            if (!this.byId[id]) { return this.unplaced.filter(function (u) { return u.id === id; })[0] || null; }
            // an area on a page the file does not have can be drawn again on this page
            return this.byId[id].page > this.pages ? this.byId[id] : null;
        },

        // without a PDF Page Column every area is saved and shown on page 1: drawing on other pages would be lost
        canDrawHere: function () {
            if (this.page === 1 || this.o.roles.page) { return true; }
            this.flash(this.m.PAGE1_ONLY);
            if (w.console) { console.warn("PinPoint: set the PDF Page Column to draw on page 2 and later."); }
            return false;
        },

        select: function (id) {
            if (this.sel === id) { return; }
            this.sel = id && this.byId[id] ? id : null;
            if (!this.sel) { this.subOf = null; }
            this.render();
            this.updateUndo();
            if (this.mode === "edit") {
                this.trigger("pinpoint_select", this.sel ? this.publicShape(this.byId[this.sel]) : null);
            }
        },

        snapshotOrig: function () {
            var self = this;
            this.orig = {};
            this.shapes.forEach(function (s) { self.orig[s.id] = self.sig(s); });
        },

        sig: function (s) {
            return JSON.stringify([s.code, s.label, s.parent, s.page, shapeJson(s), s.color || null, s.icon || null]);
        },

        state: function () {
            return this.shapes.map(function (s) {
                return Object.assign({}, s, { pts: s.pts.map(function (p) { return p.slice(); }), el: null });
            });
        },

        restore: function (st) {
            var self = this;
            this.shapes = st.map(function (s) { return Object.assign({}, s, { pts: s.pts.map(function (p) { return p.slice(); }) }); });
            this.byId = {};
            this.shapes.forEach(function (s) { self.byId[s.id] = s; });
            if (this.sel && !this.byId[this.sel]) { this.sel = null; }
        },

        beginChange: function () {
            this.pending = this.state();
        },

        endChange: function () {
            if (this.pending) {
                this.undoStack.push(this.pending);
                if (this.undoStack.length > 100) { this.undoStack.shift(); }
                this.redoStack = [];
                this.pending = null;
            }
            this.changed();
        },

        changed: function () {
            this.render();
            this.updateUndo();
            this.writeItem();
            this.trigger("pinpoint_change", { changed: this.isChanged() });
        },

        undo: function () {
            if (!this.undoStack.length) { return; }
            this.redoStack.push(this.state());
            this.restore(this.undoStack.pop());
            this.changed();
        },

        redo: function () {
            if (!this.redoStack.length) { return; }
            this.undoStack.push(this.state());
            this.restore(this.redoStack.pop());
            this.changed();
        },

        updateUndo: function () {
            var q = this.root.querySelector.bind(this.root), ch = this.isChanged();
            if (!this.toolsBar) { return; }
            q(".ppt-undo").disabled = !this.undoStack.length;
            q(".ppt-redo").disabled = !this.redoStack.length;
            q(".ppt-del").disabled = !this.sel;
            var st = q(".ppt-status"), sv0 = q(".ppt-save"), ds = q(".ppt-discard");
            if (this.o.saveTo === "ITEM") { st.textContent = ch ? this.m.KEPT_IN_ITEM : ""; }
            else if (!this.saving) { st.textContent = ch ? this.m.UNSAVED : ""; }
            if (sv0) { sv0.disabled = !ch || this.saving; }
            if (ds) { ds.disabled = !ch || this.saving; }
            this.root.classList.toggle("is-dirty", ch);
        },

        isChanged: function () {
            var self = this, n = 0;
            if (this.shapes.some(function (s) { return s.isNew || self.orig[s.id] !== self.sig(s); })) { return true; }
            this.shapes.forEach(function (s) { if (!s.isNew) { n++; } });
            return n !== Object.keys(this.orig).length;
        },

        uniqueCode: function (base, skip) {
            var self = this, b = String(base || "AREA").toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "AREA";
            var c = b, i = 1;
            while (this.shapes.some(function (s) { return s !== skip && s.code === c; })) { c = b + "_" + (++i); }
            return c;
        },

        addShape: function (type, pts) {
            var m = this.m, parent = null, self = this, row = this.placingRow();
            if (!this.canDrawHere()) { this.drawing = null; this.renderDraft(); return; }
            this.beginChange();
            var s = { id: "~" + (++this.newSeq), type: type, pts: pts.map(function (p) { return [r6(clamp(p[0], 0, 100)), r6(clamp(p[1], 0, 100))]; }),
                page: this.page, label: "", color: null, icon: null, status: null, badge: null, data: {}, isNew: true, top: null };
            if (row) {
                // a row of the region query without a shape: it keeps its ID, code, label and status, and is saved as an update
                s = Object.assign({}, row, { type: type, pts: s.pts, page: this.page, el: null });
                // an area from a page the file does not have: drawn again here, so the old copy goes
                this.shapes = this.shapes.filter(function (x) { return x.id !== s.id; });
                if (!s.parent || !this.byId[s.parent]) {
                    s.parent = null;
                    var c0 = centroid(s);
                    this.shapes.forEach(function (x) {
                        if (x.type !== "pin" && x.page === self.page && inside(x, c0[0], c0[1]) && (!s.parent || areaOf(x) < areaOf(self.byId[s.parent]))) { s.parent = x.id; }
                    });
                    if (!this.o.roles.parent) { s.parent = row.parent; }
                }
                this.shapes.push(s);
                this.byId[s.id] = s;
                this.applyStatus();
                this.sel = s.id;
                this.placing = null;
                this.drawing = null;
                this.setTool("select");
                this.endChange();
                return;
            }
            // the parent: the area picked with "Add a sub-area", else the selected area around the new one
            var c = centroid(s), cand = this.subOf ? this.byId[this.subOf] : (this.sel ? this.byId[this.sel] : null);
            if (cand && cand.type !== "pin" && (this.subOf || inside(cand, c[0], c[1]))) { parent = cand.id; }
            if (!parent && !this.subOf) {
                this.shapes.forEach(function (x) {
                    if (x.type !== "pin" && x.page === self.page && inside(x, c[0], c[1]) && (!parent || areaOf(x) < areaOf(self.byId[parent]))) { parent = x.id; }
                });
            }
            s.parent = this.o.roles.parent ? parent : null;
            s.label = type === "pin" ? m.NEW_PIN : m.NEW_AREA;
            s.code = this.uniqueCode(s.label);
            s.autoCode = true;
            this.shapes.push(s);
            this.byId[s.id] = s;
            this.sel = s.id;
            this.subOf = null;
            this.drawing = null;
            this.setTool("select");
            this.endChange();
            var inp = this.side && this.side.querySelector(".ppt-f-label");
            if (inp) { inp.focus(); inp.select(); }
        },

        duplicate: function (src) {
            var self = this;
            if (!src || !this.byId[src.id]) { return; }
            if (!this.canDrawHere()) { return; }
            src = this.byId[src.id];
            this.beginChange();
            var s = Object.assign({}, src, {
                id: "~" + (++this.newSeq), isNew: true, status: null, badge: null, top: null, data: {}, el: null,
                pts: src.pts.map(function (p) { return [clamp(p[0] + 2, 0, 100), clamp(p[1] + 2, 0, 100)]; }), page: this.page
            });
            // pasted on another page: not inside the copied area's parent any more
            if (s.parent && (!this.byId[s.parent] || this.byId[s.parent].page !== this.page)) { s.parent = null; }
            s.code = this.uniqueCode(src.code, s);
            this.shapes.push(s);
            this.byId[s.id] = s;
            this.sel = s.id;
            this.clip = s;
            this.endChange();
            void self;
        },

        // (a parent loop in the data, A in B and B in A, must not hang the page)
        descendants: function (id) {
            var out = [], self = this, seen = {};
            seen[id] = true;
            (function walk(pid) {
                self.shapes.forEach(function (s) { if (s.parent === pid && !seen[s.id]) { seen[s.id] = true; out.push(s); walk(s.id); } });
            })(id);
            return out;
        },

        moveShape: function (id, dx, dy) {
            var s = this.byId[id];
            if (!s) { return; }
            // sub-areas move along, but not those on other pages of the PDF
            var group = [s].concat(this.descendants(id).filter(function (x) { return x.page === s.page; })), x1 = 100, y1 = 100, x2 = 0, y2 = 0;
            group.forEach(function (g) { g.pts.forEach(function (p) { x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]); x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]); }); });
            dx = clamp(dx, -x1, 100 - x2);
            dy = clamp(dy, -y1, 100 - y2);
            group.forEach(function (g) { g.pts = g.pts.map(function (p) { return [r6(p[0] + dx), r6(p[1] + dy)]; }); });
            this.renderSoon();
        },

        dragHandle: function (g, p, shift) {
            var s = this.byId[this.sel];
            if (!s) { return; }
            p = [r6(clamp(p[0], 0, 100)), r6(clamp(p[1], 0, 100))];
            if (s.type === "polygon") {
                if (g.mid) { s.pts.splice(g.h + 1, 0, p); g.mid = false; g.h = g.h + 1; } else { s.pts[g.h] = p; }
            } else {
                var b = bbox(s), opp = [[b.x2, b.y2], [b.x1, b.y2], [b.x1, b.y1], [b.x2, b.y1]][g.h];
                if (shift) {
                    var side = Math.max(Math.abs(p[0] - opp[0]) * this.W, Math.abs(p[1] - opp[1]) * this.H);
                    p = [opp[0] + Math.sign(p[0] - opp[0] || 1) * side / this.W, opp[1] + Math.sign(p[1] - opp[1] || 1) * side / this.H];
                }
                s.pts = [opp, p];
            }
            this.renderSoon();
        },

        renderHandles: function () {
            var s = this.sel ? this.byId[this.sel] : null, ov = this.ov;
            if (!s || s.page !== this.page || s.type === "pin") { return; }
            var pts, b;
            if (s.type === "polygon") { pts = s.pts; } else { b = bbox(s); pts = [[b.x1, b.y1], [b.x2, b.y1], [b.x2, b.y2], [b.x1, b.y2]]; }
            pts.forEach(function (p, i) {
                var h = el("div", "ppt-handle");
                h.setAttribute("data-h", i);
                h.style.left = p[0] + "%"; h.style.top = p[1] + "%";
                ov.appendChild(h);
            });
            if (s.type === "polygon") {
                pts.forEach(function (p, i) {
                    var q = pts[(i + 1) % pts.length], h = el("div", "ppt-handle is-mid");
                    h.setAttribute("data-h", i);
                    h.style.left = (p[0] + q[0]) / 2 + "%"; h.style.top = (p[1] + q[1]) / 2 + "%";
                    ov.appendChild(h);
                });
            }
        },

        polyPoint: function (p, ptype) {
            p = [r6(clamp(p[0], 0, 100)), r6(clamp(p[1], 0, 100))];
            if (!this.drawing) { this.drawing = { type: "polygon", pts: [p] }; this.renderDraft(); return; }
            var f = this.drawing.pts[0], fc = this.toClient(f[0], f[1]), pc = this.toClient(p[0], p[1]);
            if (this.drawing.pts.length > 2 && Math.hypot(fc[0] - pc[0], fc[1] - pc[1]) < (ptype && ptype !== "mouse" ? 24 : 12)) { this.finishPolygon(); return; }
            this.drawing.pts.push(p);
            this.renderDraft();
        },

        finishPolygon: function () {
            var dr = this.drawing;
            if (!dr) { return; }
            // a double-click adds the same corner twice
            var self = this, pts = dr.pts.filter(function (p, i, a) {
                return i === 0 || Math.hypot((p[0] - a[i - 1][0]) * self.W * self.z / 100, (p[1] - a[i - 1][1]) * self.H * self.z / 100) > 5;
            });
            this.drawing = null;
            if (pts.length >= 3) { this.addShape("polygon", pts); } else { this.renderDraft(); }
        },

        cancelDraft: function () {
            if (this.drawing) { this.drawing = null; this.renderDraft(); }
        },

        cancelDraw: function () { this.cancelDraft(); },

        renderDraft: function () {
            var old = this.svg.querySelector(".ppt-draft");
            if (old) { old.remove(); }
            this.ov.querySelectorAll(".ppt-dot").forEach(function (x) { x.remove(); });
            var dr = this.drawing, ov = this.ov;
            this.updateHint();
            if (!dr) { return; }
            var node, b = bbox(dr);
            if (dr.type === "rect") { node = sv("path", { d: path({ type: "rect", pts: dr.pts }) }); }
            else if (dr.type === "ellipse") { node = sv("ellipse", { cx: (b.x1 + b.x2) / 2, cy: (b.y1 + b.y2) / 2, rx: b.w / 2, ry: b.h / 2 }); }
            else {
                var pts = dr.pts.concat(dr.cursor ? [dr.cursor] : []);
                node = sv("polyline", { points: pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ") });
                dr.pts.forEach(function (p, i) {
                    var dot = el("div", "ppt-dot" + (i === 0 ? " is-first" : ""));
                    dot.style.left = p[0] + "%"; dot.style.top = p[1] + "%";
                    ov.appendChild(dot);
                });
            }
            node.setAttribute("class", "ppt-draft");
            node.setAttribute("vector-effect", "non-scaling-stroke");
            this.svg.appendChild(node);
        },

        deleteSelected: function () {
            var s = this.sel ? this.byId[this.sel] : null, self = this;
            if (!s) { return; }
            var kids = this.descendants(s.id);
            if (kids.length && !w.confirm(fmt(this.m.CONFIRM_DELETE, s.label || s.code, kids.length))) { return; }
            this.beginChange();
            var gone = {};
            [s].concat(kids).forEach(function (x) { gone[x.id] = true; });
            this.shapes = this.shapes.filter(function (x) { return !gone[x.id]; });
            Object.keys(gone).forEach(function (k) { delete self.byId[k]; });
            this.sel = null;
            this.endChange();
        },

        // the edit panel: area tree and the selected area's properties
        renderSide: function () {
            var self = this, m = this.m, side = this.side, s = this.sel ? this.byId[this.sel] : null;
            if (!side) { return; }
            var fq = side.querySelector(".ppt-tf"), fv = fq ? fq.value : "", focus = d.activeElement && side.contains(d.activeElement) ? d.activeElement.className : null;
            var h = "<div class=\"ppt-side-h\"><b>" + esc(m.AREAS) + "</b><span class=\"ppt-side-n\">" + this.shapes.length + "</span></div>"
                + "<input type=\"search\" class=\"ppt-tf\" placeholder=\"" + esc(m.FILTER) + "\" aria-label=\"" + esc(m.FILTER) + "\" value=\"" + esc(fv) + "\">"
                + "<ul class=\"ppt-tree\">" + this.treeHtml(fv) + "</ul><div class=\"ppt-un\">" + this.unplacedHtml(fv) + "</div><div class=\"ppt-props\">";
            if (!s) {
                h += "<p class=\"ppt-empty\">" + esc(m.NOTHING_SELECTED) + "</p>";
            } else {
                var dl = this.labels.length ? "<datalist id=\"" + esc(this.id) + "_ppt_dl\">" + this.labels.map(function (l) { return "<option value=\"" + esc(l.d) + "\">"; }).join("") + "</datalist>" : "";
                h += "<label>" + esc(m.LABEL) + "<input type=\"text\" class=\"ppt-f-label\" maxlength=\"400\" value=\"" + esc(s.label) + "\"" + (dl ? " list=\"" + esc(this.id) + "_ppt_dl\"" : "") + "></label>" + dl;
                if (this.o.roles.code) { h += "<label>" + esc(m.CODE) + "<input type=\"text\" class=\"ppt-f-code\" maxlength=\"100\" value=\"" + esc(s.code) + "\"></label>"; }
                if (this.o.roles.parent) {
                    var bad = {};
                    bad[s.id] = true;
                    this.descendants(s.id).forEach(function (x) { bad[x.id] = true; });
                    h += "<label>" + esc(m.PARENT) + "<select class=\"ppt-f-parent\"><option value=\"\">" + esc(m.NONE) + "</option>"
                        + this.shapes.filter(function (x) { return !bad[x.id] && x.type !== "pin" && (x.page === s.page || x.id === s.parent); }).map(function (x) {
                            return "<option value=\"" + esc(x.id) + "\"" + (x.id === s.parent ? " selected" : "") + ">" + esc(self.pathOf(x)) + "</option>";
                        }).join("") + "</select></label>";
                }
                if (this.o.roles.color) {
                    h += "<label>" + esc(m.COLOR) + "<span class=\"ppt-f-row\"><input type=\"color\" class=\"ppt-f-color\" value=\"" + esc(/^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color : "#2563eb")
                        + "\"><button type=\"button\" class=\"ppt-btn ppt-f-nocolor\"" + (s.color ? "" : " disabled") + ">" + esc(m.AUTO) + "</button></span></label>";
                }
                if (s.type === "pin" && this.o.roles.icon) {
                    h += "<label>" + esc(m.ICON) + "<select class=\"ppt-f-icon\"><option value=\"\">" + esc(m.AUTO) + "</option>"
                        + Object.keys(ICONS).map(function (k) { return "<option value=\"" + k + "\"" + ((s.icon || "").toUpperCase() === k ? " selected" : "") + ">" + k.charAt(0) + k.slice(1).toLowerCase() + "</option>"; }).join("")
                        + "</select></label>";
                }
                h += "<div class=\"ppt-f-btns\">" + (s.type !== "pin" && this.o.roles.parent ? "<button type=\"button\" class=\"ppt-btn ppt-f-sub\">" + icon("fa-plus") + "<span class=\"ppt-btn-l\">" + esc(m.ADD_SUB) + "</span></button>" : "")
                    + "<button type=\"button\" class=\"ppt-btn ppt-f-del\">" + icon("fa-trash-o") + "<span class=\"ppt-btn-l\">" + esc(m.DELETE) + "</span></button></div>";
            }
            side.innerHTML = h + "</div>";
            if (focus) {
                var f = side.querySelector("." + focus.split(" ")[0]);
                if (f) { f.focus(); if (f.setSelectionRange && f.value) { try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) { /* n/a */ } } }
            }
            if (!this.sideBound) { this.bindSide(); }
            var cur = side.querySelector(".ppt-ti.is-sel");
            if (cur && cur.scrollIntoView && !focus) { cur.scrollIntoView({ block: "nearest" }); }
        },

        treeHtml: function (fv) {
            var self = this, m = this.m, kids = {}, q = String(fv || "").trim().toLowerCase();
            this.shapes.forEach(function (x) { var p = x.parent && self.byId[x.parent] ? x.parent : ""; (kids[p] = kids[p] || []).push(x); });
            Object.keys(kids).forEach(function (k) {
                kids[k].sort(function (a, b) { return a.page - b.page || String(a.label || a.code).localeCompare(String(b.label || b.code)); });
            });
            function li(x, lvl) {
                var t = (x.label || "") + " " + x.code, sub = (kids[x.id] || []).map(function (c) { return li(c, lvl + 1); }).join("");
                if (q && t.toLowerCase().indexOf(q) < 0 && !sub) { return ""; }
                return "<li><button type=\"button\" class=\"ppt-ti" + (x.id === self.sel ? " is-sel" : "") + "\" data-pick=\"" + esc(x.id) + "\" style=\"--lvl:" + lvl + ";--c:" + esc(self.colorOf(x)) + "\">"
                    + "<i class=\"ppt-ti-" + x.type + "\"></i><span class=\"ppt-ti-l\">" + esc(x.label || x.code) + "</span>"
                    + (self.pages > 1 || x.page > self.pages ? "<small>" + esc(m.PAGE) + " " + x.page + "</small>" : "") + "</button>" + (sub ? "<ul>" + sub + "</ul>" : "") + "</li>";
            }
            return (kids[""] || []).map(function (x) { return li(x, 0); }).join("");
        },

        // rows of the region query without a shape: pick one, then draw it
        unplacedHtml: function (fv) {
            var self = this, q = String(fv || "").trim().toLowerCase();
            // rows without a shape, and areas on pages the file does not have
            var list = this.unplaced.filter(function (u) { return !self.byId[u.id]; }).concat(this.lost()).filter(function (u) {
                return !q || ((u.label || "") + " " + u.code).toLowerCase().indexOf(q) >= 0;
            });
            if (!list.length) { return ""; }
            return "<div class=\"ppt-side-h\"><b>" + esc(this.m.UNPLACED) + "</b><span class=\"ppt-side-n\">" + list.length + "</span></div><ul class=\"ppt-tree ppt-unplaced\">"
                + list.map(function (u) {
                    return "<li><button type=\"button\" class=\"ppt-ti" + (self.placing === u.id ? " is-sel" : "") + "\" data-place=\"" + esc(u.id) + "\" aria-pressed=\"" + (self.placing === u.id) + "\">"
                        + "<i class=\"ppt-ti-un\"></i><span class=\"ppt-ti-l\">" + esc(u.label || u.code) + "</span></button></li>";
                }).join("") + "</ul>";
        },

        // the first drawing tool the Shapes attribute allows
        firstTool: function () {
            var r = this.root;
            return ["rect", "ellipse", "polygon", "pin"].filter(function (k) { return r.querySelector(".ppt-tool[data-tool=" + k + "]"); })[0] || "select";
        },

        renderTree: function () {
            var t = this.side && this.side.querySelector(".ppt-tree"), f = this.side && this.side.querySelector(".ppt-tf"), u = this.side && this.side.querySelector(".ppt-un");
            if (t) { t.innerHTML = this.treeHtml(f ? f.value : ""); }
            if (u) { u.innerHTML = this.unplacedHtml(f ? f.value : ""); }
        },

        bindSide: function () {
            var self = this, side = this.side;
            this.sideBound = true;
            side.addEventListener("click", function (e) {
                var t = e.target.closest("button");
                if (!t) { return; }
                var s = self.sel ? self.byId[self.sel] : null;
                if (t.hasAttribute("data-pick")) {
                    var x = self.byId[t.getAttribute("data-pick")];
                    if (x) { self.select(x.id); if (x.page !== self.page) { self.setPage(x.page); } else { self.ensureVisible(x); } }
                } else if (t.hasAttribute("data-place")) {
                    var pid = t.getAttribute("data-place");
                    if (self.placing === pid) { self.setTool("select"); } else { self.select(null); self.setTool(self.firstTool()); self.placing = pid; self.updateHint(); }
                    self.renderTree();
                } else if (t.classList.contains("ppt-f-del")) { self.deleteSelected(); }
                else if (t.classList.contains("ppt-f-sub") && s) {
                    self.subOf = s.id;
                    self.setTool(self.firstTool());
                } else if (t.classList.contains("ppt-f-nocolor") && s) { self.beginChange(); s.color = null; self.endChange(); }
            });
            side.addEventListener("input", function (e) {
                var t = e.target, s = self.sel ? self.byId[self.sel] : null;
                if (t.classList.contains("ppt-tf")) { self.renderTree(); return; }
                if (!s) { return; }
                if (!self.typing || self.typing !== s.id + t.className) { self.beginChange(); self.typing = s.id + t.className; }
                if (t.classList.contains("ppt-f-label")) {
                    s.label = t.value;
                    var pick = self.labels.filter(function (l) { return l.d === t.value; })[0];
                    if (pick && pick.r != null) { s.code = String(pick.r); s.autoCode = false; }
                    else if (s.autoCode) { s.code = self.uniqueCode(t.value || (s.type === "pin" ? "PIN" : "AREA"), s); }
                    var cf = self.side.querySelector(".ppt-f-code");
                    if (cf) { cf.value = s.code; }
                } else if (t.classList.contains("ppt-f-code")) {
                    s.code = t.value.trim();
                    s.autoCode = false;
                    var dup = self.shapes.some(function (x) { return x !== s && x.code === s.code; });
                    t.setCustomValidity(dup ? self.m.DUP_CODE : "");
                    t.title = dup ? self.m.DUP_CODE : "";
                } else if (t.classList.contains("ppt-f-color")) { s.color = t.value; }
                else { return; }
                self.softChange();
            });
            side.addEventListener("change", function (e) {
                var t = e.target, s = self.sel ? self.byId[self.sel] : null;
                if (!s) { return; }
                if (t.classList.contains("ppt-f-parent")) { self.beginChange(); s.parent = t.value || null; self.endChange(); }
                else if (t.classList.contains("ppt-f-icon")) { self.beginChange(); s.icon = t.value || null; self.endChange(); }
                else if (t.classList.contains("ppt-f-label") || t.classList.contains("ppt-f-code") || t.classList.contains("ppt-f-color")) {
                    self.typing = null;
                    if (self.pending) { self.endChange(); }
                }
            });
            side.addEventListener("focusout", function () { self.typing = null; if (self.pending) { self.endChange(); } });
        },

        // a property typed in the panel: redraw the plan and the tree, keep the field
        softChange: function () {
            var keep = this.pending, s = this.sel ? this.byId[this.sel] : null;
            this.render(true);
            if (s && this.side) {
                var row = this.side.querySelector("[data-pick=" + cssStr(s.id) + "]");
                if (row) { row.querySelector(".ppt-ti-l").textContent = s.label || s.code; row.style.setProperty("--c", this.colorOf(s)); }
            }
            this.pending = keep;
            this.updateUndo();
            this.writeItem();
        },

        changes: function () {
            var self = this, ch = [], cur = {};
            this.shapes.forEach(function (s) { cur[s.id] = s; });
            var del = Object.keys(this.orig).filter(function (id) { return !cur[id]; });
            // deletes: children before their parents (from the original tree: deepest first)
            var op = {};
            Object.keys(this.orig).forEach(function (id) { op[id] = JSON.parse(self.orig[id])[2]; });
            function dep(id) { var n = 0, p = op[id]; while (p && op[p] !== undefined && n < 50) { p = op[p]; n++; } return n; }
            del.sort(function (a, b) { return dep(b) - dep(a); });
            var ins = this.shapes.filter(function (s) { return s.isNew; }).sort(function (a, b) { return self.depth(a) - self.depth(b); });
            var upd = this.shapes.filter(function (s) { return !s.isNew && self.orig[s.id] !== self.sig(s); });
            function row(op, s, pa) {
                var c = centroid(s);
                return { op: op, id: s.id, pa: pa !== undefined ? pa : s.parent || null, co: s.code, la: s.label, pg: s.page, sh: shapeJson(s),
                    x: r6(c[0]), y: r6(c[1]), cl: s.color || null, ic: s.icon || null, ck: self.check(s.id) };
            }
            // an area moved out of an area that is deleted leaves it first (a foreign key, or ON DELETE CASCADE, would hit it)
            var gone = {};
            del.forEach(function (id) { gone[id] = true; });
            upd.forEach(function (s) {
                if (gone[op[s.id]]) { ch.push(row("U", s, s.parent && s.parent.charAt(0) !== "~" ? s.parent : null)); }
            });
            del.forEach(function (id) { ch.push({ op: "D", id: id, ck: self.check(id) }); });
            ins.forEach(function (s) { ch.push(row("I", s)); });
            upd.forEach(function (s) { ch.push(row("U", s)); });
            return ch;
        },

        // the saved values of a row as loaded (the mapped columns): the server refuses the change if they changed since
        check: function (id) {
            var ro = this.o.roles, data = this.rowData[id];
            if (!data) { return undefined; }
            return ["code", "label", "parent", "shape", "x", "y", "page", "color", "icon"].filter(function (k) { return ro[k]; })
                .map(function (k) { return data[ro[k]] == null ? null : String(data[ro[k]]); });
        },

        save: function () {
            var self = this;
            if (this.o.saveTo === "ITEM") { this.writeItem(); return Promise.resolve(true); }
            var ch = this.changes();
            if (!ch.length) { return Promise.resolve(true); }
            var dup = {}, bad = false;
            this.shapes.forEach(function (s) { if (dup[s.code]) { bad = true; } dup[s.code] = true; });
            if (bad && this.o.roles.code) { this.error(this.m.DUP_CODE); return Promise.resolve(false); }
            this.saving = true;
            this.updateUndo();
            var st = this.root.querySelector(".ppt-status");
            if (st) { st.textContent = this.m.SAVING; }
            return this.call("SAVE", null, JSON.stringify({ ch: ch })).then(function (r) {
                self.saving = false;
                if (!r || r.ok === false) { throw new Error((r && r.reason) || self.m.SAVE_ERROR); }
                var sel = self.sel && r.ids && r.ids[self.sel] ? r.ids[self.sel] : self.sel;
                // saved: a failed reload afterwards is not a failed save
                return self.loadData(true)["catch"](function () {
                    // keep what was saved as the new saved state, so that a second save does not insert it again
                    var ids = r.ids || {};
                    self.shapes.forEach(function (s) {
                        if (!s.isNew) { return; }
                        var nid = ids[s.id] != null ? String(ids[s.id]) : s.id;
                        self.shapes.forEach(function (x) { if (x.parent === s.id) { x.parent = nid; } });
                        delete self.byId[s.id];
                        s.id = nid; s.isNew = false;
                        self.byId[nid] = s;
                    });
                    self.snapshotOrig();
                    self.base = self.state();
                    self.undoStack = []; self.redoStack = [];
                    self.hideMsg();
                    self.flash(self.m.DATA_ERROR);
                }).then(function () {
                    self.sel = sel && self.byId[sel] ? sel : null;
                    self.render();
                    self.updateUndo();
                    if (st) { st.textContent = self.m.SAVED; }
                    self.trigger("pinpoint_save", { changes: ch.length, ids: r.ids || {} });
                    return true;
                });
            })["catch"](function (e) {
                self.saving = false;
                self.updateUndo();
                self.error(e.message || self.m.SAVE_ERROR);
                return false;
            });
        },

        discard: function (quiet) {
            if (!quiet && !w.confirm(this.m.CONFIRM_DISCARD)) { return; }
            if (this.base) { this.restore(this.base); }
            this.undoStack = []; this.redoStack = [];
            this.sel = null;
            this.changed();
        },

        // Save To = Page Item: the whole list as JSON in the item, saved by the page's own process
        writeItem: function () {
            if (this.o.saveTo !== "ITEM" || !this.o.saveItem || !(w.apex && apex.item)) { return; }
            var self = this, list = this.shapes.map(function (s) {
                var c = centroid(s);
                return { id: s.isNew ? null : s.id, ref: s.id, parent: s.parent, code: s.code, label: s.label, page: s.page,
                    shape: JSON.parse(shapeJson(s)), x: r6(c[0]), y: r6(c[1]), color: s.color || null, icon: s.icon || null };
            });
            var v = JSON.stringify(list);
            if (apex.item(this.o.saveItem).getValue() !== v) { apex.item(this.o.saveItem).setValue(v); }
            void self;
        },

        // -------------------------------------------------------------------------------- export
        exportPng: function () {
            var self = this;
            if (!this.W) { return Promise.resolve(null); }
            var k = Math.min(1, 4000 / Math.max(this.W, this.H)) * (this.pdf ? Math.max(1, Math.min(2, this.res || 1)) : 1);
            if (this.img) { k = Math.min(4000 / Math.max(this.W, this.H), Math.max(1, this.img.naturalWidth / this.W)); }
            var c = d.createElement("canvas"), W = Math.round(this.W * k), H = Math.round(this.H * k);
            c.width = W; c.height = H;
            var g = c.getContext("2d"), cs = getComputedStyle(this.root);
            function col(v) {
                if (!/var\(/.test(v)) { return v; }
                var t = d.createElement("i");
                t.style.color = v;
                self.root.appendChild(t);
                var r = getComputedStyle(t).color;
                t.remove();
                return r;
            }
            g.fillStyle = "#fff";
            g.fillRect(0, 0, W, H);
            try {
                if (this.img) { g.drawImage(this.img, 0, 0, W, H); } else if (this.canvas) { g.drawImage(this.canvas, 0, 0, W, H); }
            } catch (e) { /* drawn below */ }
            var fs = this.o.statusStyle;
            this.shapes.filter(function (s) { return self.visible(s) && (self.o.showAreas !== "STATUS" || s.top); }).sort(function (a, b) { return areaOf(b) - areaOf(a); }).forEach(function (s) {
                var cc = col(self.colorOf(s)), bgc = self.bgOf(s) ? col(self.bgOf(s)) : null, b = bbox(s);
                g.save();
                g.strokeStyle = cc; g.fillStyle = cc; g.lineWidth = Math.max(2, W / 600);
                if (s.type === "pin") {
                    var p = s.pts[0], r = Math.max(6, W / 160);
                    g.beginPath(); g.arc(p[0] / 100 * W, p[1] / 100 * H - r, r, 0, Math.PI * 2); g.fill();
                    g.beginPath(); g.moveTo(p[0] / 100 * W - r * 0.6, p[1] / 100 * H - r * 0.5); g.lineTo(p[0] / 100 * W, p[1] / 100 * H); g.lineTo(p[0] / 100 * W + r * 0.6, p[1] / 100 * H - r * 0.5); g.fill();
                } else {
                    g.beginPath();
                    if (s.type === "ellipse") { g.ellipse((b.x1 + b.x2) / 200 * W, (b.y1 + b.y2) / 200 * H, b.w / 200 * W, b.h / 200 * H, 0, 0, Math.PI * 2); }
                    else if (s.type === "rect") { g.rect(b.x1 / 100 * W, b.y1 / 100 * H, b.w / 100 * W, b.h / 100 * H); }
                    else { s.pts.forEach(function (p, i) { var x = p[0] / 100 * W, y = p[1] / 100 * H; if (i) { g.lineTo(x, y); } else { g.moveTo(x, y); } }); g.closePath(); }
                    if (bgc && opt(fs, "FILL")) { g.fillStyle = bgc; g.globalAlpha = 0.75; } else { g.globalAlpha = s.top && opt(fs, "FILL") ? 0.38 : 0.12; }
                    g.fill();
                    g.globalAlpha = 1; g.stroke();
                }
                if (s.label && self.o.showLabels !== "NONE") {
                    var c2 = centroid(s), fz = Math.max(11, W / 110);
                    g.font = "600 " + fz + "px " + (cs.fontFamily || "sans-serif");
                    g.textAlign = "center"; g.textBaseline = "middle";
                    var ty = c2[1] / 100 * H - (s.type === "pin" ? fz * 2.4 : 0), tw = g.measureText(s.label).width;
                    g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(c2[0] / 100 * W - tw / 2 - 4, ty - fz * 0.7, tw + 8, fz * 1.4);
                    g.fillStyle = "#111"; g.fillText(s.label, c2[0] / 100 * W, ty);
                }
                if (opt(fs, "BADGE") && s.badge != null && s.badge !== "") {
                    var bp = s.type === "pin" ? s.pts[0] : [b.x2, b.y1], bf = Math.max(10, W / 130), bt = String(s.badge);
                    g.font = "700 " + bf + "px " + (cs.fontFamily || "sans-serif");
                    var bw = Math.max(bf * 1.8, g.measureText(bt).width + bf), bx = bp[0] / 100 * W, by = bp[1] / 100 * H - (s.type === "pin" ? bf * 2.6 : 0);
                    g.globalAlpha = 1; g.fillStyle = cc;
                    g.beginPath();
                    if (g.roundRect) { g.roundRect(bx - bw / 2, by - bf * 0.9, bw, bf * 1.8, bf * 0.9); } else { g.rect(bx - bw / 2, by - bf * 0.9, bw, bf * 1.8); }
                    g.fill();
                    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(bt, bx, by + 0.5);
                }
                g.restore();
            });
            return new Promise(function (resolve) {
                try {
                    c.toBlob(function (blob) {
                        if (!blob) { self.error(self.m.EXPORT_ERROR); resolve(null); return; }
                        var a = d.createElement("a");
                        a.href = URL.createObjectURL(blob);
                        a.download = String(self.fileName || self.o.name || "plan").replace(/\.[a-z0-9]+$/i, "") + (self.pages > 1 ? "-p" + self.page : "") + ".png";
                        d.body.appendChild(a); a.click(); a.remove();
                        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
                        resolve(blob);
                    }, "image/png");
                } catch (e) { self.error(self.m.EXPORT_ERROR); resolve(null); }
            });
        }
    };

    w.pinPoint = {
        version: VERSION,
        init: function (id, cfg, initFn) {
            if (instances[id] && instances[id].resizeObs) { instances[id].resizeObs.disconnect(); }
            return new PinPoint(id, cfg, initFn);
        },
        get: function (id) { return instances[id] || null; },
        // geometry helpers (also used by the tests)
        _geo: { bbox: bbox, centroid: centroid, inside: inside, parseShape: parseShape, shapeJson: shapeJson }
    };
})(window, document);
