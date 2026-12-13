-- PinPoint - region plug-in (server side). Embedded in the plug-in, or installed once as PINPOINT_PKG (db/). No tables.
-- Attributes by number:  1 File Source  2 File Query  3 File URL  4 Upload Preview Item
--   5 ID  6 Code  7 Label  8 Parent ID  9 Shape  10 X  11 Y  12 PDF Page  13 Color  14 Icon  15 Tooltip (columns)
--   16 Status  17 Status Color  18 Status Background  19 Badge (columns)  20 Status Style
--   21 Click  22 Double Click  23 Empty Spot Click  24 Items to Set  25 Link  26 Empty Spot Link
--   27 Editing  28 Condition Type  29 Authorization Scheme  30 Function Body  31 SQL Query  32 Item  33 Value
--   34 Save To  35 Table  36 Key Columns  37 Save Code  38 Save Item  39 Shapes  40 Label List Query  41 Start In
--   42 Height  43 Show Areas  44 Show Labels  45 Pin Style  46 Pin Size  47 Color  48 Toolbar  49 Tooltip  50 Mouse Wheel

c_max constant pls_integer := 5000;
subtype vc is varchar2(32767);
type t_map is table of vc index by varchar2(4000);

function a ( p_region in apex_plugin.t_region, p_no in pls_integer ) return varchar2 is
begin
    return p_region.attributes.get_varchar2('attribute_' || to_char(p_no, 'FM00'));
exception when others then
    return null;
end a;

function num_txt ( p_num in number ) return varchar2 is
begin
    return to_char(p_num, 'TM9', 'NLS_NUMERIC_CHARACTERS=''.,''');
end num_txt;

function txt_num ( p_txt in varchar2 ) return number is
begin
    return to_number(trim(p_txt), '999999999999D999999999999', 'NLS_NUMERIC_CHARACTERS=''.,''');
exception when others then
    return null;
end txt_num;

procedure json_header is
begin
    sys.owa_util.mime_header('application/json', false);
    sys.htp.p('Cache-Control: no-cache');
    sys.owa_util.http_header_close;
end json_header;

-- AJAX refusal: "reason", not "error" (apex.server shows an "error" key as a page error)
procedure refuse ( p_msg in varchar2 ) is
begin
    sys.htp.prn('{"ok":false,"reason":"' || apex_escape.json(p_msg) || '"}');
end refuse;

-- a cell as text; numbers always with a dot
function cell ( p_ctx in apex_exec.t_context, p_j in pls_integer ) return varchar2 is
    l_type pls_integer := apex_exec.get_column(p_ctx, p_j).data_type;
begin
    if l_type = apex_exec.c_data_type_number then
        return num_txt(apex_exec.get_number(p_ctx, p_j));
    elsif l_type = apex_exec.c_data_type_clob then
        begin
            return dbms_lob.substr(apex_exec.get_clob(p_ctx, p_j), 32767, 1);
        exception when value_error then
            return dbms_lob.substr(apex_exec.get_clob(p_ctx, p_j), 8191, 1);
        end;
    elsif l_type = apex_exec.c_data_type_blob then
        return null;
    end if;
    return apex_exec.get_varchar2(p_ctx, p_j);
end cell;

-- position of a named column, else the fallback position (0 = none)
function pos ( p_ctx in apex_exec.t_context, p_name in varchar2, p_fallback in pls_integer ) return pls_integer is
begin
    for j in 1 .. apex_exec.get_column_count(p_ctx) loop
        if upper(apex_exec.get_column(p_ctx, j).name) = p_name then
            return j;
        end if;
    end loop;
    return case when p_fallback <= apex_exec.get_column_count(p_ctx) then p_fallback else 0 end;
end pos;

function col ( p_ctx in apex_exec.t_context, p_j in pls_integer ) return varchar2 is
begin
    return case when p_j > 0 then cell(p_ctx, p_j) end;
end col;

