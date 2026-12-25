/**
 * Model-controlled panel in the session's right sidebar (Host half).
 *
 * The `panel_render` tool lets the agent decide whether the panel shows and
 * what it contains. Its successful result carries a `presentationMeta` payload
 * (`{ kind: 'agent-panel', view }`), and the `agentPanel` session projection
 * folds those payloads out of the committed Session log. Because the state is
 * derived from the log, the panel survives reload, resume, and fork, and needs
 * no separate storage. The Client half renders the projection.
 *
 * Plain JavaScript with no imports: the package is linked into a profile and
 * must run on the Host's own module resolution.
 */

/** Wire name of the tool the model calls. */
const TOOL_NAME = 'panel_render'
/** Session projection key carrying the current panel view (or null while hidden). */
const PROJECTION_KEY = 'agentPanel'
/** Package-qualified marker in the tool result's presentation meta that identifies this domain. */
const MARK = '@local/dsh-agent-panel/agent-panel'

const MAX_BLOCKS = 40
const MAX_ROWS = 200
const MAX_TEXT = 8000
const MAX_PAYLOAD = 60000
const BLOCK_TYPES = ['text', 'heading', 'list', 'table', 'note', 'progress', 'checklist', 'metrics', 'code', 'divider']
const NOTE_TONES = ['info', 'success', 'warning', 'error']

/** Thrown for invalid tool arguments or invalid persisted values. */
function fail(message) {
  throw new Error(`${TOOL_NAME}: ${message}`)
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Read one non-empty, length-bounded string (optionally trimming surrounding whitespace). */
function textValue(value, path, max, { allowEmpty = false, trim = true } = {}) {
  if (typeof value !== 'string') fail(`${path} must be a string`)
  const text = trim ? value.trim() : value
  if (!allowEmpty && text.trim().length === 0) fail(`${path} must not be empty`)
  if (text.length > max) fail(`${path} must be at most ${max} characters`)
  return text
}

/** Read a table cell or metric value: string, or a scalar the UI can show as text. */
function scalarValue(value, path, max) {
  if (typeof value === 'string') return textValue(value, path, max, { allowEmpty: true })
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'boolean') return String(value)
  fail(`${path} must be a string (numbers and booleans are accepted)`)
}

function optionalBoolean(value, path, fallback) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') fail(`${path} must be a boolean`)
  return value
}

