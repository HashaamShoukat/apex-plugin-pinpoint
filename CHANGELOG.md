# Changelog

## Unreleased

- Demo: a fourth plan, `demo/files/office-plan.svg` (file id `OFFICE`): a furnished office floor for desk and room booking, with 16 desks as pins and 7 rooms as areas. `ppt_demo_pkg.reset` loads it from the static file `pinpoint/office-plan.svg`.

## 1.0.0 (2026-12-13)

- First version: a region plug-in with pins and drawn areas on images and PDFs (PDF.js 6.4.299, loaded on demand).
- Areas can contain sub-areas. Areas can be edited in the browser and saved to a table, to your PL/SQL code or to a page item.
- Click, double-click and empty-spot actions set page items or open Link Builder links.
- `plugin/region_type_plugin_com_hashaam_pinpoint.sql`: the plug-in as an APEX export for Shared Components › Plug-ins (needs `db/pinpoint_pkg.sql`).
- Status, Status Color, Status Background and Badge are columns of the region query. There is a legend with filters, and parent areas are marked.
- Editing can be off, always on, or allowed only when a condition is true: an authorization scheme, a PL/SQL function body, a query that returns rows, Item = Value, Item Is In List, or Item Is Not Null.
- The JavaScript API includes `zoomTo` for one area or a list of areas, `filterStatus`, `showStatusOnly` and `getStatusCounts`.

### Fixes from the review of 2026-12-12 (before release)

- The search icon sat outside the search field, and Font APEX icons drawn in pins sat below the pin. The cause was Universal Theme's `.fa { position: relative }` rule. The search box is now one field with the icon, the count and previous/next/clear buttons inside it.
- Turning PDF pages or zooming at the same moment could leave the page change waiting forever. The plan's areas were then not drawn. Quick page changes now show the last page asked for.
- Mouse wheel zoom in Firefox (wheel in lines) was almost nothing. It now zooms as much as in other browsers.
- A region refresh during editing dropped unsaved changes without asking. It now asks first.
- A region refresh reloads the plan file when the File Query returns another file.
- In `javascript:` links, column values are escaped for JavaScript. Before, a quote in a label broke the link or could run code.
- Saving an update that matches no row (e.g. a key column changed) is now an error instead of "Saved". Database errors show their details only in debug mode.
- Narrow regions get the phone layout (container query). Height 0 follows the window height. There is full screen on iPhone. A failed load has a Try again button. The PNG export leaves out areas hidden by Show Areas = With Status and draws the badges.
- Dragging an area no longer redraws the area panel on every mouse move. The old PDF document and uploaded-file URLs are released when another file is shown.

### Fixes from the third review (2026-12-13, before release)

- PDF pages: without a PDF Page Column, an area drawn on page 2 or later was saved without its page and showed up on page 1 after the reload. Drawing is now refused on those pages, with a message.
- Areas with a page number above the file's page count were invisible and could not be reached. They are now reported once and listed under "Not on the plan" in Edit mode, where they can be drawn again.
- A selected area stayed selected after turning the page, so the arrow keys and Delete changed an area that was not shown. Turning the page now clears a selection from another page.
- "Inside of" listed areas of every PDF page. It now lists the areas of the same page, and moving an area no longer moves sub-areas on other pages. A pasted area (Ctrl+V) on another page is no longer inside the copied area's parent.
- A parent loop in the data (A inside B, B inside A) hung the page when such an area was selected in Edit mode.
- `select()` in the JavaScript API goes to the area's page.
- Links: `#X#`, `#Y#` and `#PAGE#` are now replaced before the region's columns, as in Items to Set, so a column named X no longer takes the place of the clicked spot.
- The plan file's MIME type from the File Query is checked before it goes into the response header (only `type/subtype`).
- A save with more than 5000 changes is refused.

### Fixes and additions from the second review (2026-12-12, before release)

- Saving could fail when an area was moved out of an area that was then deleted. A foreign key on the parent column refused the delete, and ON DELETE CASCADE also deleted the moved area. The moved area is now saved first.
- A save is refused when someone else changed one of the same areas after the region was loaded. Before, the last save overwrote the other change without a word.
- Rows of the region query without a shape are listed under "Not on the plan" in the edit panel and can be drawn on the plan (saved as an update).
- An SVG plan from a File Query or a picked file was not sized as an SVG, because only the URL was checked. An SVG with only a viewBox could get the wrong shape, so the areas were out of place.
- After a picked file or `setFile`, a region refresh no longer reloaded the plan, even when the File Query returned another file. It now does.
- A File URL without a file type, such as a download link, can be a PDF.
- When the editing condition is no longer true, the Edit button goes away. Before, it stayed, and every save was refused.
- "Add a sub-area" used the rectangle tool even when Shapes did not allow rectangles.
- A status filter whose value is not on the current PDF page hid every area with no way back. The legend now has an "All" chip while a filter is on. `filterStatus()` fires Filter Changed.
- Status colours from the data are used only when they are one valid CSS colour (no style injection).
- The plan file is sent with a sandbox Content-Security-Policy, so an uploaded SVG or HTML file opened at its URL cannot run scripts.
- A CLOB shape is read up to 32767 characters (8000 before), so large polygons are no longer cut.
- A changed plan file of the same size is now noticed: the file key also covers the end of the file.
- If the Save Code commits, the error handler no longer fails a second time. If the reload after a good save fails, the save no longer shows as failed and is not sent again.
- The areas are one Tab stop (5000 areas were 5000 Tab stops), and the arrow keys go from area to area. Keyboard focus stays on its area across redraws.
- On phones, one finger scrolls the page while the whole plan is in view. Two fingers zoom and now also move the plan. A polygon being drawn has Finish and Cancel buttons.
- After `zoomTo` or keyboard panning, a resize no longer jumps back to the whole plan. While an area is dragged, the plan is redrawn at most once per frame.

### Zoom and click testing (2026-12-12, before release)

- On a phone, a one-finger page scroll over the whole plan also moved the plan a little. The plan then counted as zoomed, so the next swipe moved the plan and the page could no longer be scrolled. The plan now stays put while the page scrolls.
- While zoomed in, a narrower or wider region (window, Edit side panel, full screen) keeps the same spot in the middle. Before, the view shifted sideways. Full screen also keeps the zoom; only a plan showing all of itself is fitted again.
- The zoom-in and zoom-out buttons are greyed out at their limits.
- After a click or tap on a pin, the page theme no longer draws a square focus ring around it. Keyboard focus keeps its own look.
- `APEX_APP_PKG=1` with `APEX_APP_DIR` writes the package version of the plug-in (callbacks `PINPOINT_PKG.RENDER` / `.AJAX`) into an application folder.