-- Editing: Off, Always, or When Condition Is True (checked on render and again for every save)
function can_edit ( p_region in apex_plugin.t_region ) return boolean is
    l_ctx apex_exec.t_context;
    l_ok  boolean := false;
    l_val vc;
    l_list apex_t_varchar2;
begin
    if nvl(a(p_region, 27), 'NONE') = 'ALLOWED' then
        return true;
    elsif nvl(a(p_region, 27), 'NONE') <> 'CONDITION' then
        return false;
    end if;
    l_val := case when a(p_region, 32) is not null then v(a(p_region, 32)) end;
    case nvl(a(p_region, 28), 'AUTH')
    when 'AUTH' then
        l_ok := a(p_region, 29) is not null and apex_authorization.is_authorized(trim(a(p_region, 29)));
    when 'FUNC' then
        l_ok := nvl(apex_plugin_util.get_plsql_func_result_boolean(a(p_region, 30)), false);
    when 'EXISTS' then
        l_ctx := apex_exec.open_query_context(p_location => apex_exec.c_location_local_db,
                                              p_sql_query => a(p_region, 31), p_max_rows => 1);
        l_ok := apex_exec.next_row(l_ctx);
        apex_exec.close(l_ctx);
    when 'NOTNULL' then
        l_ok := l_val is not null;
    when 'EQUALS' then
        l_ok := l_val = a(p_region, 33);
    when 'INLIST' then
        l_list := apex_string.split(a(p_region, 33), ',');
        for k in 1 .. l_list.count loop
            l_ok := l_ok or trim(l_list(k)) = l_val;
        end loop;
    else
        null;
    end case;
    return nvl(l_ok, false);
exception when others then
    apex_exec.close(l_ctx);
    apex_debug.error('PinPoint: editing condition failed: %s', sqlerrm);
    return false;
end can_edit;

-- the region rows whose ID column is in p_ids (or all rows), as column-name -> value maps by ID
function region_ctx ( p_region in apex_plugin.t_region, p_ids in apex_t_varchar2 default null ) return apex_exec.t_context is
    l_f apex_exec.t_filters;
begin
    if p_ids is not null then
        apex_exec.add_filter(p_filters => l_f, p_filter_type => apex_exec.c_filter_in,
                             p_column_name => a(p_region, 5), p_values => p_ids);
    end if;
    return apex_region.open_query_context(p_page_id => v('APP_PAGE_ID'), p_region_id => p_region.id,
                                          p_additional_filters => l_f, p_max_rows => c_max + 1);
end region_ctx;

----------------------------------------------------------------------------------------------------
-- DATA: shapes (all columns of the region query, with their status) and the label list
----------------------------------------------------------------------------------------------------
procedure send_data ( p_region in apex_plugin.t_region ) is
    l_ctx  apex_exec.t_context;
    l_n    pls_integer := 0;
    l_more boolean := false;
    l_edit boolean := can_edit(p_region);
begin
    apex_json.open_object;
    apex_json.write('ok', true);
    l_ctx := region_ctx(p_region);
    apex_json.open_array('cols');
    for j in 1 .. apex_exec.get_column_count(l_ctx) loop
        apex_json.write(upper(apex_exec.get_column(l_ctx, j).name));
    end loop;
    apex_json.close_array;
    apex_json.open_array('rows');
    while apex_exec.next_row(l_ctx) loop
        l_n := l_n + 1;
        if l_n > c_max then
            l_more := true;
            exit;
        end if;
        apex_json.open_array;
        for j in 1 .. apex_exec.get_column_count(l_ctx) loop
            apex_json.write(cell(l_ctx, j));
        end loop;
        apex_json.close_array;
    end loop;
    apex_json.close_array;
    apex_exec.close(l_ctx);
    apex_json.write('more', l_more);

    -- label list: display, return
    apex_json.open_array('labels');
    if a(p_region, 40) is not null and l_edit then
        l_ctx := apex_exec.open_query_context(p_location => apex_exec.c_location_local_db,
                                              p_sql_query => a(p_region, 40), p_max_rows => 5000);
        while apex_exec.next_row(l_ctx) loop
            apex_json.open_array;
            apex_json.write(cell(l_ctx, 1));
            apex_json.write(col(l_ctx, case when apex_exec.get_column_count(l_ctx) > 1 then 2 else 1 end));
            apex_json.close_array;
        end loop;
        apex_exec.close(l_ctx);
    end if;
    apex_json.close_array;
    apex_json.write('edit', l_edit);
    apex_json.close_object;
