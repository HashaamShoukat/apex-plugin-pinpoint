# PinPoint for Oracle APEX

A region plug-in that puts **pins and drawn areas on any picture or PDF**, such as a site plan, a floor plan, a vehicle diagram or a machine, and colours them by a **status from your own data**: sold units, damaged panels, booked rooms.

![Site plan: every villa is a pin coloured by its sales status, with a tooltip and a legend that counts and filters](docs/images/site-plan.png)

**[Live demo](https://oracleapex.com/ords/r/hashaam-admin/apex-plugins-by-hbs/pinpoint)** (demo / Demo@2026) · [Install](#install) · [Quick start](#quick-start) · [Changelog](CHANGELOG.md) · [Issues](https://github.com/HashaamShoukat/apex-plugin-pinpoint/issues)

- **Plans:** PNG, JPEG, GIF, WebP, SVG and PDF, with every PDF page. The plan comes from a BLOB query or a URL, or you can use a blank board.
- **Areas:** pins, rectangles, ellipses and polygons. Areas can contain **sub-areas** (a door handle inside a door). A click hits the smallest area under the pointer.
- **Status:** the status, its colour, a background (fill) and a badge are columns of the region query. A legend counts the values and filters by them, and a parent area is marked when one of its sub-areas has a status.
- **Actions:** click, double-click and empty-spot click can set page items or open a **Link Builder** link. A modal page opens as a dialog, and the region refreshes when it closes.
- **Editing in the browser:** draw, move, resize, nest, label, undo and redo. Changes save to a table, to your PL/SQL code or to a page item as JSON. Editing can be off, on, or allowed only when a server-side condition is true.
- **Navigation:** zoom with the wheel, pinch, buttons or keyboard. On a phone, one finger scrolls the page while the whole plan is in view; two fingers zoom and move the plan. The areas are one Tab stop, and the arrow keys go from area to area. Search has a match count, previous/next buttons and a clear button (Enter and Shift+Enter work too). There is also full screen (on iPhone the region fills the window) and a PNG download. A region narrower than 640 px gets the phone layout, also on a desktop.
- **No tables of its own:** one package in `db/` (or the APEXlang version with the PL/SQL embedded), then import the plug-in.

Requires APEX 26.1 or later. The texts are English and can be changed with the Initialization JavaScript Function.

## Screenshots

**Desk and room booking:** a furnished office plan (SVG). Desks are pins, rooms are drawn areas, and both are coloured by today's bookings.

![Office floor plan: desks as pins and rooms as areas, coloured by booked, free and cleaning, with a tooltip on the conference room](docs/images/office-plan.png)

| Vehicle damage: drawn panels with sub-areas (handles, mirrors), coloured by the worst damage of a claim | A two-page PDF floor plan, coloured by today's room bookings |
|---|---|
| ![Vehicle damage](docs/images/vehicle-damage.png) | ![PDF floor plan](docs/images/floor-plan-pdf.png) |
| **Edit mode:** draw pins, rectangles, ellipses and polygons, then move, resize, nest and label them | **Phone:** the toolbar wraps, one finger scrolls the page and two fingers zoom |
| ![Edit mode](docs/images/edit-mode.png) | ![Phone layout](docs/images/phone.png) |

All plans and data in the pictures are invented demo material from `demo/`.

## Install

1. **Package.** As the application's parsing schema run `@db/pinpoint_pkg.sql`. It creates `PINPOINT_PKG`, the plug-in's render and Ajax callbacks, compiled once instead of on every request. Safe to run again.
2. **Plug-in.** Import `plugin/region_type_plugin_com_hashaam_pinpoint.sql` under Shared Components › Plug-ins (also attached to the [release](https://github.com/HashaamShoukat/apex-plugin-pinpoint/releases)).

Then add a region of type **PinPoint**.

**APEXlang applications:** `dist/plugin.apx` (PL/SQL embedded, no package needed) or `dist/plugin-pkg.apx` (calls `PINPOINT_PKG`), with `dist/custom-attributes.apx`, `dist/attribute-groups.apx`, `dist/events.apx`, `dist/static-files.apx` and the files under `dist/css`, `dist/js` and `dist/pdfjs`, go into the application's `shared-components/plugins/region/pinPoint/` folder. `APEX_APP_DIR=<app folder> node build.mjs` writes all of it there (add `APEX_APP_PKG=1` for the package version).

## Quick start

Create a region of type **PinPoint**. Its source is a SQL query with one row per pin or area:

```sql
select a.area_id, a.parent_id, a.code, a.label, a.shape,
       u.status,
       case u.status when 'SOLD' then '#d93025' when 'RESERVED' then '#e37400' else '#188038' end as status_color,
       case u.status when 'SOLD' then '#fad2cf' when 'RESERVED' then '#feefc3' else '#ceead6' end as status_bg
  from plan_areas a
  left join units u on u.unit_code = a.code
 where a.plan_id = :P10_PLAN_ID
 order by case u.status when 'AVAILABLE' then 1 when 'RESERVED' then 2 else 3 end   -- legend order
```

Under **Plan**, set File Source = File Query:
`select plan_file, mime_type, file_name from plans where plan_id = :P10_PLAN_ID`.
Under **Columns** and **Status**, map the columns. Everything else has defaults.

## Attributes

| Group | Attribute | Notes |
|---|---|---|
| Plan | File Source, File Query, File URL, Upload Preview Item | BLOB query (BLOB, MIME type, file name), URL (`#APP_FILES#plan.pdf`, `&P1_URL.`) or no file. The upload item shows a newly picked file at once. |
| Columns | ID, Code, Label, Parent ID, Shape, X, Y, PDF Page, Color, Icon, Tooltip | Shape is JSON in percent of the page: `{"type":"rect","points":[[x1,y1],[x2,y2]]}`; also `ellipse` (its box), `polygon` and `pin`. Pins can use X and Y alone. PDF Page is only needed for PDFs with several pages. |
| Status | Status, Status Color, Status Background, Badge, Status Style | See below. |
| Behavior | Click, Double Click, Empty Spot Click, Items to Set, Link, Empty Spot Link | Event only, Set Page Items or Open Link. Links are built with the Link Builder: `#COLUMN#` of the region query, plus `#X#`, `#Y#` and `#PAGE#`. |
| Editing | Editing, Condition Type and its value, Save To, Table, Key Columns, Save Code, Save Item, Shapes, Label List Query, Start In | See below. |
| Appearance | Height, Show Areas, Show Labels, Pin Style, Pin Size, Color, Toolbar, Tooltip, Mouse Wheel | The tooltip is an HTML template with `#LABEL#`, `#PATH#` and `#COLUMN#`. |

### Status

All status settings are columns of the region query, so any table can feed them through a join:

- **Status:** the value, for example AVAILABLE, SOLD, or the worst damage of a car part. Empty means the area has no status.
- **Status Color:** the outline, pin, legend and badge colour (any CSS colour). Empty means each value gets an automatic colour.
- **Status Background:** the area's fill, for example a light shade such as `#fad2cf`, drawn fairly solid. Empty means a light fill in the Status Color.
- **Badge:** a short text or number at the area's corner, for example a count.
- **Status Style:** Fill, Thick Outline, Pulse, Badge, Mark Parent Areas, and Dim Areas Without Status.

The legend lists the values in the order they first appear in the query, so `order by` your severity. If an area has many records, aggregate them in the query. The demo's vehicle page shows the worst damage of a claim, uses the count as the badge and lists every damage in the tooltip.

### Editing

**Editing** can be Off, Always, or **When Condition Is True**. The condition works like a server-side condition:

- Authorization Scheme (by name)
- PL/SQL Function Body
- Rows Returned (SQL query)
- Item = Value
- Item Is In List
- Item Is Not Null

The condition is checked when the page loads and again on the server for every save.

**Save To** can be one of three targets:

| Save To | What happens |
|---|---|
| Table | PinPoint inserts, updates and deletes rows, using the mapped column names. The table fills the ID column of a new row (identity column or trigger). Key Columns such as `PLAN_ID:P10_PLAN_ID` scope the rows and fill new ones. Only rows of the region query can be changed. |
| PL/SQL Code | Your code runs once per change, with the binds `:PPT_ACTION`, `:PPT_ID`, `:PPT_PARENT_ID`, `:PPT_CODE`, `:PPT_LABEL`, `:PPT_SHAPE`, `:PPT_X`, `:PPT_Y`, `:PPT_PAGE`, `:PPT_COLOR` and `:PPT_ICON`. |
| Page Item | The whole list is written into an item as JSON, and your own page process saves it. |

All changes of one save run in one transaction. A save is refused when someone else changed one of the same areas after the region was loaded ("Someone else changed area ... Refresh and try again."), so nobody overwrites another person's change without seeing it.

**Rows not on the plan yet:** a row of the region query without a shape (and without X and Y) is listed under **Not on the plan** in the edit panel. Pick it and draw it: it keeps its ID, code, label and status, and is saved as an update of that row. This places existing records (units, rooms, assets) on a new plan without typing their codes.

### PDF files with several pages

PinPoint shows one page at a time. **PDF Page Column** tells it which page each row belongs to:

```sql
select area_id, parent_id, code, label, shape, page_no   -- 1 = first page of the PDF
  from plan_areas
 where plan_id = :P10_PLAN_ID
```

- Map `PAGE_NO` as PDF Page Column. The toolbar shows "Page 1 / 3" with previous/next buttons (Toolbar: PDF Pages), and Page Up/Page Down turn the page. Only the current page's areas are drawn, and the legend counts the current page.
- Coordinates are percent of **that page**, so pages of different sizes work.
- An area drawn on page 2 gets page 2: Save To = Table writes it to the mapped column, PL/SQL Code gets it as `:PPT_PAGE`, Page Item JSON has `"page": 2`.
- Search, `zoomTo()` and the edit panel's area list go to the page of the area they find. Links and Items to Set can use `#PAGE#` / `PAGE`.
- Without a PDF Page Column, every area is on page 1, and drawing on other pages is refused (it would be saved without its page).
- Areas whose page number is higher than the file's page count (for example after the PDF was replaced by a shorter one) are reported once and listed under **Not on the plan** in Edit mode, where they can be drawn again on the current page.
- Sub-areas belong on the same page as their area: "Inside of" lists the areas of the same page.

## Security notes

- **Every column of the region query is sent to the browser** (for tooltips, `#COLUMN#` tokens and `this.data.row`). Do not select columns that users must not see.
- Changes are checked on the server: the editing condition, and that every changed ID is a row of the region query (Key Columns scope the rows further). With **Save To = Page Item** your own page process saves the JSON, so it must make the same checks: that the user may edit, and that every `id` and `parent` belongs to the plan.
- `#COLUMN#` values in a `javascript:` link are escaped for JavaScript on the server. Page item substitutions (`&P1_ITEM.`) in a link are not: use `#COLUMN#` tokens or read the item with `apex.item()` in the code instead.
- A plan file from the File Query is sent with a sandboxing Content-Security-Policy and `nosniff`, so an uploaded SVG or HTML file cannot run scripts in the application.

## Events and JavaScript

**Dynamic action events:** Loaded, Area Click, Area Double Click, Empty Spot Click, Area Selected, Areas Changed, Areas Saved, Mode Changed, Page Changed and Filter Changed.

`this.data` holds:

- `id`, `code`, `label`, `path`, `parentId`, `page`, `type`, `x`, `y`, `shape`
- `status`, `statusColor`, `badge`
- `row`: all columns
- `clickX` / `clickY`

```js
var pp = apex.region("floor");
pp.zoomTo("G-SRV");                  // by ID or code, also on another PDF page
pp.zoomTo(["BLOCK_A", "BLOCK_B"]);   // several areas together
pp.highlight(["F-BRD", "F-TRN"]);
pp.search("meeting");
pp.filterStatus(["OCCUPIED"]);  pp.showStatusOnly(true);  pp.getStatusCounts();
pp.setPage(2);  pp.getShapes();  pp.getShape("G-MR1");
pp.setMode("edit");  pp.save();  pp.undo();  pp.isChanged();
pp.exportImage();  pp.refresh();
```

`refresh()` also reloads the plan when the File Query now returns another file (e.g. a floor chosen in a page item). In edit mode with unsaved changes it asks first and keeps them if the user says no.

In a `javascript:` link target, the `#COLUMN#` values are escaped for a JavaScript string, so a quote in a label cannot end the string. In other links they are URL-encoded.

## Demo and tests

- `demo/`: the demo plans, the seed data and `pinpoint-demo.sql`. The SQL creates three small demo tables and `ppt_demo_pkg`; the plug-in itself needs none of them.
- `node qa/unit.mjs`: geometry unit tests.
- `node qa/harness.mjs`: browser tests against a mock APEX, at four widths, with Universal Theme's `.fa { position: relative }` rule in place. Pass `shots` to save screenshots.

## License

MIT. PDF.js is under Apache 2.0; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
