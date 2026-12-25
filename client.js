/**
 * Model-controlled panel in the session's right sidebar (Client half).
 *
 * Registers a right-Sidebar page type (`agent-panel`) plus its guide entry and
 * body. The body renders the `agentPanel` session projection. When the on-screen
 * session's projection changes, the watcher opens the panel tab for a new
 * `show` and closes it when the model hides the panel, so the model decides
 * whether and what to render. Styling uses only `--dsw-alias-*` theme tokens.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-agent-panel',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const PACKAGE = '@local/dsh-agent-panel'
    const TAB_ID = PACKAGE
    const KIND = 'agent-panel'
    const NS = 'agentPanel'
    const PROJECTION_KEY = 'agentPanel'

    const zh = {
      tabTitle: '模型面板',
      guideDescription: '智能体展示的结构化内容',
      emptyTitle: '暂时没有展示内容',
      emptyHint: '当智能体决定在主对话旁展示资料时，会出现在这里。',
      updatedAt: '更新于 {time}',
      readOnly: '智能体更新 · 只读',
      done: '已完成',
      notDone: '未完成',
    }
    const en = {
      tabTitle: 'Model panel',
      guideDescription: 'Structured material from the agent',
      emptyTitle: 'Nothing to show yet',
      emptyHint: 'Content appears here when the agent chooses to show material beside the chat.',
      updatedAt: 'Updated {time}',
      readOnly: 'Agent-updated · read-only',
      done: 'Done',
      notDone: 'Not done',
    }
    const dictionaries = { zh, en }

    function fallbackTranslate(key, params) {
      const template = zh[key] ?? en[key] ?? key
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
    }

    function formatTime(updatedAt) {
      try {
        const date = new Date(updatedAt)
        const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        if (date.toDateString() === new Date().toDateString()) return time
        return date.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + time
      } catch {
        return ''
      }
    }

    /** A small side-panel glyph used by the guide entry and the empty state. */
    function PanelGlyph({ size = 16, className }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true', className,
      },
      h('rect', { x: 1.75, y: 2.75, width: 12.5, height: 10.5, rx: 2, stroke: 'currentColor', strokeWidth: 1.1 }),
      h('rect', { x: 9.5, y: 4.75, width: 2.8, height: 6.5, rx: 0.9, fill: 'currentColor' }),
      h('path', { d: 'M4.2 5.6h3.2M4.2 8h3.2M4.2 10.4h2.4', stroke: 'currentColor', strokeWidth: 1.1, strokeLinecap: 'round' }))
    }

    const CSS = `
.dsh-ap-root{box-sizing:border-box;display:flex;flex-direction:column;height:100%;min-height:0;overflow:auto;padding:18px 16px 28px;color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size,13px);line-height:1.6;overflow-wrap:anywhere}
.dsh-ap-panel{display:flex;flex-direction:column;gap:14px;max-width:680px;min-width:0}
.dsh-ap-head{display:flex;flex-direction:column;gap:2px;min-width:0}
.dsh-ap-title{margin:0;font-size:calc(var(--dsh-content-font-size,13px) + 4px);font-weight:600;line-height:1.35}
.dsh-ap-meta{font-size:var(--dsh-content-font-size-secondary,11px);line-height:1.4;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dsh-ap-blocks{display:flex;flex-direction:column;gap:10px;min-width:0}
.dsh-ap-p{margin:0;white-space:pre-wrap}
.dsh-ap-h{margin:4px 0 0;font-size:calc(var(--dsh-content-font-size,13px) + 2px);font-weight:600;line-height:1.4}
.dsh-ap-h3{font-size:var(--dsh-content-font-size,13px);font-weight:600}
.dsh-ap-list{margin:0;padding-inline-start:20px;display:flex;flex-direction:column;gap:3px}
.dsh-ap-list>li{padding-inline-start:2px}
.dsh-ap-table-wrap{min-width:0;display:flex;flex-direction:column;gap:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,10px);overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.dsh-ap-table-scroll{min-width:0;overflow-x:auto}
.dsh-ap-table{width:100%;border-collapse:collapse;font-size:var(--dsh-content-font-size-secondary,12px);line-height:1.5}
.dsh-ap-table th{text-align:start;vertical-align:bottom;padding:8px 10px;font-weight:600;color:var(--dsw-alias-label-secondary);border-bottom:1px solid var(--dsw-alias-border-l1);white-space:nowrap}
.dsh-ap-table td{padding:7px 10px;vertical-align:top;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dsh-ap-table tbody tr:last-child td{border-bottom:0}
.dsh-ap-table-caption{padding:0 10px 8px;font-size:var(--dsh-content-font-size-secondary,11px);color:var(--dsw-alias-label-secondary)}
.dsh-ap-note{display:flex;gap:9px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-inline-start:3px solid var(--ap-tone,var(--dsw-alias-brand-primary));border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-layer-1)}
.dsh-ap-note[data-tone=info]{--ap-tone:var(--dsw-alias-brand-primary)}
.dsh-ap-note[data-tone=success]{--ap-tone:var(--dsw-alias-state-success-primary)}
.dsh-ap-note[data-tone=warning]{--ap-tone:var(--dsw-alias-state-warn-primary)}
.dsh-ap-note[data-tone=error]{--ap-tone:var(--dsw-alias-state-error-primary)}
.dsh-ap-note-mark{flex:none;width:7px;height:7px;margin-top:7px;border-radius:50%;background:var(--ap-tone,var(--dsw-alias-brand-primary))}
.dsh-ap-note-body{display:flex;flex-direction:column;gap:2px;min-width:0}
.dsh-ap-note-title{font-weight:600}
.dsh-ap-note-text{margin:0;white-space:pre-wrap}
.dsh-ap-progress{display:flex;flex-direction:column;gap:5px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-layer-1)}
.dsh-ap-progress-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.dsh-ap-progress-label{font-weight:500;min-width:0}
.dsh-ap-progress-value{flex:none;font-size:var(--dsh-content-font-size-secondary,12px);color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dsh-ap-progress-track{position:relative;height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}
.dsh-ap-progress-fill{display:block;height:100%;border-radius:inherit;background:var(--dsw-alias-brand-primary)}
.dsh-ap-progress-detail{margin:0;font-size:var(--dsh-content-font-size-secondary,11px);color:var(--dsw-alias-label-secondary)}
.dsh-ap-checklist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.dsh-ap-check-item{display:flex;gap:8px;align-items:flex-start}
.dsh-ap-check-mark{flex:none;width:16px;margin-top:1px;font-size:var(--dsh-content-font-size-secondary,12px);line-height:1.5;text-align:center;color:var(--dsw-alias-label-secondary)}
.dsh-ap-check-item[data-done=true] .dsh-ap-check-mark{color:var(--dsw-alias-state-success-primary)}
.dsh-ap-check-item[data-done=true] .dsh-ap-check-text{color:var(--dsw-alias-label-secondary)}
.dsh-ap-check-text{min-width:0}
.dsh-ap-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:8px}
.dsh-ap-metric{display:flex;flex-direction:column;gap:1px;min-width:0;padding:9px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-layer-1)}
.dsh-ap-metric-label{font-size:var(--dsh-content-font-size-secondary,11px);line-height:1.4;color:var(--dsw-alias-label-secondary)}
.dsh-ap-metric-value{font-size:calc(var(--dsh-content-font-size,13px) + 5px);font-weight:600;line-height:1.3;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.dsh-ap-metric-detail{font-size:var(--dsh-content-font-size-secondary,11px);line-height:1.4;color:var(--dsw-alias-label-secondary)}
.dsh-ap-code{min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.dsh-ap-code-lang{padding:5px 10px 0;font-size:var(--dsh-content-font-size-secondary,11px);letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
.dsh-ap-pre{margin:0;padding:9px 11px 11px;overflow-x:auto;font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:var(--dsh-code-font-size,11px);line-height:1.55;white-space:pre;tab-size:2}
.dsh-ap-hr{border:0;border-top:1px solid var(--dsw-alias-border-l1);margin:2px 0}
.dsh-ap-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.dsh-ap-empty{flex:1 1 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:24px 12px;text-align:center;color:var(--dsw-alias-label-secondary)}
.dsh-ap-empty-glyph{display:flex;margin-bottom:6px;opacity:.7}
.dsh-ap-empty-title{margin:0;font-size:var(--dsh-content-font-size,13px);font-weight:500;color:var(--dsw-alias-label-primary)}
.dsh-ap-empty-hint{margin:0;max-width:270px;font-size:var(--dsh-content-font-size-secondary,12px);line-height:1.55}
@media (prefers-reduced-motion: reduce){.dsh-ap-progress-fill{transition:none}}
`

    function renderBlock(block, index, tr) {
      if (block === null || typeof block !== 'object') return null
      switch (block.type) {
        case 'text':
          return h('p', { key: index, className: 'dsh-ap-p' }, block.text)
        case 'heading':
          return h(block.level === 3 ? 'h4' : 'h3', {
            key: index, className: block.level === 3 ? 'dsh-ap-h dsh-ap-h3' : 'dsh-ap-h',
          }, block.text)
        case 'list':
          return h(block.ordered ? 'ol' : 'ul', { key: index, className: 'dsh-ap-list' },
            block.items.map((item, itemIndex) => h('li', { key: itemIndex }, item)))
        case 'table':
          return h('figure', { key: index, className: 'dsh-ap-table-wrap', style: { margin: 0 } },
            h('div', { className: 'dsh-ap-table-scroll' },
              h('table', { className: 'dsh-ap-table' },
                h('thead', null,
                  h('tr', null, block.columns.map((column, columnIndex) => h('th', { key: columnIndex, scope: 'col' }, column)))),
                h('tbody', null,
                  block.rows.map((row, rowIndex) => h('tr', { key: rowIndex },
                    row.map((cell, cellIndex) => h('td', { key: cellIndex }, cell))))))),
            block.caption ? h('figcaption', { className: 'dsh-ap-table-caption' }, block.caption) : null)
        case 'note':
          return h('div', { key: index, className: 'dsh-ap-note', 'data-tone': block.tone || 'info' },
            h('span', { className: 'dsh-ap-note-mark', 'aria-hidden': 'true' }),
            h('div', { className: 'dsh-ap-note-body' },
              block.title ? h('strong', { className: 'dsh-ap-note-title' }, block.title) : null,
              h('p', { className: 'dsh-ap-note-text' }, block.text)))
        case 'progress': {
          const percent = Math.round(Math.max(0, Math.min(1, block.value)) * 100)
          return h('div', { key: index, className: 'dsh-ap-progress' },
            h('div', { className: 'dsh-ap-progress-head' },
              h('span', { className: 'dsh-ap-progress-label' }, block.label),
              h('span', { className: 'dsh-ap-progress-value' }, percent + '%')),
            h('div', {
              className: 'dsh-ap-progress-track', role: 'progressbar',
              'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent, 'aria-label': block.label,
            }, h('span', { className: 'dsh-ap-progress-fill', style: { width: percent + '%' } })),
            block.detail ? h('p', { className: 'dsh-ap-progress-detail' }, block.detail) : null)
        }
        case 'checklist':
          return h('ul', { key: index, className: 'dsh-ap-checklist' },
            block.items.map((item, itemIndex) => h('li', {
              key: itemIndex, className: 'dsh-ap-check-item', 'data-done': item.done ? 'true' : 'false',
            },
            h('span', { className: 'dsh-ap-check-mark', 'aria-hidden': 'true' }, item.done ? '✓' : '○'),
            h('span', { className: 'dsh-ap-sr' }, tr(item.done ? 'done' : 'notDone')),
            h('span', { className: 'dsh-ap-check-text' }, item.text))))
        case 'metrics':
          return h('div', { key: index, className: 'dsh-ap-metrics' },
            block.items.map((item, itemIndex) => h('div', { key: itemIndex, className: 'dsh-ap-metric' },
              h('span', { className: 'dsh-ap-metric-label' }, item.label),
              h('strong', { className: 'dsh-ap-metric-value' }, item.value),
              item.detail ? h('span', { className: 'dsh-ap-metric-detail' }, item.detail) : null)))
        case 'code':
          return h('div', { key: index, className: 'dsh-ap-code' },
            block.language ? h('span', { className: 'dsh-ap-code-lang' }, block.language) : null,
            h('pre', { className: 'dsh-ap-pre' }, h('code', null, block.code)))
        case 'divider':
          return h('hr', { key: index, className: 'dsh-ap-hr' })
        default:
          return null
      }
    }

    /** Body of the right-Sidebar `agent-panel` page; reads the session's projection. */
    function AgentPanelBody(props) {
      const view = props.useProjection(PROJECTION_KEY)
      const tr = typeof props.t === 'function' ? props.t : fallbackTranslate
      const visible = view !== null && view !== undefined && view.visible === true && Array.isArray(view.blocks)
      const title = visible && typeof view.title === 'string' && view.title !== '' ? view.title : ''
      return h('div', { className: 'dsh-ap-root', 'data-agent-panel': '' },
        h('style', null, CSS),
        visible
          ? h('article', { className: 'dsh-ap-panel', 'aria-label': title || tr('tabTitle') },
            h('header', { className: 'dsh-ap-head' },
              h('h2', { className: title === '' ? 'dsh-ap-sr' : 'dsh-ap-title' }, title || tr('tabTitle')),
              h('span', { className: 'dsh-ap-meta' },
                tr('updatedAt', { time: formatTime(view.updatedAt) }),
                ' · ',
                tr('readOnly'))),
            h('div', { className: 'dsh-ap-blocks' }, view.blocks.map((block, index) => renderBlock(block, index, tr))))
          : h('div', { className: 'dsh-ap-empty', role: 'status' },
            h('span', { className: 'dsh-ap-empty-glyph' }, h(PanelGlyph, { size: 30 })),
            h('p', { className: 'dsh-ap-empty-title' }, tr('emptyTitle')),
            h('p', { className: 'dsh-ap-empty-hint' }, tr('emptyHint'))))
    }

    /**
     * Follow the on-screen session's `agentPanel` projection.
     *
     * The view is hydrated from the Host at an arbitrary time, so an
     * `undefined` snapshot is "not loaded yet" and the first real value is a
     * baseline, not a new call. A panel's `revision` increments on every
     * successful tool call; only a newer revision acts:
     * - `show`: open the panel tab if this session has none yet, and leave an
     *   already-open tab (or a floating one) alone so a content update does
     *   not take focus.
     * - `hide`: close this session's panel tabs.
     * A baseline never opens a tab, so a restored layout or a user's manual
     * close is respected; it does close a stale tab when the model has hidden
     * the panel.
     */
    function watchAutoShow(sidebar, sessions) {
      let stopMounted
      let stopList
      let stopFace
      let currentSession
      let currentBinding
      let face
      let hydrated
      let lastRevision

      const detachFace = () => {
        if (stopFace !== undefined) {
          stopFace()
          stopFace = undefined
        }
        face = undefined
        currentBinding = undefined
        hydrated = false
        lastRevision = 0
      }
      const closePanelTabs = (sessionId) => {
        for (const tab of sidebar.openTabs.getSnapshot()) {
          if (tab.sessionId === sessionId && tab.kind === KIND) sidebar.closeIn(sessionId, tab.tabId)
        }
      }
      const hasPanelTab = (sessionId) => sidebar.openTabs.getSnapshot()
        .some(tab => tab.sessionId === sessionId && tab.kind === KIND)
      const wideEnough = () => (
        typeof matchMedia === 'function' ? matchMedia('(width > 768px)').matches : true
      )
      const readView = (value) => (
        value !== null && typeof value === 'object' && typeof value.visible === 'boolean'
          && typeof value.revision === 'number' && Array.isArray(value.blocks)
          ? value
          : undefined
      )
      const baseline = (view) => {
        if (view.visible !== true) closePanelTabs(currentSession)
      }
      const onFace = () => {
        const next = readView(face.getSnapshot())
        if (next === undefined) return
        if (!hydrated) {
          hydrated = true
          lastRevision = next.revision
          baseline(next)
          return
        }
        if (next.revision <= lastRevision) return
        lastRevision = next.revision
        if (next.visible !== true) {
          closePanelTabs(currentSession)
        } else if (wideEnough() && !hasPanelTab(currentSession)) {
          // A new show with no panel tab: this is the model asking to render.
          sidebar.openTabIn(currentSession, KIND)
        }
      }
      const attach = () => {
        if (currentSession === undefined) return
        const binding = sessions.binding(currentSession)
        if (binding === undefined || binding === currentBinding) return
        detachFace()
        currentBinding = binding
        face = binding.session.projections.faceOf(PROJECTION_KEY)
        stopFace = face.subscribe(onFace)
        const initial = readView(face.getSnapshot())
        if (initial !== undefined) {
          hydrated = true
          lastRevision = initial.revision
          baseline(initial)
        }
      }
      const observeSession = () => {
        const sessionId = sidebar.mounted.getSnapshot()
        if (sessionId !== currentSession) {
          detachFace()
          currentSession = sessionId
        }
        attach()
      }
      stopMounted = sidebar.mounted.subscribe(observeSession)
      // A retained Session can replace its Client binding while it stays on
      // screen; a list change is the signal to attach to the new generation.
      stopList = sessions.list.subscribe(observeSession)
      observeSession()
      return () => {
        stopMounted()
        stopList()
        detachFace()
      }
    }

    function apply(ctx) {
      // Resolve the locale lazily so a late locale activation still localizes
      // the tab type and guide entry; the dictionaries register once it exists.
      const t = (key, params) => {
        const locale = ctx.get('locale')
        return locale !== undefined && typeof locale.bind === 'function'
          ? locale.bind(NS)(key, params)
          : fallbackTranslate(key, params)
      }
      ctx.inject(['locale'], (scope) => {
        scope.effect(() => scope.locale.register(NS, dictionaries), 'agent-panel: dictionaries')
      })

      // Wait for the right Sidebar services rather than assuming their load order.
      ctx.inject(['sidebarRightTabs', 'sidebarRight', 'sessions'], (scope) => {
        const tabs = scope.get('sidebarRightTabs')
        const sidebar = scope.get('sidebarRight')
        const sessions = scope.get('sessions')
        if (tabs === undefined || sidebar === undefined || sessions === undefined) return

        scope.effect(() => tabs.register({
          id: TAB_ID,
          kind: KIND,
          priority: 'extension',
          title: () => t('tabTitle'),
          guide: [{
            id: KIND,
            order: 60,
            title: () => t('tabTitle'),
            description: () => t('guideDescription'),
            icon: PanelGlyph,
          }],
        }), 'agent-panel: right-Sidebar tab type')

        scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
          locale: NS,
        }, AgentPanelBody))

        scope.effect(() => watchAutoShow(sidebar, sessions), 'agent-panel: auto show')
      })
    }

    return {
      name: PACKAGE,
      inject: ['slots'],
      apply,
    }
  },
})