exception when others then
    apex_exec.close(l_ctx);
    raise;
end send_data;

----------------------------------------------------------------------------------------------------
-- FILE: the plan (File Query: BLOB, MIME type, file name); INFO answers JSON first
----------------------------------------------------------------------------------------------------
procedure send_file ( p_region in apex_plugin.t_region, p_info in boolean ) is
    l_ctx  apex_exec.t_context;
    l_blob blob;
    l_mime varchar2(255);
    l_name varchar2(4000);
    l_url  vc;
begin
    if nvl(a(p_region, 1), 'SQL') = 'URL' then
        l_url := apex_plugin_util.replace_substitutions(p_value => a(p_region, 3), p_escape => false);
        json_header;
        sys.htp.prn('{"ok":true,"url":"' || apex_escape.json(l_url) || '"}');
        return;
    end if;
    if a(p_region, 2) is not null then
        l_ctx := apex_exec.open_query_context(p_location => apex_exec.c_location_local_db,
                                              p_sql_query => a(p_region, 2), p_max_rows => 1);
        if apex_exec.next_row(l_ctx) then
            l_blob := apex_exec.get_blob(l_ctx, 1);
            l_mime := col(l_ctx, case when apex_exec.get_column_count(l_ctx) > 1 then 2 else 0 end);
            l_name := col(l_ctx, case when apex_exec.get_column_count(l_ctx) > 2 then 3 else 0 end);
        end if;
        apex_exec.close(l_ctx);
    end if;
    if p_info then
        json_header;
        if l_blob is null or dbms_lob.getlength(l_blob) = 0 then
            sys.htp.prn('{"ok":true,"none":true}');
        else
            sys.htp.prn('{"ok":true,"mime":"' || apex_escape.json(l_mime) || '","name":"' || apex_escape.json(l_name)
                || '","size":' || dbms_lob.getlength(l_blob) || ',"key":"' || dbms_lob.getlength(l_blob) || '-'
                || dbms_utility.get_hash_value(l_name || l_mime || dbms_lob.substr(l_blob, 2000, 1)
                   || dbms_lob.substr(l_blob, 2000, greatest(1, dbms_lob.getlength(l_blob) - 1999)), 1, 1073741824) || '"}');
        end if;
        return;
    end if;
    if l_blob is null then
        sys.owa_util.status_line(404, 'Not Found', false);
        sys.owa_util.http_header_close;
        apex_application.stop_apex_engine;
    end if;
    -- a stored MIME type is data (often what the uploading browser sent): only type/subtype goes into the header
    l_mime := lower(trim(regexp_substr(l_mime, '^[^;]+')));
    if not regexp_like(l_mime, '^[a-z0-9][a-z0-9.+-]*/[a-z0-9][a-z0-9.+-]*$') then
        l_mime := 'application/octet-stream';
    end if;
    sys.owa_util.mime_header(l_mime, false);
    sys.htp.p('Content-Length: ' || dbms_lob.getlength(l_blob));
    sys.htp.p('Content-Disposition: inline; filename="' || regexp_replace(nvl(l_name, 'plan'), '["\\[:cntrl:]]', '_') || '"');
    sys.htp.p('Cache-Control: private, max-age=86400');
    sys.htp.p('X-Content-Type-Options: nosniff');
    -- an uploaded SVG or HTML file opened at this URL must not run scripts in the application
    sys.htp.p('Content-Security-Policy: default-src ''none''; img-src data:; style-src ''unsafe-inline''; font-src data:; sandbox');
    sys.owa_util.http_header_close;
    sys.wpg_docload.download_file(l_blob);
    apex_application.stop_apex_engine;