function numberValue(value, path, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${path} must be a finite number`)
  if (value < min || value > max) fail(`${path} must be between ${min} and ${max}`)
  return value
}

function stringList(value, path, maxItems, maxLength) {
  if (!Array.isArray(value)) fail(`${path} must be an array of strings`)
  if (value.length === 0) fail(`${path} must not be empty`)
  if (value.length > maxItems) fail(`${path} must have at most ${maxItems} items`)
  return value.map((item, index) => textValue(item, `${path}[${index}]`, maxLength))
}

/** Validate and canonicalize one content block. */
function normalizeBlock(raw, index) {
  const path = `blocks[${index}]`
  if (!isRecord(raw)) fail(`${path} must be an object`)
  switch (raw.type) {
    case 'text':
      return { type: 'text', text: textValue(raw.text, `${path}.text`, MAX_TEXT, { allowEmpty: true, trim: false }) }
    case 'heading': {
      const level = raw.level === undefined ? 2 : raw.level
      if (level !== 2 && level !== 3) fail(`${path}.level must be 2 or 3`)
      return { type: 'heading', text: textValue(raw.text, `${path}.text`, 300), level }
    }
    case 'list':
      return {
        type: 'list',
        items: stringList(raw.items, `${path}.items`, 100, 1000),
        ordered: optionalBoolean(raw.ordered, `${path}.ordered`, false),
      }
    case 'table': {
      if (!Array.isArray(raw.columns) || raw.columns.length === 0) fail(`${path}.columns must be a non-empty array of strings`)
      if (raw.columns.length > 12) fail(`${path}.columns must have at most 12 columns`)
      const columns = raw.columns.map((column, columnIndex) => textValue(column, `${path}.columns[${columnIndex}]`, 200))
      if (!Array.isArray(raw.rows)) fail(`${path}.rows must be an array`)
      if (raw.rows.length > MAX_ROWS) fail(`${path}.rows must have at most ${MAX_ROWS} rows`)
      const rows = raw.rows.map((row, rowIndex) => {
        if (!Array.isArray(row)) fail(`${path}.rows[${rowIndex}] must be an array`)
        if (row.length !== columns.length) fail(`${path}.rows[${rowIndex}] must have ${columns.length} cells to match columns`)
        return row.map((cell, cellIndex) => scalarValue(cell, `${path}.rows[${rowIndex}][${cellIndex}]`, 1000))
      })
      const table = { type: 'table', columns, rows }
      if (raw.caption !== undefined) table.caption = textValue(raw.caption, `${path}.caption`, 300)
      return table
    }
    case 'note': {
      const tone = raw.tone === undefined ? 'info' : raw.tone
      if (!NOTE_TONES.includes(tone)) fail(`${path}.tone must be one of ${NOTE_TONES.join(', ')}`)
      const note = { type: 'note', tone, text: textValue(raw.text, `${path}.text`, 4000) }
      if (raw.title !== undefined) note.title = textValue(raw.title, `${path}.title`, 200)
      return note
    }
    case 'progress':
      return {
        type: 'progress',
        label: textValue(raw.label, `${path}.label`, 200),
        value: numberValue(raw.value, `${path}.value`, 0, 1),
        ...(raw.detail === undefined ? {} : { detail: textValue(raw.detail, `${path}.detail`, 300) }),
      }
    case 'checklist': {
      if (!Array.isArray(raw.items) || raw.items.length === 0) fail(`${path}.items must be a non-empty array`)
      if (raw.items.length > 100) fail(`${path}.items must have at most 100 items`)
      const items = raw.items.map((item, itemIndex) => {
        if (!isRecord(item)) fail(`${path}.items[${itemIndex}] must be an object`)
        return {
          text: textValue(item.text, `${path}.items[${itemIndex}].text`, 500),
          done: optionalBoolean(item.done, `${path}.items[${itemIndex}].done`, false),
        }
      })
      return { type: 'checklist', items }
    }
    case 'metrics': {
      if (!Array.isArray(raw.items) || raw.items.length === 0) fail(`${path}.items must be a non-empty array`)
      if (raw.items.length > 24) fail(`${path}.items must have at most 24 items`)
      const items = raw.items.map((item, itemIndex) => {
        if (!isRecord(item)) fail(`${path}.items[${itemIndex}] must be an object`)
        return {
          label: textValue(item.label, `${path}.items[${itemIndex}].label`, 80),
          value: scalarValue(item.value, `${path}.items[${itemIndex}].value`, 120),
          ...(item.detail === undefined ? {} : { detail: textValue(item.detail, `${path}.items[${itemIndex}].detail`, 160) }),
        }
      })
      return { type: 'metrics', items }
    }
    case 'code': {
      const code = { type: 'code', code: textValue(raw.code, `${path}.code`, MAX_TEXT, { allowEmpty: true, trim: false }) }
      if (raw.language !== undefined) code.language = textValue(raw.language, `${path}.language`, 40)
      return code
    }
    case 'divider':
      return { type: 'divider' }
    default:
      fail(`${path}.type must be one of ${BLOCK_TYPES.join(', ')}`)
  }
}

/** Validate and canonicalize the model's tool arguments. */
function normalizeArguments(raw) {
  if (!isRecord(raw)) fail('arguments must be an object')
  if (raw.action !== 'show' && raw.action !== 'hide') fail('action must be "show" or "hide"')
  if (raw.action === 'hide') return { action: 'hide', title: null, blocks: [] }
  let title = null
  if (raw.title !== undefined && raw.title !== null) title = textValue(raw.title, 'title', 120)
  if (!Array.isArray(raw.blocks)) fail('blocks must be an array when action is "show"')
  if (raw.blocks.length > MAX_BLOCKS) fail(`blocks must have at most ${MAX_BLOCKS} items`)
  const blocks = raw.blocks.map(normalizeBlock)
  if (JSON.stringify(blocks).length > MAX_PAYLOAD) fail(`blocks must serialize to at most ${MAX_PAYLOAD} characters`)
  return { action: 'show', title, blocks }
}

/**
 * Validate one panel view. A view is always an object: `visible` records the
 * model's show/hide intent, `revision` increments on every successful call so
 * the Client can tell a new call from hydration, and hidden views carry no
 * content.
 */
function parseView(value) {
  if (!isRecord(value)) fail('panel view must be an object')
  if (typeof value.visible !== 'boolean') fail('view.visible must be a boolean')
  if (!Number.isSafeInteger(value.revision) || value.revision < 0) fail('view.revision must be a non-negative integer')
  if (typeof value.updatedAt !== 'number' || !Number.isFinite(value.updatedAt)) fail('view.updatedAt must be a finite number')
  let title = null
  if (value.title !== null && value.title !== undefined) title = textValue(value.title, 'view.title', 120)
  if (!Array.isArray(value.blocks)) fail('view.blocks must be an array')
  if (value.blocks.length > MAX_BLOCKS) fail(`view.blocks must have at most ${MAX_BLOCKS} items`)
  return { visible: value.visible, revision: value.revision, title, blocks: value.blocks.map(normalizeBlock), updatedAt: value.updatedAt }
}

/** Read our marker payload from a tool result's presentation meta; undefined when it is not ours. */
function viewFromMeta(meta) {
  if (!isRecord(meta) || meta.kind !== MARK) return undefined
  try {
    return { view: parseView(meta.view) }
  } catch {
    return undefined
  }
}

/** The `agentPanel` projection definition, folded from committed Session events. */
const panelProjection = {
  key: PROJECTION_KEY,
  stateVersion: 2,
  stateSchema: { parse: parseView },
  init: () => ({ visible: false, revision: 0, title: null, blocks: [], updatedAt: 0 }),
  apply(state, event) {
    let meta
    if (event.type === 'tool/result') {
      if (event.data.message.isError === true) return state
      meta = event.data.meta
    } else if (event.type === 'tool/ptc-dispatch') {
      if (event.data.isError === true) return state
      meta = event.data.meta
    } else {
      return state
    }
    const parsed = viewFromMeta(meta)
    if (parsed === undefined) return state
    return parsed.view
  },
  wire: {
    viewSchema: { parse: parseView },
    view: state => state,
    summary: false,
  },
}

/** JSON-schema branch for one block type. */
function blockBranch(type, properties, required, description) {
  return {
    type: 'object',
    additionalProperties: false,
    description,
    properties: {
      type: { type: 'string', const: type, description: `Always "${type}".` },
      ...properties,
    },
    required: ['type', ...required],
  }
}

const BLOCK_SCHEMA = {
  oneOf: [
    blockBranch('text', { text: { type: 'string', description: 'Paragraph text. Line breaks are preserved.' } }, ['text'],
      'A paragraph of plain text.'),
    blockBranch('heading', {
      text: { type: 'string', description: 'Heading text.' },
      level: { type: 'integer', enum: [2, 3], description: '2 (default, larger) or 3 (smaller).' },
    }, ['text'], 'A section heading.'),
    blockBranch('list', {
      items: { type: 'array', items: { type: 'string' }, description: 'Short lines, in order.' },
      ordered: { type: 'boolean', description: 'true for a numbered list, false (default) for bullets.' },
    }, ['items'], 'A bulleted or numbered list.'),
    blockBranch('table', {
      columns: { type: 'array', items: { type: 'string' }, description: 'Header cells, left to right.' },
      rows: {
        type: 'array',
        items: { type: 'array', items: { oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }] } },
        description: 'Rows; each row has exactly one cell per column. Cells may be strings, numbers, or booleans.',
      },
      caption: { type: 'string', description: 'Optional short caption shown under the table.' },
    }, ['columns', 'rows'], 'A compact table for comparisons and records.'),
    blockBranch('note', {
      tone: { type: 'string', enum: NOTE_TONES, description: 'info (default), success, warning, or error.' },
      title: { type: 'string', description: 'Optional short label.' },
      text: { type: 'string', description: 'The remark.' },
    }, ['text'], 'A callout for a short remark, warning, or decision.'),
    blockBranch('progress', {
      label: { type: 'string', description: 'What is being measured.' },
      value: { type: 'number', description: 'Completed fraction from 0 to 1 (for example 0.6 for 60%).' },
      detail: { type: 'string', description: 'Optional secondary line, such as "3 of 5".' },
    }, ['label', 'value'], 'A labelled progress bar.'),
    blockBranch('checklist', {
      items: {
        type: 'array',
        description: 'Checklist rows.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            text: { type: 'string', description: 'Item text.' },
            done: { type: 'boolean', description: 'Whether the item is complete; defaults to false.' },
          },
          required: ['text'],
        },
      },
    }, ['items'], 'A read-only checklist with done flags.'),
    blockBranch('metrics', {
      items: {
        type: 'array',
        description: 'Metric tiles, left to right.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            label: { type: 'string', description: 'What the number is.' },
            value: {
              oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }],
              description: 'The headline value, already formatted.',
            },
            detail: { type: 'string', description: 'Optional secondary line.' },
          },
          required: ['label', 'value'],
        },
      },
    }, ['items'], 'A row of compact label/value tiles for key numbers.'),
    blockBranch('code', {
      code: { type: 'string', description: 'Code, command, or log text. Spacing is preserved.' },
      language: { type: 'string', description: 'Optional short language label, such as "json" or "bash".' },
    }, ['code'], 'A monospace code or log block.'),
    blockBranch('divider', {}, [], 'A horizontal rule separating sections.'),
  ],
}

const PARAMETERS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    action: {
      type: 'string',
      enum: ['show', 'hide'],
      description: '"show" replaces the panel with the given content and opens this session\'s right sidebar; "hide" removes the panel.',
    },
    title: {
      oneOf: [{ type: 'string' }, { type: 'null' }],
      description: 'Optional panel heading, at most 120 characters. Omit or pass null for no heading.',
    },
    blocks: {
      type: 'array',
      description: 'Content blocks in display order, at most 40. Required when action is "show"; omit when action is "hide".',
      items: BLOCK_SCHEMA,
    },
  },
  required: ['action'],
}

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    kind: { type: 'string', const: MARK },
    view: {
      type: 'object',
      additionalProperties: false,
      properties: {
        visible: { type: 'boolean' },
        revision: { type: 'integer' },
        title: { oneOf: [{ type: 'string' }, { type: 'null' }] },
        blocks: { type: 'array' },
        updatedAt: { type: 'number' },
      },
      required: ['visible', 'revision', 'title', 'blocks', 'updatedAt'],
    },
  },
  required: ['kind', 'view'],
}

const TOOL_DESCRIPTION = 'Show or hide a structured panel in the current session\'s right sidebar. Use it to present material the user should scan beside the chat — a plan, a comparison, a status summary, a checklist, key metrics, or a table — instead of burying it in prose. '
  + 'action=show replaces the panel\'s whole content and marks it visible for this session; send the complete content every time. The interface opens its tab in the right sidebar when this session is on screen and the window is wide enough, and a content update does not take focus from another open tab. '
  + 'action=hide marks the panel hidden and closes its tab when the session is on screen. '
  + 'The panel is read-only for the user. Its content is part of the session log, so it stays after reload; it is not sent back to you. '
  + 'Blocks render in the given order: text, heading, list, table, note, progress, checklist, metrics, code, divider.'

function createPanelTool(handle) {
  return {
    name: TOOL_NAME,
    environment: 'independent',
    description: TOOL_DESCRIPTION,
    parameters: PARAMETERS_SCHEMA,
    output: {
      schema: OUTPUT_SCHEMA,
      render(_args, value) {
        const view = isRecord(value) ? value.view : undefined
        const count = isRecord(view) && Array.isArray(view.blocks) ? view.blocks.length : 0
        const title = isRecord(view) && typeof view.title === 'string' && view.title !== '' ? ` titled "${view.title}"` : ''
        if (isRecord(view) && view.visible !== true) {
          return [{ type: 'text', text: 'The side panel for this session is now hidden. Its tab closes while the session is on screen.' }]
        }
        return [{
          type: 'text',
          text: `The side panel${title} for this session now has ${count} block${count === 1 ? '' : 's'}. `
            + 'The interface opens its tab in the right sidebar when the session is on screen and the window is wide enough.',
        }]
      },
      presentationMeta(_args, value) {
        return value
      },
    },
    async execute(args, exec) {
      const parsed = normalizeArguments(args)
      if (exec === undefined || exec.agent === undefined) fail('panel_render requires an agent-backed session')
      const previous = handle.stateOf(exec.agent.session)
      const revision = (isRecord(previous) && Number.isSafeInteger(previous.revision) ? previous.revision : 0) + 1
      const view = parsed.action === 'hide'
        ? { visible: false, revision, title: null, blocks: [], updatedAt: isRecord(previous) && typeof previous.updatedAt === 'number' ? previous.updatedAt : 0 }
        : { visible: true, revision, title: parsed.title, blocks: parsed.blocks, updatedAt: Date.now() }
      return { kind: MARK, view }
    },
    presentCall(args) {
      const hide = isRecord(args) && args.action === 'hide'
      return { card: 'generic', title: hide ? 'Hide side panel' : 'Update side panel', kind: 'other' }
    },
  }
}

export const name = 'agent-panel'
export const inject = ['tools', 'sessionProjections']

/**
 * Register the `agentPanel` session projection and the `panel_render` tool.
 * @param ctx Plugin context carrying `tools` and `sessionProjections`.
 */
export async function apply(ctx) {
  const handle = await ctx.sessionProjections.register(panelProjection)
  ctx.tools.register(createPanelTool(handle))
}
