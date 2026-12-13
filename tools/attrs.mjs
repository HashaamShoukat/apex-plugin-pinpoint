// Writes plugin/custom-attributes.apx from the list below (one place for numbers, groups, defaults and help).
//   node tools/attrs.mjs
import { writeFileSync } from "node:fs";

const ED = { attr: 27, list: ["ALLOWED", "CONDITION"] };
const EC = v => ({ attr: 28, eq: v });
const A = [
    // ---------------------------------------------------------------- Plan
    { n: 1, id: "fileSource", name: "File Source", type: "selectList", g: "pptFile", req: true, def: "SQL",
      entries: [["SQL", "File Query (BLOB)"], ["URL", "URL"], ["NONE", "No File (blank board)"]],
      help: "Where the plan comes from: a File Query that returns the file from a table, a URL (also #APP_FILES#plan.pdf or &P1_URL.), or no file at all - a blank board for layouts drawn with areas only. Images (PNG, JPEG, SVG, WebP, GIF) and PDF files (every page) are shown." },
    { n: 2, id: "fileQuery", name: "File Query", type: "sqlQuery", g: "pptFile", req: true, dep: { attr: 1, eq: "SQL" },
      help: "Returns one row: the file (BLOB), its MIME type and its file name, in that order. Bind page items as usual and list them in Page Items to Submit, e.g.\n\nselect plan_file, mime_type, file_name\n  from my_plans\n where plan_id = :P10_PLAN_ID\n\nThe file is sent to the browser by the plug-in (cached per file); no row shows the No Data Found message." },
    { n: 3, id: "fileUrl", name: "File URL", type: "text", g: "pptFile", req: true, dep: { attr: 1, eq: "URL" },
      help: "The plan's address, e.g. #APP_FILES#site-plan.svg, #WORKSPACE_FILES#floor-1.pdf or &P10_PLAN_URL. (substituted when the region loads and refreshes). A URL on another site is fine to view, but Download as PNG needs the site to allow it (CORS)." },
    { n: 4, id: "uploadItem", name: "Upload Preview Item", type: "pageItem", g: "pptFile",
      help: "Optional File Upload item on the same page. When a user picks a file there, PinPoint shows it at once, before the page is saved - so areas can be drawn on a new plan right away." },
    // ---------------------------------------------------------------- Columns
    { n: 5, id: "idColumn", name: "ID Column", type: "regionSqlQueryColumn", g: "pptColumns", req: true,
      help: "The column that identifies a pin or area (usually the primary key). Save To = Table uses it as the key (an identity column or a column with a default, for new rows)." },
    { n: 6, id: "codeColumn", name: "Code Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "A stable code such as DOOR_FL or UNIT_A101, found by search, the JavaScript API (select, highlight) and the Label List. Empty = the ID is the code." },
    { n: 7, id: "labelColumn", name: "Label Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "The name shown on the plan, in the tooltip and in search, e.g. Front-left door." },
    { n: 8, id: "parentColumn", name: "Parent ID Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "The ID of the area this one lies in - a sub-area such as the door handle inside the door. Sub-areas are shown as a path (Door > Handle), move with their parent, and their status also marks the parent (Status Style Mark Parent Areas)." },
    { n: 9, id: "shapeColumn", name: "Shape Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "The pin or area as JSON, in percent of the page (0 to 100):\n{\"type\":\"rect\",\"points\":[[x1,y1],[x2,y2]]}\n{\"type\":\"ellipse\",\"points\":[[x1,y1],[x2,y2]]} (its box)\n{\"type\":\"polygon\",\"points\":[[x,y],[x,y],[x,y],...]}\n{\"type\":\"pin\",\"points\":[[x,y]]}\nNeeded for areas; without it only pins (X and Y Columns) are shown and drawn." },
    { n: 10, id: "xColumn", name: "X Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "Pins without a Shape: the horizontal position in percent of the page width (0 = left, 100 = right). When saving, every pin and area writes its centre here." },
    { n: 11, id: "yColumn", name: "Y Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "Pins without a Shape: the vertical position in percent of the page height (0 = top, 100 = bottom)." },
    { n: 12, id: "pageColumn", name: "PDF Page Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "For PDF files with more than one page: a number column with the page the pin or area is on (1 = first page). Only the current page's areas are shown; new areas get the page they are drawn on, and Save To = Table writes it to this column. Empty = everything is on page 1, and areas can only be drawn on page 1. Areas with a page number the file does not have are listed under \"Not on the plan\" in Edit mode. (Links are set under Behavior.)" },
    { n: 13, id: "colorColumn", name: "Color Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "The area's own colour (hex, rgb(), a CSS colour name or var(--x)), chosen when drawing. The Status Color wins over it." },
    { n: 14, id: "iconColumn", name: "Icon Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "A pin's look: PIN, DOT, SQUARE, DIAMOND, STAR or FLAG, or a Font APEX icon such as fa-car (drawn inside a pin). Empty = Pin Style." },
    { n: 15, id: "tooltipColumn", name: "Tooltip Column", type: "regionSqlQueryColumn", g: "pptColumns",
      help: "Extra text for the tooltip, e.g. a unit's size and price. The tooltip shows the label path, this text and the status (or the Tooltip template under Appearance)." },
    // ---------------------------------------------------------------- Status
    { n: 16, id: "statusColumn", name: "Status Column", type: "regionSqlQueryColumn", g: "pptStatus",
      help: "The area's status, e.g. SOLD / RESERVED / AVAILABLE for a unit, or the worst damage of a car part (join or select it in the region query). Areas with a status stand out (Status Style), are counted in the legend and can be filtered. Empty = no status." },
    { n: 17, id: "statusColorColumn", name: "Status Color Column", type: "regionSqlQueryColumn", g: "pptStatus",
      help: "The status colour: outline, pin, legend and badge (hex, rgb(), a CSS colour name or var(--x)), e.g.\ncase status when 'SOLD' then '#d93025' when 'RESERVED' then '#f29900' else '#188038' end as status_color\nEmpty = a colour of its own per status value." },
    { n: 18, id: "statusBgColumn", name: "Status Background Column", type: "regionSqlQueryColumn", g: "pptStatus",
      help: "The fill of an area with a status, e.g. a light shade such as #fce8e6 (drawn quite solid) or rgba(217,48,37,.35). Empty = the Status Color, lightly." },
    { n: 19, id: "badgeColumn", name: "Badge Column", type: "regionSqlQueryColumn", g: "pptStatus",
      help: "A short text or number shown in a badge at the area's corner, e.g. the number of damages of a car part or a unit's number of bedrooms. Shown when Status Style includes Badge." },
    { n: 20, id: "statusStyle", name: "Status Style", type: "checkboxes", g: "pptStatus", def: "FILL:BADGE:PARENT",
      entries: [["FILL", "Fill"], ["OUTLINE", "Thick Outline"], ["PULSE", "Pulse"], ["BADGE", "Badge"], ["PARENT", "Mark Parent Areas"], ["DIM", "Dim Areas Without Status"]],
      help: "How an area with a status stands out. Mark Parent Areas draws a dashed outline on the areas around a sub-area with a status, so a damaged door handle also shows on the door when zoomed out. The legend lists the values in the order they first appear in the region query (order by your own severity)." },
    // ---------------------------------------------------------------- Behavior
    { n: 21, id: "clickAction", name: "Click", type: "selectList", g: "pptBehavior", req: true, def: "NONE",
      entries: [["NONE", "Event Only"], ["ITEMS", "Set Page Items"], ["LINK", "Open Link"]],
      help: "What a click (tap) on a pin or area does. The Area Click event always fires, for dynamic actions (this.data has id, code, label, path, x, y, page, status and row)." },
    { n: 22, id: "dblClickAction", name: "Double Click", type: "selectList", g: "pptBehavior", req: true, def: "NONE",
      entries: [["NONE", "Event Only"], ["ITEMS", "Set Page Items"], ["LINK", "Open Link"]],
      help: "What a double click (double tap) does; the Area Double Click event always fires. With a double click action, a single click waits a quarter of a second to tell them apart." },
    { n: 23, id: "spotAction", name: "Empty Spot Click", type: "selectList", g: "pptBehavior", req: true, def: "NONE",
      entries: [["NONE", "Event Only"], ["ITEMS", "Set Page Items"], ["LINK", "Open Link"]],
      help: "A click on the plan outside the pins and areas, e.g. to open a form for a new pin at that spot: Empty Spot Link with P20_X = #X#, P20_Y = #Y#, P20_PAGE = #PAGE#." },
    { n: 24, id: "itemsToSet", name: "Items to Set", type: "text", g: "pptBehavior",
      help: "For Set Page Items: item:value pairs separated by commas, e.g. P10_AREA_ID:ID, P10_LABEL:LABEL, P10_STATUS:STATUS. Values: any column of the region query, or ID, CODE, LABEL, PATH, PARENT_ID, PARENT_LABEL, PAGE, X, Y (where clicked) and SHAPE. An empty spot sets X, Y and PAGE." },
    { n: 25, id: "link", name: "Link", type: "linkToTargetPageUrl", g: "pptBehavior",
      help: "Where a pin or area goes for Open Link - built with the Link Builder, like a report column link: #COLUMN_NAME# of the region query (also its status, e.g. #RESULT_ID# to open an existing record), #X#, #Y# and #PAGE#. Values are taken on the server and checksums added; a modal page opens as a dialog, and when it closes the region refreshes." },
    { n: 26, id: "spotLink", name: "Empty Spot Link", type: "linkToTargetPageUrl", g: "pptBehavior",
      help: "For an Empty Spot Click: #X#, #Y# (percent, six decimals) and #PAGE# of the spot." },
    // ---------------------------------------------------------------- Editing
    { n: 27, id: "editing", name: "Editing", type: "selectList", g: "pptEditing", req: true, def: "NONE",
      entries: [["NONE", "Off (view only)"], ["ALLOWED", "Always"], ["CONDITION", "When Condition Is True"]],
      help: "Lets users draw and change pins and areas (an Edit button in the toolbar). When Condition Is True works like a server-side condition: checked when the page loads and again on the server for every save." },
    { n: 28, id: "editCondition", name: "Condition Type", type: "selectList", g: "pptEditing", req: true, def: "AUTH", dep: { attr: 27, eq: "CONDITION" },
      entries: [["AUTH", "Authorization Scheme"], ["FUNC", "PL/SQL Function Body"], ["EXISTS", "Rows Returned"], ["EQUALS", "Item = Value"], ["INLIST", "Item Is In List"], ["NOTNULL", "Item Is Not Null"]],
      help: "Who may edit. Authorization Scheme: the name of one of the application's schemes. PL/SQL Function Body: returns true or false. Rows Returned: a query that returns a row. Item = Value, Item Is In List (values separated by commas) and Item Is Not Null: a page or application item's value in session state." },
    { n: 29, id: "editAuth", name: "Authorization Scheme", type: "text", g: "pptEditing", req: true, dep: EC("AUTH"),
      help: "The name of an authorization scheme of the application, e.g. ADMINISTRATORS or Can Edit Plans." },
    { n: 30, id: "editFunc", name: "PL/SQL Function Body", type: "plsqlFunctionBodyReturningBoolean", g: "pptEditing", req: true, dep: EC("FUNC"),
      help: "Returns true for the users who may edit, e.g.\nreturn :APP_USER = :P10_OWNER or apex_acl.has_user_role(p_role_static_id => 'EDITOR');" },
    { n: 31, id: "editExists", name: "SQL Query", type: "sqlQuery", g: "pptEditing", req: true, dep: EC("EXISTS"),
      help: "Editing is allowed when this query returns a row, e.g.\nselect 1 from plan_editors where plan_id = :P10_PLAN_ID and user_name = :APP_USER" },
    { n: 32, id: "editItem", name: "Item", type: "pageItem", g: "pptEditing", req: true, dep: { attr: 28, list: ["EQUALS", "INLIST", "NOTNULL"] },
      help: "The page or application item whose session state value is checked (for a page item set on the page, list it in Page Items to Submit, or set it before the region renders)." },
    { n: 33, id: "editValue", name: "Value", type: "text", g: "pptEditing", req: true, dep: { attr: 28, list: ["EQUALS", "INLIST"] },
      help: "Item = Value: the value. Item Is In List: values separated by commas, e.g. DRAFT,OPEN." },
    { n: 34, id: "saveTo", name: "Save To", type: "selectList", g: "pptEditing", req: true, def: "TABLE", dep: ED,
      entries: [["TABLE", "Table"], ["PLSQL", "PL/SQL Code"], ["ITEM", "Page Item (JSON)"]],
      help: "Table: PinPoint inserts, updates and deletes rows of the Table, using the column names chosen under Columns (so the region query should select those columns by their real names). PL/SQL Code: your code runs once per change. Page Item: the whole list goes into a page item as JSON, saved by your page process." },
    { n: 35, id: "saveTable", name: "Table", type: "text", g: "pptEditing", req: true, dep: { attr: 34, eq: "TABLE" },
      help: "The table (or OWNER.TABLE) to save to. Its ID column needs an identity or default for new rows. Only rows of the region query can be changed or deleted." },
    { n: 36, id: "keyColumns", name: "Key Columns", type: "text", g: "pptEditing", dep: { attr: 34, eq: "TABLE" },
      help: "Columns set from page items on new rows and used to scope updates and deletes, as column:item pairs separated by commas, e.g. PLAN_ID:P10_PLAN_ID. List the items in Page Items to Submit." },
    { n: 37, id: "saveCode", name: "Save Code", type: "plsqlCode", g: "pptEditing", req: true, dep: { attr: 34, eq: "PLSQL" },
      help: "Runs once per change, in order (deletes, then new areas parents first, then updates). Binds: :PPT_ACTION (INSERT, UPDATE or DELETE), :PPT_ID (set it for INSERT - new sub-areas get it as :PPT_PARENT_ID), :PPT_PARENT_ID, :PPT_CODE, :PPT_LABEL, :PPT_SHAPE (JSON), :PPT_X, :PPT_Y (centre), :PPT_PAGE, :PPT_COLOR, :PPT_ICON, and page items. Raise an error with raise_application_error(-20001, 'message') to refuse; nothing of the save is kept then.\n\ncase :PPT_ACTION\nwhen 'INSERT' then\n    insert into my_areas (plan_id, code, label, parent_id, shape, page_no)\n    values (:P10_PLAN_ID, :PPT_CODE, :PPT_LABEL, :PPT_PARENT_ID, :PPT_SHAPE, :PPT_PAGE)\n    returning area_id into :PPT_ID;\nwhen 'UPDATE' then\n    update my_areas set code = :PPT_CODE, label = :PPT_LABEL, parent_id = :PPT_PARENT_ID, shape = :PPT_SHAPE\n     where area_id = :PPT_ID;\nelse\n    delete my_areas where area_id = :PPT_ID;\nend case;" },
    { n: 38, id: "saveItem", name: "Save Item", type: "pageItem", g: "pptEditing", req: true, dep: { attr: 34, eq: "ITEM" },
      help: "A (hidden) page item that receives the whole list on every change as JSON: [{\"id\":\"12\",\"ref\":\"12\",\"parent\":null,\"code\":\"DOOR\",\"label\":\"Door\",\"page\":1,\"shape\":{\"type\":\"rect\",\"points\":[[10,20],[30,40]]},\"x\":20,\"y\":30,\"color\":null,\"icon\":null}, ...]. New areas have id null and a ref such as ~1 (their children's parent). Set Value Protected = No on a hidden item." },
    { n: 39, id: "shapeTypes", name: "Shapes", type: "checkboxes", g: "pptEditing", def: "PIN:RECT:ELLIPSE:POLYGON", dep: ED,
      entries: [["PIN", "Pin"], ["RECT", "Rectangle"], ["ELLIPSE", "Ellipse"], ["POLYGON", "Polygon"]],
      help: "What users can draw. Areas need a Shape Column." },
    { n: 40, id: "labelQuery", name: "Label List Query", type: "sqlQuery", g: "pptEditing", dep: ED,
      help: "Optional list to pick labels from (display value, return value), e.g. the parts of a car. Picking one sets the label and the area's code to the return value. Users can still type their own." },
    { n: 41, id: "startIn", name: "Start In", type: "selectList", g: "pptEditing", req: true, def: "VIEW", dep: ED,
      entries: [["VIEW", "View Mode"], ["EDIT", "Edit Mode"]],
      help: "Edit Mode opens with the drawing tools, e.g. on a setup page." },
    // ---------------------------------------------------------------- Appearance
    { n: 42, id: "height", name: "Height", type: "integer", g: "pptAppearance", req: true, def: "560", unit: "px",
      help: "Height of the plan in pixels. 0 = down to the bottom of the window. Phones use at most about three quarters of the screen." },
    { n: 43, id: "showAreas", name: "Show Areas", type: "selectList", g: "pptAppearance", req: true, def: "ALWAYS",
      entries: [["ALWAYS", "Always"], ["HOVER", "On Hover Only"], ["STATUS", "With Status (others on hover)"]],
      help: "On Hover Only keeps a photo clean until the pointer is over an area. With Status shows only the areas that have a status (e.g. the damage on a car)." },
    { n: 44, id: "showLabels", name: "Show Labels", type: "selectList", g: "pptAppearance", req: true, def: "HOVER",
      entries: [["HOVER", "On Hover"], ["ALWAYS", "Always"], ["NONE", "Never"]],
      help: "Labels on the plan keep their size at every zoom; a label that does not fit its area waits for hover or zoom. In edit mode they are always shown." },
    { n: 45, id: "pinStyle", name: "Pin Style", type: "selectList", g: "pptAppearance", req: true, def: "PIN",
      entries: [["PIN", "Pin"], ["DOT", "Dot"], ["SQUARE", "Square"], ["DIAMOND", "Diamond"], ["STAR", "Star"], ["FLAG", "Flag"]],
      help: "The default look of pins (the Icon Column can choose per pin)." },
    { n: 46, id: "pinSize", name: "Pin Size", type: "integer", g: "pptAppearance", req: true, def: "30", unit: "px",
      help: "Pins keep this size at every zoom." },
    { n: 47, id: "accentColor", name: "Color", type: "color", g: "pptAppearance",
      help: "Colour of pins and areas without their own colour or status. Empty = the theme's primary colour." },
    { n: 48, id: "toolbar", name: "Toolbar", type: "checkboxes", g: "pptAppearance", def: "SEARCH:PAGES:ZOOM:FIT:LEGEND:STATUS:FULLSCREEN:EXPORT",
      entries: [["SEARCH", "Search"], ["PAGES", "PDF Pages"], ["ZOOM", "Zoom Buttons"], ["FIT", "Fit to View"], ["LEGEND", "Status Legend"], ["STATUS", "With Status Only"], ["FULLSCREEN", "Full Screen"], ["EXPORT", "Download as PNG"]],
      help: "Search finds labels, codes, status values and tooltips (Enter jumps to the next one). The legend counts the status values; click one to show only those areas. Wheel, pinch, drag and the keyboard (+ - 0 and the arrow keys) always zoom and pan." },
    { n: 49, id: "tooltip", name: "Tooltip", type: "textarea", g: "pptAppearance",
      help: "Your own tooltip as HTML with #LABEL#, #PATH#, #CODE# and #COLUMN_NAME# of the region query (values are escaped), e.g. <b>#LABEL#</b><br>#AREA_SQM# m2 - #PRICE# - #STATUS#. Empty = the label path, the Tooltip Column and the status." },
    { n: 50, id: "mouseWheel", name: "Mouse Wheel", type: "selectList", g: "pptAppearance", req: true, def: "ZOOM",
      entries: [["ZOOM", "Zooms"], ["CTRL", "Zooms with Ctrl (scrolls the page otherwise)"]],
      help: "Use Ctrl when the plan sits in a long page that users scroll through. Full screen always zooms." },
];

const ind = (s, n) => s.split("\n").map(l => (l ? " ".repeat(n) + l : "")).join("\n");
let out = "";
for (const a of A) {
    let s = `customAttribute attribute_${String(a.n).padStart(2, "0")} (\n    apexlangName: ${a.id}\n    attribute: ${a.n}\n    name: ${a.name}\n    type: ${a.type}\n`;
    if (a.req) { s += `    validation {\n        required: true\n    }\n`; }
    s += `    appearance {\n        attributeGroup: @${a.g}\n        sequence: ${a.n * 10}\n    }\n`;
    if (a.unit) { s += `    builder {\n        unit: ${a.unit}\n    }\n`; }
    if (a.def != null) { s += `    default {\n        value: ${a.def}\n    }\n`; }
    if (a.dep) {
        s += `    dependingOn {\n        attribute: @attribute_${String(a.dep.attr).padStart(2, "0")}/component\n`;
        s += a.dep.list ? `        conditionType: inList\n        list: [\n${a.dep.list.map(v => "            " + v).join("\n")}\n        ]\n    }\n`
                        : `        conditionType: =\n        value: ${a.dep.eq}\n    }\n`;
    }
    if (a.help.includes("\n") || /[:#{}]/.test(a.help)) {
        s += `    help {\n        helpText:\n            \`\`\`\n${ind(a.help, 12)}\n            \`\`\`\n    }\n`;
    } else {
        s += `    help {\n        helpText: ${a.help}\n    }\n`;
    }
    for (const [i, [ret, disp]] of (a.entries || []).entries()) {
        s += `\n    entry ${ret.toLowerCase()} (\n        sequence: ${(i + 1) * 10}\n        display: ${disp}\n        return: ${ret}\n    )\n`;
    }
    out += s + ")\n\n";
}
writeFileSync(new URL("../plugin/custom-attributes.apx", import.meta.url), out);
console.log(`custom-attributes.apx: ${A.length} attributes`);