exception
    when apex_application.e_stop_apex_engine then
        raise;
    when others then
        apex_exec.close(l_ctx);
        raise;
end send_file;

----------------------------------------------------------------------------------------------------
-- LINK: x02 C (Link) / S (Empty Spot Link), x03 shape ID, x05-x07 X, Y, page.
-- Values come from the region query on the server, never from the browser.
----------------------------------------------------------------------------------------------------
procedure send_link ( p_region in apex_plugin.t_region ) is
    l_kind varchar2(1) := upper(substr(apex_application.g_x02, 1, 1));
    l_url  vc := a(p_region, case l_kind when 'S' then 26 else 25 end);
    l_ctx  apex_exec.t_context;
    l_ok   boolean := l_kind = 'S';
    l_x    number := txt_num(apex_application.g_x05);
    l_y    number := txt_num(apex_application.g_x06);
    l_pg   number := nvl(txt_num(apex_application.g_x07), 1);
    l_js   boolean;
begin
    json_header;
    if l_url is null then
        refuse('No link is set for this action.');
        return;
    end if;
    l_url := apex_plugin_util.replace_substitutions(p_value => l_url, p_escape => false);
    -- a javascript: target gets its values escaped for a JavaScript string (a quote in a label must not end it);
    -- (it writes % as \u0025, so the browser decoding the code once before running it changes nothing)
    l_js := lower(ltrim(l_url)) like 'javascript:%';
    if (l_x is not null and l_x not between 0 and 100) or (l_y is not null and l_y not between 0 and 100) then
        refuse('This spot is no longer available. Refresh the region and try again.');
        return;
    end if;
    -- #X#, #Y# and #PAGE# (where clicked) before the columns, as in Items to Set: a column named X does not hide them
    l_url := replace(replace(replace(l_url, '#X#', num_txt(round(l_x, 6))), '#Y#', num_txt(round(l_y, 6))),
                     '#PAGE#', num_txt(trunc(l_pg)));
    if l_kind = 'C' then
        l_ctx := region_ctx(p_region, apex_t_varchar2(apex_application.g_x03));
        if apex_exec.next_row(l_ctx) then
            l_ok := true;
            for j in 1 .. apex_exec.get_column_count(l_ctx) loop
                l_url := replace(l_url, '#' || upper(apex_exec.get_column(l_ctx, j).name) || '#',
                                 case when l_js then apex_javascript.escape(cell(l_ctx, j))
                                      else apex_util.url_encode(cell(l_ctx, j)) end);
            end loop;
        end if;
        apex_exec.close(l_ctx);
    end if;
    if not l_ok then
        refuse('This spot is no longer available. Refresh the region and try again.');
        return;
    end if;
    sys.htp.prn('{"ok":true,"url":"' || apex_escape.json(apex_util.prepare_url(p_url => l_url)) || '"}');
exception when others then
    apex_exec.close(l_ctx);
    raise;
end send_link;

