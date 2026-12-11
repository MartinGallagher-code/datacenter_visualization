# Keyboard and mouse

The floor plan's keys are single keys, pressed alone. A key held with Ctrl,
⌘ or Alt belongs to the browser, so Ctrl+F still finds, Ctrl+0 still resets
the page's zoom, and neither moves the floor plan as well. Shift does not
count as held: on most keyboards `+` needs it.

While a text box, a drop-down or the editor has the focus, the keys go to
it, and none of the floor plan's keys work. **Escape** gives them back.
Where this chapter says Ctrl-click, ⌘-click on a Mac does the same; Alt is
the ⌥ key there.

## On the floor plan {ix="floor plan!keys; keys!on the floor plan"}

| Key | Does |
|---|---|
| `f`[]{.ix t="keys!f; Fit"} | fits the selection to the window, or everything when nothing is selected |
| `0`[]{.ix t="keys!0"} | fits everything |
| `+` or `=`[]{.ix t="keys!+; zoom!keys"} | zooms in, about the middle of the window |
| `-`[]{.ix t="keys!-"} | zooms out, about the middle of the window |
| `p`[]{.ix t="keys!p; plan view!key"} | turns the **Front \| Plan** switch: the tile rooms from above, or from the front |
| `/`[]{.ix t="keys!/; filter!key"} | puts the cursor in the filter box |
| Space[]{.ix t="keys!Space"} | opens or closes the selected element |
| Escape[]{.ix t="keys!Escape"} | forgets the selection and the picks, and stops a test flow |

- **`f` and `0` glide** to their view in about a quarter of a second, as
  **Fit**, a double-click in the tree and a click on an element named in a
  panel do. With the system set to reduce motion, or in a tab that is not
  showing, they jump. A drag, a turn of the wheel, `+` or `-` while one
  glides stops it where it is. The **Fit** button fits everything, as `0`
  does.
- **`f` is the lower-case letter.** With Shift held or Caps Lock on it does
  nothing. `p` works in either case.
- **`p` does nothing** in a layout with no room drawn on its tiles, or with
  the **tiles** switch off; the switch is not shown then either.
- **Space does nothing** with nothing selected, or with a selection that has
  nothing inside it.

| With the mouse | Does |
|---|---|
| drag[]{.ix t="pan; mouse!drag"} | pans the floor plan; a move of more than two pixels is a drag, not a click |
| wheel[]{.ix t="zoom!wheel; mouse!wheel"} | zooms in or out about the pointer |
| click[]{.ix t="selection; mouse!click"} | selects the element under the pointer, and shows it in the inspector |
| Ctrl-click or Shift-click[]{.ix t="picks; mouse!Ctrl-click; mouse!Shift-click"} | adds the element to the picks, or takes it out again |
| Alt-click[]{.ix t="mouse!Alt-click"} | opens or closes the element, and selects it |
| double-click[]{.ix t="mouse!double-click; collapse!double-click"} | opens or closes the element |
| hover[]{.ix t="tooltips; mouse!hover"} | a tooltip for the element or the cable under the pointer |
| right-click | the browser's own menu; nothing on the floor plan |

- **A click on empty floor** does nothing: the selection stays. Escape
  clears it.
