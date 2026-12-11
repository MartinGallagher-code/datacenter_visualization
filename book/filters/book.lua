-- SPDX-License-Identifier: GPL-3.0-or-later
-- SPDX-FileCopyrightText: 2026 Martin J. Gallagher

-- The book's own markup, for the print edition (LaTeX) and the EPUB.
-- book/build.mjs runs Pandoc with this filter twice: once to LaTeX, once to
-- EPUB 3. Everything that differs between the two is decided here, so the
-- chapters say each thing once.
--
-- Index marks (book/README.md, "Marking the index"):
--   [text]{.ix}                 the text, indexed as itself
--   [text]{.ix t="a!b; c"}      the text, indexed as a, sub-entry b, and as c
--   []{.ix t="..."}             a mark with no text of its own
--   `footprint=`{.ix}           code, indexed as itself, set as code
--   ## Heading {ix="a; b"}      the section, indexed under a and b
-- A level written in backticks (t="`facing=`!on a row") is set as code, and
-- a ! or ; inside backticks is the code's own (t="`!test`!in JSON").
-- see="other entry" on a mark makes it a cross-reference instead.
--   Print: each mark is \index{}, and makeindex gives page numbers.
--   EPUB:  each mark is an anchor, and the index at the end links to it,
--          by the number of the section it is in.
-- Both write the same list of entries to $BOOK_INDEX_OUT, which the build
-- compares: the two indexes have the same entries.
--
-- Also:
--   - Headings move down one level, but `# Title {.part}`: a chapter file's
--     `#` is a chapter, a part file's is a part.
--   - Sections are numbered chapter.section in both (LaTeX numbers its own;
--     the EPUB's numbers are written in here), so an index entry reads the same.
--   - A link to #id is, in print, its text and the page it points to.
--   - An image's source is a bare name (figures/NAME), the print or EPUB
--     picture chosen here; in print a picture is never wider than its pixels
--     allow at 300 DPI.
--   - Code blocks print in a frame that wraps long lines.

local is_latex = FORMAT:match('latex') ~= nil
local is_epub = FORMAT:match('epub') ~= nil

local INDEX_OUT = os.getenv('BOOK_INDEX_OUT')
local FIGURES = os.getenv('BOOK_FIGURES') or 'figures'
local TEXTWIDTH_IN = tonumber(os.getenv('BOOK_TEXTWIDTH_IN') or '5.5')
local MIN_DPI = 300

-- ------------------------------------------------------------------ helpers

local function trim(s) return (s:gsub('^%s+', ''):gsub('%s+$', '')) end

local function split(s, sep)
  local out = {}
  for piece in (s .. sep):gmatch('(.-)' .. sep:gsub('%p', '%%%0')) do
    if trim(piece) ~= '' then out[#out + 1] = trim(piece) end
  end
  return out
end

-- Text set in LaTeX, every special character escaped.
local LATEX_ESC = {
  ['\\'] = '\\textbackslash{}', ['{'] = '\\{', ['}'] = '\\}', ['#'] = '\\#',
  ['$'] = '\\$', ['%'] = '\\%', ['&'] = '\\&', ['_'] = '\\_',
  ['^'] = '\\textasciicircum{}', ['~'] = '\\textasciitilde{}',
  ['<'] = '\\textless{}', ['>'] = '\\textgreater{}', ['|'] = '\\textbar{}',
  ['"'] = '\\textquotedbl{}',
}
local function latex_escape(s)
  return (s:gsub('[\\{}#$%%&_^~<>|"]', LATEX_ESC))
end

-- Inline code in print: escaped, and breakable after the characters a long
-- key=value or path breaks well after, so it does not run into the margin.
local function latex_code(s)
  local out = {}
  for _, c in utf8.codes(s) do
    local ch = utf8.char(c)
    if ch == ' ' then out[#out + 1] = '\\ '
    else
      out[#out + 1] = LATEX_ESC[ch] or ch
      if ch:match('[/=,%.%-_|%[%]:]') then out[#out + 1] = '\\allowbreak{}' end
    end
  end
  return '\\texttt{' .. table.concat(out) .. '}'
end

-- ------------------------------------------------------------------ the index

-- Split at sep, but not inside backticks: `!test` is one level, not two.
local function split_outside_code(s, sep)
  local out, cur, code = {}, {}, false
  for _, c in utf8.codes(s) do
    local ch = utf8.char(c)
    if ch == '`' then code = not code end
    if ch == sep and not code then
      if trim(table.concat(cur)) ~= '' then out[#out + 1] = trim(table.concat(cur)) end
      cur = {}
    else
      cur[#cur + 1] = ch
    end
  end
  if trim(table.concat(cur)) ~= '' then out[#out + 1] = trim(table.concat(cur)) end
  return out
end

-- One entry: its levels, each { text, code }, and a see-reference or nil.
local function parse_entry(spec, see)
  local levels = {}
  for _, level in ipairs(split_outside_code(spec, '!')) do
    local code = level:match('^`(.*)`$')
    levels[#levels + 1] = { text = code or level, code = code ~= nil }
  end
  return { levels = levels, see = see }
end

local function entries_of(attr_t, fallback_text, fallback_code, see)
  local out = {}
  if attr_t and trim(attr_t) ~= '' then
    for _, spec in ipairs(split_outside_code(attr_t, ';')) do out[#out + 1] = parse_entry(spec, see) end
  elseif fallback_text and trim(fallback_text) ~= '' then
    out[1] = { levels = { { text = trim(fallback_text), code = fallback_code } }, see = see }
  end
  return out
end

-- What an entry sorts by: its words, less the punctuation a key or a line
-- kind starts with, so #~detail sorts with D, +switch with S, {seq} with S.
local function sort_key(text)
  local s = text:lower():gsub('`', ''):gsub('^[#~+^{!%-%.]+', ''):gsub('[!@|"{}]', '')
  if s == '' then s = text:lower():gsub('[`!@|"]', '') end
  return s
end

-- The entry as the index shows it, one level: `facing=` set as code.
local function level_key(level) return (level.code and '`' .. level.text .. '`' or level.text) end
local function entry_key(entry)
  local parts = {}
  for _, l in ipairs(entry.levels) do parts[#parts + 1] = level_key(l) end
  local key = table.concat(parts, ' ! ')
  if entry.see then key = key .. ' => ' .. entry.see end
  return key
end

-- makeindex: ! @ | and " are its own; quote them with ".
local function mi_quote(s) return (s:gsub('(["!@|])', '"%1')) end

-- A level's text in pieces: { text, code } for each run in or out of backticks,
-- so a level such as "warnings!`facing=` value" sets its key as code.
local function level_pieces(level)
  if level.code then return { { text = level.text, code = true } } end
  local out, code = {}, false
  for piece in (level.text .. '`'):gmatch('(.-)`') do
    if piece ~= '' then out[#out + 1] = { text = piece, code = code } end
    code = not code
  end
  return out
end

local function latex_level(level)
  local out = {}
  for _, p in ipairs(level_pieces(level)) do out[#out + 1] = p.code and latex_code(p.text) or latex_escape(p.text) end
  return table.concat(out)
end

local function latex_index(entry)
  local parts = {}
  for _, l in ipairs(entry.levels) do
    local shown = latex_level(l)
    -- \textbar and \textquotedbl carry no | or ", so only ! and @ are left to quote.
    parts[#parts + 1] = mi_quote(sort_key(l.text)) .. '@' .. shown:gsub('([!@])', '"%1')
  end
  local s = table.concat(parts, '!')
  if entry.see then s = s .. '|see{' .. latex_escape(entry.see):gsub('([!@])', '"%1') .. '}' end
  return '\\index{' .. s .. '}'
end

local marks = {}          -- every mark, in order: { entry, anchor, where }
local mark_count = 0

-- ------------------------------------------------------------------ where we are

local ROMAN = { 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X' }
local where = { part = 0, chapter = 0, section = 0, label = '', front = true }

-- The label a mark at this point goes by in the EPUB's index.
local function here_label() return where.label end

-- ------------------------------------------------------------------ marks inside a block

local function mark(entries)
  local out = {}
  if #entries == 0 then return out end
  mark_count = mark_count + 1
  local anchor = 'ix-' .. mark_count
  for _, entry in ipairs(entries) do
    marks[#marks + 1] = { entry = entry, anchor = anchor, where = here_label() }
    if is_latex then out[#out + 1] = pandoc.RawInline('latex', latex_index(entry)) end
  end
  if is_epub then table.insert(out, 1, pandoc.Span({}, { id = anchor })) end
  return out
end

local inline_filter = {
  Span = function(el)
    if not el.classes:includes('ix') then return nil end
    local text = pandoc.utils.stringify(el.content)
    local entries = entries_of(el.attributes.t, text, false, el.attributes.see)
    local before = mark(entries)
    el.classes = el.classes:filter(function(c) return c ~= 'ix' end)
    el.attributes.t = nil
    el.attributes.see = nil
    local out = before
    for _, i in ipairs(el.content) do out[#out + 1] = i end
    return out
  end,
  Code = function(el)
    local out = {}
    if el.classes:includes('ix') then
      out = mark(entries_of(el.attributes.t, el.text, true, el.attributes.see))
      el.classes = el.classes:filter(function(c) return c ~= 'ix' end)
      el.attributes.t = nil
    end
    if is_latex then out[#out + 1] = pandoc.RawInline('latex', latex_code(el.text))
    else out[#out + 1] = el end
    return out
  end,
  Link = function(el)
    local target = el.target
    if is_latex and target:sub(1, 1) == '#' then
      -- In print a link is its text and the page it names; a link that is
      -- only a pointing word takes a comma: "below, on page 144".
      local out = el.content
      local pointing = ({ below = true, above = true, here = true, later = true, earlier = true })[pandoc.utils.stringify(el.content)]
      out[#out + 1] = pandoc.RawInline('latex', (pointing and ',' or '') .. ' on page~\\pageref{' .. target:sub(2) .. '}')
      return out
    end
    if is_latex and target:match('^https?:') then
      local text = pandoc.utils.stringify(el.content)
      local bare = target:gsub('^mailto:', '')
      if text == bare or text == bare:gsub('/$', '') then
        return pandoc.RawInline('latex', '\\url{' .. target .. '}')
      end
      local out = el.content
      out[#out + 1] = pandoc.Note({ pandoc.Plain({ pandoc.RawInline('latex', '\\url{' .. target .. '}') }) })
      return out
    end
    return nil
  end,
  Image = function(el)
    -- figures/NAME: the print picture (a PDF where there is one) or the EPUB's.
    local name = el.src:match('^figures/([%w%-_]+)$')
    if not name then return nil end
    if is_latex then
      local pdf = FIGURES .. '/print/' .. name .. '.pdf'
      local png = FIGURES .. '/print/' .. name .. '.png'
      local f = io.open(pdf, 'rb')
      if f then
        f:close()
        el.src = pdf
        if not el.attributes.width then el.attributes.width = string.format('%.2fin', TEXTWIDTH_IN) end
      else
        el.src = png
        -- Never wider than its pixels allow at 300 DPI.
        local fh = io.open(png, 'rb')
        if fh then
          local head = fh:read(24)
          fh:close()
          if head and #head == 24 then
            local w = string.unpack('>I4', head, 17)
            local most = w / MIN_DPI
            local want = TEXTWIDTH_IN
            local said = el.attributes.width
            if said then
              local pct = said:match('^(%d+)%%$')
              if pct then want = TEXTWIDTH_IN * tonumber(pct) / 100 end
            end
            el.attributes.width = string.format('%.2fin', math.min(want, most))
          end
        end
      end
    elseif is_epub then
      el.src = FIGURES .. '/epub/' .. name .. '.png'
      el.attributes.width = nil
    end
    return el
  end,
}

-- In a heading, code stays Pandoc's own, which it also writes into the PDF's
-- bookmarks as plain text; only index marks are taken out.
local header_filter = {
  Span = inline_filter.Span,
  Code = function(el)
    if not el.classes:includes('ix') then return nil end
    local out = mark(entries_of(el.attributes.t, el.text, true, el.attributes.see))
    el.classes = el.classes:filter(function(c) return c ~= 'ix' end)
    el.attributes.t = nil
    out[#out + 1] = el
    return out
  end,
}

-- ------------------------------------------------------------------ code blocks

local function code_block(el)
  if not is_latex then
    el.classes = el.classes:filter(function(c) return c ~= 'fragment' end)
    return el
  end
  local text = el.text
  if text:find('\\end{bookcode}', 1, true) then error('a code block holds \\end{bookcode}') end
  return pandoc.RawBlock('latex', '\\begin{bookcode}\n' .. text .. '\n\\end{bookcode}')
end

-- ------------------------------------------------------------------ the document

local function shift_header(el)
  if el.classes:includes('part') then el.level = 1 else el.level = el.level + 1 end
  return el
end

local function number_prefix(text)
  return pandoc.Span({ pandoc.Str(text) }, { class = 'secnum' })
end

local function epub_index()
  -- Every entry, its sub-entries under it, each linking to where it is.
  local byKey = {}
  local order = {}
  for _, m in ipairs(marks) do
    local top = m.entry.levels[1]
    local topKey = level_key(top)
    local node = byKey[topKey]
    if not node then
      node = { level = top, refs = {}, seen = {}, subs = {}, subOrder = {}, see = nil }
      byKey[topKey] = node
      order[#order + 1] = topKey
    end
    local target = node
    for depth = 2, #m.entry.levels do
      local lv = m.entry.levels[depth]
      local k = level_key(lv)
      if not target.subs[k] then
        target.subs[k] = { level = lv, refs = {}, seen = {}, subs = {}, subOrder = {} }
        target.subOrder[#target.subOrder + 1] = k
      end
      target = target.subs[k]
    end
    if m.entry.see then target.see = m.entry.see
    elseif m.where ~= '' and not target.seen[m.where] then
      target.seen[m.where] = true
      target.refs[#target.refs + 1] = { label = m.where, anchor = m.anchor }
    end
  end
  local function sorted(keys, map)
    table.sort(keys, function(a, b)
      local ka, kb = sort_key(map[a].level.text), sort_key(map[b].level.text)
      if ka == kb then return a < b end
      return ka < kb
    end)
    return keys
  end
  local function line(node, cls)
    local inl = {}
    for _, p in ipairs(level_pieces(node.level)) do
      inl[#inl + 1] = p.code and pandoc.Code(p.text) or pandoc.Str(p.text)
    end
    for i, ref in ipairs(node.refs) do
      inl[#inl + 1] = pandoc.Str(i == 1 and ', ' or ', ')
      inl[#inl + 1] = pandoc.Link({ pandoc.Str(ref.label) }, '#' .. ref.anchor)
    end
    if node.see then
      inl[#inl + 1] = pandoc.Str(' ')
      inl[#inl + 1] = pandoc.Emph({ pandoc.Str('see') })
      inl[#inl + 1] = pandoc.Str(' ' .. node.see)
    end
    return pandoc.Div({ pandoc.Plain(inl) }, { class = cls })
  end
  local blocks = { pandoc.Header(1, { pandoc.Str('Index') }, { id = 'book-index', class = 'unnumbered index' }) }
  local letter = nil
  for _, key in ipairs(sorted(order, byKey)) do
    local node = byKey[key]
    local first = sort_key(node.level.text):sub(1, 1):upper()
    if not first:match('%a') then first = 'Symbols' end
    if first ~= letter then
      letter = first
      blocks[#blocks + 1] = pandoc.Div({ pandoc.Plain({ pandoc.Strong({ pandoc.Str(letter) }) }) }, { class = 'ix-letter' })
    end
    blocks[#blocks + 1] = line(node, 'ix-entry')
    for _, sk in ipairs(sorted(node.subOrder, node.subs)) do
      local sub = node.subs[sk]
      blocks[#blocks + 1] = line(sub, 'ix-sub')
      for _, ssk in ipairs(sorted(sub.subOrder, sub.subs)) do
        blocks[#blocks + 1] = line(sub.subs[ssk], 'ix-subsub')
      end
    end
  end
  return blocks
end

local function write_entries()
  if not INDEX_OUT then return end
  local seen, list = {}, {}
  for _, m in ipairs(marks) do
    local k = entry_key(m.entry)
    if not seen[k] then seen[k] = true; list[#list + 1] = k end
  end
  table.sort(list)
  local f = assert(io.open(INDEX_OUT, 'w'))
  local quoted = {}
  for i, k in ipairs(list) do
    quoted[i] = '"' .. k:gsub('[%c"\\]', function(c)
      if c == '"' then return '\\"' elseif c == '\\' then return '\\\\' end
      return string.format('\\u%04x', c:byte())
    end) .. '"'
  end
  f:write('[\n  ' .. table.concat(quoted, ',\n  ') .. '\n]\n')
  f:close()
end

local function main(doc)
  local blocks = {}
  local started = false
  for _, b in ipairs(doc.blocks) do
    if b.t == 'Header' then
      local unnumbered = b.classes:includes('unnumbered')
      local title = pandoc.utils.stringify(b.content)
      if b.level == 1 then
        where.part = where.part + 1
        where.label = 'Part ' .. (ROMAN[where.part] or tostring(where.part))
        if is_latex and not started then
          blocks[#blocks + 1] = pandoc.RawBlock('latex', '\\mainmatter')
          started = true
        end
        if is_epub then
          local c = { number_prefix(where.label), pandoc.Str(' ') }
          for _, i in ipairs(b.content) do c[#c + 1] = i end
          b.content = c
        end
      elseif b.level == 2 then
        if unnumbered then
          where.label = title
        else
          where.chapter = where.chapter + 1
          where.section = 0
          where.label = tostring(where.chapter)
          if is_epub then
            local c = { number_prefix(where.label), pandoc.Space() }
            for _, i in ipairs(b.content) do c[#c + 1] = i end
            b.content = c
          end
        end
      elseif b.level == 3 and where.chapter > 0 and not unnumbered and started then
        where.section = where.section + 1
        where.label = where.chapter .. '.' .. where.section
        if is_epub then
          local c = { number_prefix(where.label), pandoc.Space() }
          for _, i in ipairs(b.content) do c[#c + 1] = i end
          b.content = c
        end
      end
      -- The section's own index entries, at its heading.
      local said = b.attributes.ix
      b.attributes.ix = nil
      blocks[#blocks + 1] = pandoc.walk_block(b, header_filter)
      if said then
        local entries = entries_of(said)
        local before = {}
        for _, e in ipairs(entries) do
          mark_count = mark_count + 1
          marks[#marks + 1] = { entry = e, anchor = b.identifier ~= '' and b.identifier or ('ix-' .. mark_count), where = here_label() }
          if is_latex then before[#before + 1] = pandoc.RawInline('latex', latex_index(e)) end
        end
        if #before > 0 then blocks[#blocks + 1] = pandoc.Plain(before) end
      end
    else
      -- walk_block visits what is inside a block, not the block itself.
      local walked = b.t == 'CodeBlock' and code_block(b) or pandoc.walk_block(b, { CodeBlock = code_block })
      if walked.t ~= 'RawBlock' then walked = pandoc.walk_block(walked, inline_filter) end
      blocks[#blocks + 1] = walked
    end
  end
  if is_epub then
    for _, ib in ipairs(epub_index()) do blocks[#blocks + 1] = ib end
  end
  write_entries()
  doc.blocks = blocks
  return doc
end

return {
  { Header = shift_header },
  { Pandoc = main },
}