----------------------------------------------------------------------------------------------------
-- SAVE (Editing): p_clob_01 = {"ch":[{op,id,pa,co,la,pg,sh,x,y,cl,ic}, ...]} in order: deletes, inserts, updates.
-- New shapes carry an id starting with "~" (also as parent of new children); answers {"ok":true,"ids":{"~1":"42"}}.
----------------------------------------------------------------------------------------------------
procedure save ( p_region in apex_plugin.t_region ) is
    l_n     pls_integer;
    l_op    varchar2(1);
    l_id    vc;
    l_pa    vc;
    l_new   t_map;
    l_known t_map;
    l_old   t_map;
    l_v     vc;
    l_k     pls_integer;
    l_ids   apex_t_varchar2 := apex_t_varchar2();
    l_ctx   apex_exec.t_context;
    l_tab   vc;
    l_keys  apex_t_varchar2 := apex_string.split(trim(a(p_region, 36)), ',');
    l_kc    apex_t_varchar2 := apex_t_varchar2();
    l_ki    apex_t_varchar2 := apex_t_varchar2();
    l_out   vc;
    c_roles constant apex_t_varchar2 := apex_t_varchar2('co', 'la', 'pa', 'sh', 'x', 'y', 'pg', 'cl', 'ic');
    c_attrs constant apex_t_number   := apex_t_number(6, 7, 8, 9, 10, 11, 12, 13, 14);

    function val ( p_i in pls_integer, p_key in varchar2 ) return varchar2 is
    begin
        if p_key in ('x', 'y', 'pg') then
            return num_txt(apex_json.get_number(p_path => 'ch[%d].' || p_key, p0 => p_i));
        elsif p_key = 'pa' then
            return l_pa;
        end if;
        return apex_json.get_varchar2(p_path => 'ch[%d].' || p_key, p0 => p_i);
    end val;

    procedure dml ( p_i in pls_integer ) is
        l_c    integer;
        l_sql  vc;
        l_set  vc;
        l_cols vc;
        l_vals vc;
        l_whr  vc := ' where ' || dbms_assert.simple_sql_name(a(p_region, 5)) || ' = :RID';
        l_cnt  integer;
    begin
        for k in 1 .. l_kc.count loop
            l_whr := l_whr || ' and ' || l_kc(k) || ' = :K' || k;
            l_cols := l_cols || ', ' || l_kc(k);
            l_vals := l_vals || ', :K' || k;
        end loop;
        for r in 1 .. c_roles.count loop
            if a(p_region, c_attrs(r)) is not null then
                l_set  := l_set || ', ' || dbms_assert.simple_sql_name(a(p_region, c_attrs(r))) || ' = :B' || r;
                l_cols := l_cols || ', ' || dbms_assert.simple_sql_name(a(p_region, c_attrs(r)));
                l_vals := l_vals || ', :B' || r;
            end if;
        end loop;
        if l_op = 'U' and l_set is null then
            return;
        end if;
        l_sql := case l_op
                 when 'D' then 'delete from ' || l_tab || l_whr
                 when 'U' then 'update ' || l_tab || ' set ' || substr(l_set, 3) || l_whr
                 else 'insert into ' || l_tab || ' (' || substr(l_cols, 3) || ') values (' || substr(l_vals, 3)
                      || ') returning ' || dbms_assert.simple_sql_name(a(p_region, 5)) || ' into :RID' end;
        l_c := dbms_sql.open_cursor;
        dbms_sql.parse(l_c, l_sql, dbms_sql.native);
        if l_op <> 'I' then
            dbms_sql.bind_variable(l_c, 'RID', l_id);
        else
            dbms_sql.bind_variable(l_c, 'RID', l_out, 4000);
        end if;
        for k in 1 .. l_kc.count loop
            dbms_sql.bind_variable(l_c, 'K' || k, v(l_ki(k)));
        end loop;
        if l_op <> 'D' then
            for r in 1 .. c_roles.count loop
                if a(p_region, c_attrs(r)) is not null then
                    if c_roles(r) in ('x', 'y', 'pg') then
                        dbms_sql.bind_variable(l_c, 'B' || r, txt_num(val(p_i, c_roles(r))));
                    else
                        dbms_sql.bind_variable(l_c, 'B' || r, val(p_i, c_roles(r)));
                    end if;
                end if;
            end loop;
        end if;
        l_cnt := dbms_sql.execute(l_c);
        if l_op = 'U' and l_cnt = 0 then
            raise_application_error(-20002, 'Area ' || l_id || ' was not found or is not yours to change. Refresh and try again.');
        end if;
        if l_op = 'I' then
            dbms_sql.variable_value(l_c, 'RID', l_out);
        end if;
        dbms_sql.close_cursor(l_c);
    exception when others then
        if dbms_sql.is_open(l_c) then
            dbms_sql.close_cursor(l_c);
        end if;
        raise;
    end dml;

    procedure code ( p_i in pls_integer ) is
        l_prm apex_exec.t_parameters;
    begin
        apex_exec.add_parameter(l_prm, 'PPT_ACTION', case l_op when 'I' then 'INSERT' when 'U' then 'UPDATE' else 'DELETE' end);
        apex_exec.add_parameter(l_prm, 'PPT_ID', case when l_op <> 'I' then l_id end);
        apex_exec.add_parameter(l_prm, 'PPT_PARENT_ID', l_pa);
        apex_exec.add_parameter(l_prm, 'PPT_CODE', val(p_i, 'co'));
        apex_exec.add_parameter(l_prm, 'PPT_LABEL', val(p_i, 'la'));
        apex_exec.add_parameter(l_prm, 'PPT_SHAPE', val(p_i, 'sh'));
        apex_exec.add_parameter(l_prm, 'PPT_X', txt_num(val(p_i, 'x')));
        apex_exec.add_parameter(l_prm, 'PPT_Y', txt_num(val(p_i, 'y')));
        apex_exec.add_parameter(l_prm, 'PPT_PAGE', txt_num(val(p_i, 'pg')));
        apex_exec.add_parameter(l_prm, 'PPT_COLOR', val(p_i, 'cl'));
        apex_exec.add_parameter(l_prm, 'PPT_ICON', val(p_i, 'ic'));
        apex_exec.execute_plsql(p_plsql_code => a(p_region, 37), p_auto_bind_items => true, p_sql_parameters => l_prm);
        l_out := apex_exec.get_parameter_varchar2(l_prm, 'PPT_ID');
    end code;