- **A selected element** shows in the inspector, and its row in the
  **Structure** tree is marked. With the editor open, its line in the editor
  is selected as well ([below](#keys-in-the-editor)).
- **A pick** gets a numbered tag, and with two or more picked, only the
  cables between them are drawn. A pick is selected too.
- **Seen from above**, a rack — or a device standing on the floor — has
  nothing to open, so a double-click on it goes to the front view, fitted
  to it.
- **A cable** under the pointer comes before the box beneath it, except
  inside a device, where the pointer has to be right on the cable. Its
  tooltip gives its ends, what it can carry and what it carries
  ([Hovering a cable](#hovering-a-cable)).
- **Files dropped** on the window load as if opened; a folder dropped there
  opens in the **Files** panel.

## In the Structure tree {ix="Structure tree!mouse"}

| With the mouse | Does |
|---|---|
| click a row | selects its element, as a click on the floor plan does |
| Ctrl-click or Shift-click a row | adds its element to the picks, or takes it out |
| click the `▸` | opens or closes the element, without selecting it |
| double-click a row[]{.ix t="mouse!double-click"} | selects the element and glides to fit it to the window |

The tree has no keys of its own; the floor plan's keys work whatever is
under the pointer.

## In the editor {#keys-in-the-editor ix="editor!keys; keys!in the editor"}

**Edit layout** opens the editor under the floor plan. While it has the
focus, the floor plan's keys type into it.

| Key | Does |
|---|---|
| Ctrl+Space[]{.ix t="keys!Ctrl+Space; completions"} | opens the completions where the cursor is |
| ↑ and ↓ | move through the completions, while they are open |
| Enter or Tab | takes the completion marked |
| Escape[]{.ix t="keys!Escape"} | closes the completions; with none open, leaves the editor and gives the keys back to the floor plan, where a second Escape forgets the selection |
| Tab[]{.ix t="keys!Tab"} | with no completions open, puts two spaces at the cursor |
| Ctrl+Z[]{.ix t="keys!Ctrl+Z; undo"} | the browser's own undo: puts back a line replaced by mistake |

- **Completions also open by themselves** while a word is being typed: the
  kinds at the start of a line, then the keys the line takes, then values.
  A click on one takes it. Ctrl+Space is Ctrl on a Mac too; ⌘+Space is not
  read.
- **Tab indents** rather than leaving the editor, since the format nests by
  indentation. Shift+Tab puts in two spaces as well; it does not take
  indentation away.
- **A click on an element** — on the floor plan or in the tree, Ctrl-,
  ⌘- and Shift-clicks included — selects the line that makes it and gives
  the editor the focus, so **the next key typed replaces that line**.
  Press Escape first to give the keys back to the floor plan; Ctrl+Z (⌘Z)
  puts back a line replaced by mistake.
- **The cursor highlights.** Wherever the cursor is, clicked into or moved
  with the arrow keys, or a run of lines selected, what those lines make is
  outlined in cyan on the floor plan and marked in the tree. Escape leaves
  the highlight as it is; closing the editor clears it.
- **A click on a snippet** in the **Syntax** panel puts it in at the cursor.
- **A warning that names a line** of the layout, in the Structure panel or
  the load report, opens the editor at that line when clicked.

## Panels, sections and resizers {ix="panels!mouse; resizing panels; folding sections"}

| With the mouse | Does |
|---|---|
| click a section's title | folds it to the title, or opens it |
| Alt-click a section's title[]{.ix t="mouse!Alt-click"} | opens that section alone, every other beside it folded; again, opens them all |
| **Collapse all** / **Open all** | folds every section of that panel, or opens them |
| `‹` or `›` in a panel's heading | collapses the panel to a slim rail |
| click the rail | brings the panel back |
| drag the edge between a panel and the floor plan | makes the panel wider or narrower |
| double-click that edge[]{.ix t="mouse!double-click"} | puts the panel back to its first width |
| drag the bar along the editor's top | makes the editor taller or shorter |
| double-click that bar | puts the editor back to its first height |

Widths, the editor's height, collapsed panels and folded sections are kept
for next time.

## Elsewhere on the page

| Where | With the mouse or a key | Does |
|---|---|---|
| **Front \| Plan** | click a half | draws that view; a click on the half in force does nothing |
| **Front \| Plan** | Enter with the switch focused, or Space with nothing selected | turns the view |
| **View** menu | click it; then click elsewhere, Tab out of it, or Escape while the focus is in it | opens it; closes it |
| the load report chip | click | opens the report, or closes it |
| a pick's chip | click | takes it out of the picks; **Clear** takes them all |
| a tag in the inspector | click | adds `+tag` to the filter, or takes it out again |
| **filter as** on a metric's card | click | adds `has:` and the metric to the filter, or takes it out |
| an element named in a panel | click | selects it and glides to it: a finding, a busy cable's end, a host |

## Reloading the page {#reloading-the-page ix="keys!Ctrl+R; keys!F5; reloading the page"}

Ctrl+R (⌘R), with or without Shift, and F5 reload the page in a browser,
and a reload empties the viewer. So once anything has been loaded, built,
edited or set since the page opened, these keys do nothing, even in the
editor, and the load report opens with a note saying so. The browser's own
reload button, or closing the tab, asks first. A page just as its address loaded it,
untouched, reloads as ever, and the reload brings it all back
([URL parameters](#url-parameters)).