begin
    savepoint ppt_save;
    json_header;
    if not can_edit(p_region) or nvl(a(p_region, 34), 'TABLE') not in ('TABLE', 'PLSQL') then
        refuse('You are not allowed to change these areas.');
        return;
    end if;
    apex_json.parse(apex_application.g_clob_01);
    l_n := apex_json.get_count('ch');
    if l_n > c_max then
        raise_application_error(-20004, 'Too many changes at once. Save in smaller steps.');
    end if;
    -- every existing ID that is changed or used as a parent must be a row of the region query
    for i in 1 .. nvl(l_n, 0) loop
        for k in 1 .. 2 loop
            l_id := apex_json.get_varchar2(p_path => 'ch[%d].' || case k when 1 then 'id' else 'pa' end, p0 => i);
            if l_id is not null and substr(l_id, 1, 1) <> '~' and (k = 2 or apex_json.get_varchar2('ch[%d].op', i) <> 'I') then
                apex_string.push(l_ids, l_id);
            end if;
        end loop;
    end loop;
    if l_ids.count > 0 then
        l_ctx := region_ctx(p_region, l_ids);
        while apex_exec.next_row(l_ctx) loop
            l_id := cell(l_ctx, pos(l_ctx, upper(a(p_region, 5)), 1));
            l_known(l_id) := 'Y';
            -- the saved values, to refuse changes to rows that someone else changed since they were loaded
            for r in 1 .. c_roles.count loop
                if a(p_region, c_attrs(r)) is not null then
                    l_old(l_id || '|' || r) := col(l_ctx, pos(l_ctx, upper(a(p_region, c_attrs(r))), 0));
                end if;
            end loop;
        end loop;
        apex_exec.close(l_ctx);
    end if;
    if nvl(a(p_region, 34), 'TABLE') = 'TABLE' then
        l_tab := dbms_assert.qualified_sql_name(trim(a(p_region, 35)));
        for k in 1 .. l_keys.count loop
            if instr(l_keys(k), ':') > 0 then
                apex_string.push(l_kc, dbms_assert.simple_sql_name(trim(substr(l_keys(k), 1, instr(l_keys(k), ':') - 1))));
                apex_string.push(l_ki, upper(trim(substr(l_keys(k), instr(l_keys(k), ':') + 1))));
            end if;
        end loop;
    end if;
    for i in 1 .. nvl(l_n, 0) loop
        l_op := upper(apex_json.get_varchar2(p_path => 'ch[%d].op', p0 => i));
        l_id := apex_json.get_varchar2(p_path => 'ch[%d].id', p0 => i);
        l_pa := apex_json.get_varchar2(p_path => 'ch[%d].pa', p0 => i);
        if l_pa is not null and substr(l_pa, 1, 1) = '~' then
            l_pa := case when l_new.exists(l_pa) then l_new(l_pa) end;
        elsif l_pa is not null and not l_known.exists(l_pa) then
            l_pa := null;
        end if;
        if l_op not in ('I', 'U', 'D') or (l_op <> 'I' and not l_known.exists(nvl(l_id, '~'))) then
            raise_application_error(-20001, 'Area ' || l_id || ' was not found or is not yours to change. Refresh and try again.');
        end if;
        -- ck: the row's mapped values as the browser loaded them
        if l_op <> 'I' and apex_json.does_exist(p_path => 'ch[%d].ck', p0 => i) then
            l_k := 0;
            for r in 1 .. c_roles.count loop
                if a(p_region, c_attrs(r)) is not null then
                    l_k := l_k + 1;
                    l_v := apex_json.get_varchar2(p_path => 'ch[%d].ck[%d]', p0 => i, p1 => l_k);
                    if not (l_v = l_old(l_id || '|' || r) or (l_v is null and l_old(l_id || '|' || r) is null)) then
                        raise_application_error(-20003, 'Someone else changed area ' || l_id || ' in the meantime. Refresh and try again.');
                    end if;
                end if;
            end loop;
        end if;
        l_out := null;
        if l_tab is not null then
            dml(i);
        else
            code(i);
        end if;
        if l_op = 'I' then
            l_new(l_id) := l_out;
        end if;
    end loop;
    apex_json.open_object;
    apex_json.write('ok', true);
    apex_json.open_object('ids');
    l_id := l_new.first;
    while l_id is not null loop
        apex_json.write(l_id, l_new(l_id));
        l_id := l_new.next(l_id);
    end loop;
    apex_json.close_object;
    apex_json.close_object;
exception when others then
    begin
        rollback to ppt_save;
    exception when others then
        null; -- the Save Code committed: nothing to roll back to
    end;
    apex_exec.close(l_ctx);
    if sqlcode between -20999 and -20000 then
        apex_debug.warn('PinPoint save refused: %s', sqlerrm);
    else
        apex_debug.error('PinPoint save: %s', sqlerrm);
    end if;
    refuse(case when sqlcode between -20999 and -20000 then regexp_replace(sqlerrm, '^ORA-2\d{4}: ')
                when apex_application.g_debug then 'Could not save: ' || sqlerrm
                else 'The changes could not be saved.' end);
end save;

----------------------------------------------------------------------------------------------------
-- callbacks
----------------------------------------------------------------------------------------------------
procedure render (
    p_region in            apex_plugin.t_region,
    p_plugin in            apex_plugin.t_plugin,
    p_param  in            apex_plugin.t_region_render_param,
    p_result in out nocopy apex_plugin.t_region_render_result )
is
    l_id   varchar2(255) := coalesce(p_region.dom_id, p_region.static_id, 'R' || p_region.id);
    l_json clob;
    c_role constant apex_t_varchar2 := apex_t_varchar2('id', 'code', 'label', 'parent', 'shape', 'x', 'y', 'page',
                                                      'color', 'icon', 'tooltip', 'status', 'statusColor', 'statusBg', 'badge');
begin
    sys.htp.p('<div id="' || apex_escape.html_attribute(l_id) || '_ppt" class="ppt"></div>');
    apex_json.initialize_clob_output;
    apex_json.open_object;
    apex_json.write('ajaxId', apex_plugin.get_ajax_identifier);
    apex_json.write('items', apex_plugin_util.page_item_names_to_jquery(p_region.ajax_items_to_submit));
    apex_json.write('files', p_plugin.file_prefix);
    apex_json.write('name', p_region.name);
    apex_json.write('fileSource', nvl(a(p_region, 1), 'SQL'));
    apex_json.write('hasFile', nvl(a(p_region, 1), 'SQL') <> 'NONE' and coalesce(a(p_region, 2), a(p_region, 3)) is not null);
    apex_json.write('uploadItem', a(p_region, 4));
    apex_json.open_object('roles');
    for r in 1 .. c_role.count loop
        if a(p_region, 4 + r) is not null then
            apex_json.write(c_role(r), upper(a(p_region, 4 + r)));
        end if;
    end loop;
    apex_json.close_object;
    apex_json.write('statusStyle', nvl(a(p_region, 20), 'FILL:BADGE:PARENT'));
    apex_json.write('click', nvl(a(p_region, 21), 'NONE'));
    apex_json.write('dblClick', nvl(a(p_region, 22), 'NONE'));
    apex_json.write('spotClick', nvl(a(p_region, 23), 'NONE'));
    apex_json.write('setItems', a(p_region, 24));
    apex_json.write('link', a(p_region, 25) is not null);
    apex_json.write('spotLink', a(p_region, 26) is not null);
    apex_json.write('canEdit', can_edit(p_region));
    apex_json.write('saveTo', nvl(a(p_region, 34), 'TABLE'));
    apex_json.write('saveItem', a(p_region, 38));
    apex_json.write('shapes', nvl(a(p_region, 39), 'PIN:RECT:ELLIPSE:POLYGON'));
    apex_json.write('labelList', a(p_region, 40) is not null);
    apex_json.write('startIn', nvl(a(p_region, 41), 'VIEW'));
    apex_json.write('height', nvl(txt_num(a(p_region, 42)), 560));
    apex_json.write('showAreas', nvl(a(p_region, 43), 'ALWAYS'));
    apex_json.write('showLabels', nvl(a(p_region, 44), 'HOVER'));
    apex_json.write('pinStyle', nvl(a(p_region, 45), 'PIN'));
    apex_json.write('pinSize', nvl(txt_num(a(p_region, 46)), 30));
    apex_json.write('color', a(p_region, 47));
    apex_json.write('toolbar', nvl(a(p_region, 48), 'SEARCH:PAGES:ZOOM:FIT:LEGEND:STATUS:FULLSCREEN:EXPORT'));
    apex_json.write('tooltip', a(p_region, 49));
    apex_json.write('wheel', nvl(a(p_region, 50), 'ZOOM'));
    apex_json.write('noData', p_region.no_data_found_message);
    apex_json.close_object;
    l_json := apex_json.get_clob_output;
    apex_json.free_output;
    sys.htp.prn('<script type="application/json" id="' || apex_escape.html_attribute(l_id) || '_ppt_cfg">');
    apex_util.prn(replace(l_json, '<', '\u003c'), false);
    sys.htp.p('</script>');
    dbms_lob.freetemporary(l_json);
    apex_javascript.add_onload_code(
        p_code => 'pinPoint.init(' || apex_javascript.add_value(l_id, false) || ',JSON.parse(document.getElementById('
                  || apex_javascript.add_value(l_id || '_ppt_cfg', false) || ').textContent),'
                  || nvl(trim(p_region.init_javascript_code), 'null') || ');');
end render;

procedure ajax (
    p_region in            apex_plugin.t_region,
    p_plugin in            apex_plugin.t_plugin,
    p_param  in            apex_plugin.t_region_ajax_param,
    p_result in out nocopy apex_plugin.t_region_ajax_result )
is
    l_req varchar2(10) := upper(substr(apex_application.g_x01, 1, 10));
begin
    if l_req = 'FILE' then
        send_file(p_region, false);
    elsif l_req = 'INFO' then
        send_file(p_region, true);
    elsif l_req = 'LINK' then
        send_link(p_region);
    elsif l_req = 'SAVE' then
        save(p_region);
    else
        json_header;
        send_data(p_region);
    end if;
end ajax;
