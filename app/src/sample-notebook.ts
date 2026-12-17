import { rankRecords, searchScore } from './search-ranking';
import { templateBlocks } from '../server/groups.mjs';
import { formatSampleTitle, sampleGroupPrefix } from '../server/sample-title.mjs';
import { mountFurnaceRamp, type RampCopy } from './furnace-ramp';
import { scientificBlocks } from '../server/scientific-blocks.mjs';
import { mountReagentGrid } from './reagent-grid';
import { mountSampleDelete } from './sample-delete';
import { mountRecordPrint, sampleAttachmentLink } from './sample-print';
import './styles/sample-notebook.css';

type BlockType = keyof typeof scientificBlocks;
type Block = { tag?: string; lin?: string; label_date?: string; portionUid?: string; id?: string; type: BlockType; value?: string; name?: string; extension?: string; downloadName?: string; rows?: Record<string, unknown>[]; batchScale?: number };
type Sample = {
  delete_at: string | null;
  portions?: { uid: string; name: string; tag?: string; lin?: string; label_date?: string }[];
  uid: string; code: string; title: string; tag: string; lin: string; author: string;
  label_date: string; updated_at: string; parent_uid: string | null; parent_title?: string; group_key: string | null;
  document_changed_externally?: boolean;
  blocks: Block[];
};

const api = '/api/samples';
class SampleRequestError extends Error {
  constructor(readonly code?: string) {
    super('Sample request failed');
  }
}
const read = async (url: string, options: RequestInit = {}) => {
  const response = await fetch(url, { cache: 'no-store', ...options });
  if (!response.headers.get('Content-Type')?.includes('application/json')) throw new SampleRequestError();
  const result = await response.json();
  if (!response.ok) throw new SampleRequestError(result.error);
  return result;
};
const recordUrl = (base: string, uid: string) => `${base}?id=${encodeURIComponent(uid)}`;
const link = (base: string, uid: string, title: string) => {
  const element = document.createElement('a');
  element.href = recordUrl(base, uid);
  element.textContent = title;
  return element;
};
const localDate = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
};

export function mountSampleNotebook() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-note-delete]');
  if (!dialog || dialog.dataset.mounted) return;
  dialog.dataset.mounted = 'true';
  const deletion = mountSampleDelete(dialog, api);
  const actionsTemplate = document.querySelector<HTMLTemplateElement>('[data-note-actions]')!;
  type Action = 'move' | 'ungroup' | 'archive' | 'restore';
  const makeActions = (copy: Record<string, string>, sample: Sample, open: (action: Action) => void, remove: () => void) => {
    const actions = actionsTemplate.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const trigger = actions.querySelector<HTMLButtonElement>('.sample-delete-trigger')!;
    const popover = actions.querySelector<HTMLElement>('[popover]')!;
    trigger.popoverTargetElement = popover;
    const deletionButton = popover.querySelector('button')!;
    deletionButton.hidden = Boolean(sample.delete_at);
    const choices: Action[] = sample.delete_at ? ['restore'] : ['move', 'ungroup', 'archive'];
    for (const action of choices) {
      if (action === 'ungroup' && !sample.group_key) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button';
      button.dataset.sampleCommand = action;
      button.textContent = copy[action];
      button.onclick = () => {
        popover.hidePopover();
        trigger.focus();
        open(action);
      };
      popover.insertBefore(button, deletionButton);
    }
    deletionButton.addEventListener('click', () => {
      popover.hidePopover();
      trigger.focus();
      remove();
    });
    return actions;
  };
  const listing = document.querySelector<HTMLElement>('[data-note-list]');
  if (listing) {
    const group = listing.dataset.group || new URLSearchParams(location.search).get('group');
    if (group) {
      listing.dataset.group = group;
      listing.querySelector<HTMLAnchorElement>('header a')!.href = listing.dataset.recordUrl + '?group=' + encodeURIComponent(group);
    }
    const results = listing.querySelector('[data-note-results]')!;
    const filter = listing.querySelector<HTMLInputElement>('[data-note-search]')!;
    const status = listing.querySelector<HTMLElement>('[data-note-list-state]')!;
    const copy = JSON.parse(listing.dataset.copy!);
    const base = listing.dataset.recordUrl!;
    const view = listing.querySelector<HTMLSelectElement>('[data-archive-view]')!;
    const modal = listing.querySelector<HTMLDialogElement>('[data-sample-action]')!;
    const destination = modal.querySelector('select')!;
    const error = modal.querySelector<HTMLElement>('[role=alert]')!;
    const submit = modal.querySelector<HTMLButtonElement>('[type=submit]')!;
    const cancel = modal.querySelector<HTMLButtonElement>('[data-action-cancel]')!;
    cancel.onclick = () => modal.close();
    modal.oncancel = event => { if (cancel.disabled) event.preventDefault(); };
    let samples: (Sample & { group_name: string })[] = [];
    let generation = 0;
    const refresh = async () => {
      const request = ++generation;
      const archived = view.value === 'archived';
      results.replaceChildren();
      samples = [];
      listing.querySelector<HTMLElement>('[data-expiry]')!.hidden = !archived;
      const response = await read(archived ? api + '?archived=1' : api);
      if (request !== generation) return;
      samples = response.samples;
      render();
    };
    let actionRequest = 0;
    const openAction = async (sample: Sample, action: Action) => {
      const move = action === 'move';
      modal.querySelector('h2')!.textContent = copy[action];
      modal.querySelector('strong')!.textContent = sample.title;
      modal.querySelector('[data-action-hint]')!.textContent = copy[action + 'Hint'] ?? '';
      destination.parentElement!.hidden = !move;
      destination.replaceChildren();
      error.hidden = true;
      submit.disabled = move;
      const request = ++actionRequest;
      modal.showModal();
      if (move) {
        try {
          const { groups } = await read('/api/groups');
          if (!modal.open || actionRequest !== request) return;
          for (const group of groups) {
            if (group.key !== sample.group_key) destination.add(new Option(group.name + ' · ' + group.key.toUpperCase(), group.key));
          }
          submit.disabled = !destination.length;
          if (!destination.length) {
            error.textContent = copy.noGroups;
            error.hidden = false;
          }
        } catch {
          if (!modal.open || actionRequest !== request) return;
          error.textContent = copy.loadFailed;
          error.hidden = false;
        }
      }
      modal.querySelector('form')!.onsubmit = async event => {
        event.preventDefault();
        if (submit.disabled) return;
        submit.disabled = cancel.disabled = true;
        try {
          await read(api + '/' + sample.uid, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updated_at: sample.updated_at, action: action === 'ungroup' ? 'move' : action,
              group_key: move ? destination.value : null }),
          });
          modal.close();
          await refresh();
          filter.focus();
        } catch (cause) {
          const messages: Record<string, string> = { 'has-variations': copy.hasVariants, 'group-template': copy.incompatible,
            'sample-document-conflict': copy.documentConflict, 'stale-sample': copy.staleSample };
          const feedback = modal.open ? error : status;
          feedback.textContent = modal.open ? messages[cause instanceof SampleRequestError ? cause.code ?? '' : ''] ?? copy.actionFailed : copy.loadFailed;
          feedback.hidden = false;
        } finally {
          submit.disabled = cancel.disabled = false;
        }
      };
    };
    type SortKey = 'group_name' | 'title' | 'tag' | 'lin' | 'author' | 'label_date';
    const collator = new Intl.Collator(document.documentElement.lang, { numeric: true, sensitivity: 'base' });
    let sortKey: SortKey | undefined;
    let direction = 1;
    const render = () => {
      const query = filter.value.trim().toLocaleLowerCase();
      const entries = samples.filter(sample => !listing.dataset.group || sample.group_key === listing.dataset.group)
        .flatMap(sample => [
          sample,
          ...(sample.portions ?? []).map(part => ({
            ...sample, uid: part.uid, title: sample.title + ' · ' + part.name,
            tag: part.tag ?? sample.tag, lin: part.lin ?? sample.lin,
            label_date: part.label_date ?? sample.label_date, portions: undefined,
          })),
        ]);
      const items = rankRecords(entries, query, item =>
        searchScore(query, [item.title, item.group_name, item.code, item.tag, item.lin, item.author, item.label_date], item.uid));
      if (sortKey) {
        const key = sortKey;
        items.sort((a, b) => {
          const left = a[key].trim();
          const right = b[key].trim();
          if (!left || !right) return Number(!left) - Number(!right);
          return direction * collator.compare(left, right);
        });
      }
      results.replaceChildren(...items.map(sample => {
        const row = document.createElement('tr');
        const isPortion = sample.portions === undefined;
        if (isPortion) row.className = 'portion-row';
        const recordLink = link(base, sample.uid, sample.title);
        row.insertCell().append(sample.delete_at ? sample.title : recordLink);
        row.insertCell().textContent = sample.group_name || copy.noGroup;
        for (const key of ['tag', 'lin'] as const) {
          const cell = row.insertCell();
          if (sample[key]) {
            const badge = document.createElement('span');
            badge.className = 'sample-' + key;
            badge.textContent = sample[key];
            cell.append(badge);
          }
          cell.className = 'sample-identifier';
        }
        const author = row.insertCell();
        author.textContent = sample.author;
        const date = row.insertCell();
        date.textContent = sample.label_date;
        date.className = 'sample-identifier';
        const id = row.insertCell();
        id.textContent = sample.uid;
        id.className = 'sample-identifier';
        if (sample.delete_at) {
          row.insertCell().textContent = new Date(sample.delete_at).toLocaleString(document.documentElement.lang);
        }
        const actions = row.insertCell();
        if (!isPortion) actions.append(makeActions(copy, sample, action => void openAction(sample, action), () => deletion.open(sample, () => {
          samples.splice(samples.indexOf(sample), 1);
          render();
          status.textContent = deletion.deleted;
          status.hidden = false;
          filter.focus();
        })));
        return row;
      }));
      status.textContent = copy.empty;
      status.hidden = items.length > 0;
    };
    for (const button of listing.querySelectorAll<HTMLButtonElement>('[data-sample-sort]')) {
      button.onclick = () => {
        const key = button.dataset.sampleSort as SortKey;
        direction = key === sortKey ? -direction : 1;
        sortKey = key;
        listing.querySelector('th[aria-sort]')?.removeAttribute('aria-sort');
        button.closest('th')!.setAttribute('aria-sort', direction === 1 ? 'ascending' : 'descending');
        render();
      };
    }
    filter.addEventListener('input', render);
    view.onchange = () => void refresh().catch(() => {
      status.textContent = copy.loadFailed;
      status.hidden = false;
    });
    void refresh().then(() => {
      listing.hidden = false;
      document.querySelector('[data-sample-fixture]')?.setAttribute('hidden', '');
    }).catch(() => {
      void read('/api/auth/status').then(({ user }) => {
        if (!user) return;
        listing.hidden = false;
        status.textContent = copy.loadFailed;
        status.hidden = false;
      }).catch(() => {});
    });
  }

  const editorHost = document.querySelector<HTMLElement>('[data-template-editor]');
  const params = new URLSearchParams(location.search);
  if (editorHost) {
    if (!params.has('new')) return;
    document.querySelector<HTMLElement>('[data-library]')!.hidden = true;
    editorHost.hidden = false;
  }
  const room = document.querySelector<HTMLElement>('[data-sample-note]');
  if (!room) return;
  const form = room.querySelector<HTMLFormElement>('[data-note-form]')!;
  const reader = room.querySelector<HTMLElement>('[data-note-reader]')!;
  const byline = document.querySelector<HTMLElement>('[data-record-byline]')!;
  const edit = document.querySelector<HTMLButtonElement>('[data-edit-record]')!;
  const blocks = room.querySelector<HTMLElement>('[data-note-blocks]')!;
  const status = room.querySelector<HTMLElement>('[data-note-status]')!;
  const print = document.querySelector<HTMLElement>('[data-note-print]')!;
  const hint = room.querySelector<HTMLElement>('[data-note-print-hint]')!;
  const picker = document.querySelector<HTMLElement>('[data-portion-picker]')!;
  const target = picker.querySelector('select')!;
  const preview = print.querySelector<HTMLElement>('[data-label-workspace]')!;
  const attachmentInput = room.querySelector<HTMLInputElement>('[data-note-attachment]')!;
  const blockActions = room.querySelector<HTMLTemplateElement>('[data-note-block-actions]')!;
  const imageInput = room.querySelector<HTMLInputElement>('[data-note-image]')!;
  const template = room.querySelector<HTMLTemplateElement>('[data-note-calculator]')!;
  const emptyMenu = room.querySelector<HTMLElement>('[data-note-empty-menu]')!;
  let dragged: HTMLElement[] = [];
  const dropMarker = document.createElement('div');
  dropMarker.className = 'note-block-drop-marker';
  dropMarker.setAttribute('aria-hidden', 'true');
  const transparentDragImage = document.createElement('canvas');
  transparentDragImage.width = transparentDragImage.height = 1;
  transparentDragImage.className = 'note-block-drag-cursor';
  transparentDragImage.setAttribute('aria-hidden', 'true');
  let destination: { frame: HTMLElement; before: boolean } | undefined;

  let importAfter: HTMLElement | undefined;
  const copy: Record<string, string> = JSON.parse(room.dataset.copy!);
  const fixtures: Sample[] | undefined = JSON.parse(room.closest<HTMLElement>('[data-batches]')?.dataset.batches ?? 'null');
  const base = fixtures ? location.pathname : room.dataset.recordUrl!;
  const parent = room.querySelector<HTMLElement>('[data-note-parent]')!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  let sample: Sample | undefined;
  const titleInput = field('title');
  const selectedGroup = () => sample?.group_key ?? new URLSearchParams(location.search).get('group');
  titleInput.placeholder = `${sampleGroupPrefix(selectedGroup())}-YYYY-ZZZ-000`;
  titleInput.addEventListener('blur', () => {
    if (!editorHost && titleInput.value && titleInput.value !== sample?.title) {
      titleInput.value = formatSampleTitle(titleInput.value, selectedGroup());
    }
  });
  const editors = new Map<HTMLElement, { read: () => Block; destroy?: () => void; redraw?: () => void }>();
  let busy = false;
  let unsaved = false;
  const setUnsaved = () => {
    if (form.hidden || unsaved) return;
    unsaved = true;
    hint.hidden = Boolean(editorHost);
    picker.hidden = print.hidden = true;
  };

  const chosen = new Set<HTMLElement>();
  let anchor: HTMLElement | undefined;
  const undo: Block[][] = [];
  const redo: Block[][] = [];
  const ordered = () => Array.from(blocks.querySelectorAll<HTMLElement>(':scope > .note-block'));
  const readBlocks = () => ordered().map(frame => editors.get(frame)!.read());
  const selectionFor = (frame: HTMLElement) => chosen.has(frame) ? ordered().filter(item => chosen.has(item)) : [frame];
  const updateSelection = () => {
    for (const frame of ordered()) frame.toggleAttribute('data-selected', chosen.has(frame));
  };
  const clearSelection = () => {
    chosen.clear();
    anchor = undefined;
    updateSelection();
  };
  const checkpoint = () => {
    undo.push(readBlocks());
    if (undo.length > 25) undo.shift();
    redo.length = 0;
  };
  const discard = (frame: HTMLElement) => {
    editors.get(frame)?.destroy?.();
    editors.delete(frame);
    chosen.delete(frame);
    if (anchor === frame) anchor = undefined;
    frame.remove();
  };
  const restore = (previous: Block[][], next: Block[][]) => {
    const snapshot = previous.at(-1);
    if (!snapshot) return;
    const current = readBlocks();
    const byId = new Map(current.map(block => [block.id, block]));
    const old = new Map(ordered().map((frame, index) => [current[index].id, frame]));
    const restored = snapshot.map(block => {
      const existing = byId.get(block.id);
      return existing && existing.type !== block.type ? { ...block, value: existing.value } : block;
    });
    if (restored.some(block => scientificBlocks[block.type].editor === 'input' && /[\r\n]/.test(block.value ?? ''))) {
      status.textContent = copy.failed;
      return;
    }
    previous.pop();
    next.push(current);
    for (const block of restored) {
      const frame = old.get(block.id);
      old.delete(block.id);
      if (frame && editors.get(frame)!.read().type === block.type) blocks.append(frame);
      else {
        if (frame) discard(frame);
        add(block);
      }
    }
    for (const frame of old.values()) discard(frame);
    emptyMenu.hidden = blocks.childElementCount > 0;
    clearSelection();
    setUnsaved();
    (blocks.querySelector<HTMLElement>('.note-block-handle') ?? emptyMenu.querySelector('button'))?.focus();
  };

  const finishDrag = () => {
    dragged.forEach(item => item.classList.remove('note-block-dragging'));
    dragged = [];
    destination = undefined;
    dropMarker.remove();
    transparentDragImage.remove();
  };
  const placeDragged = (event: DragEvent) => {
    if (!destination || !dragged.length) return;
    event.preventDefault();
    checkpoint();
    const { frame, before } = destination;
    if (before) frame.before(...dragged);
    else frame.after(...dragged);
    finishDrag();
    setUnsaved();
  };
  dropMarker.addEventListener('dragover', event => event.preventDefault());
  dropMarker.addEventListener('drop', placeDragged);

  const makeMenu = (after?: HTMLElement) => {
    const actions = blockActions.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const handle = actions.querySelector<HTMLButtonElement>('button')!;
    const popover = actions.querySelector<HTMLElement>('[popover]')!;
    handle.popoverTargetElement = popover;
    if (!after) {
      handle.draggable = false;
      handle.setAttribute('aria-label', emptyMenu.dataset.label!);
      handle.title = emptyMenu.dataset.label!;
      popover.querySelector<HTMLElement>('[data-note-existing-actions]')!.hidden = true;
    }
    for (const button of popover.querySelectorAll<HTMLButtonElement>('[data-add-block]')) {
      button.addEventListener('click', () => {
        popover.hidePopover();
        checkpoint();
        add({ type: button.dataset.addBlock as BlockType }, true, after);
      });
    }
    for (const [selector, input] of [['[data-import-image]', imageInput], ['[data-import-attachment]', attachmentInput]] as const) {
      popover.querySelector(selector)!.addEventListener('click', () => {
        popover.hidePopover();
        handle.focus();
        importAfter = after;
        input.click();
      });
    }
    const search = popover.querySelector<HTMLInputElement>('[data-block-search]')!;
    const items = [...popover.querySelectorAll<HTMLButtonElement>('button')];
    const filter = () => {
      const query = search.value.trim().toLocaleLowerCase();
      for (const button of items) button.hidden = !button.textContent?.toLocaleLowerCase().includes(query);
      const transform = popover.querySelector<HTMLDetailsElement>('details')!;
      if (query && !transform.hidden) transform.open = true;
    };
    search.addEventListener('input', filter);
    popover.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const controls = [search, ...items].filter(item => !item.disabled && item.getClientRects().length);
      const index = controls.indexOf(document.activeElement as HTMLButtonElement);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      event.preventDefault();
      controls[(index + delta + controls.length) % controls.length]?.focus();
    });
    const undoButton = popover.querySelector<HTMLButtonElement>('[data-block-action="undo"]')!;
    const redoButton = popover.querySelector<HTMLButtonElement>('[data-block-action="redo"]')!;
    undoButton.addEventListener('click', () => { popover.hidePopover(); restore(undo, redo); });
    redoButton.addEventListener('click', () => { popover.hidePopover(); restore(redo, undo); });
    popover.addEventListener('beforetoggle', event => {
      if ((event as ToggleEvent).newState !== 'open') return;
      search.value = '';
      filter();
      undoButton.disabled = !undo.length;
      redoButton.disabled = !redo.length;
    });
    return { actions, handle, popover };
  };

  const add = (block: Block, focus = false, after?: HTMLElement) => {
    const frame = document.createElement('div');
    frame.className = 'note-block';
    frame.dataset.blockKind = block.type;
    const { actions, handle, popover } = makeMenu(frame);
    const button = (action: string) => popover.querySelector<HTMLButtonElement>(`[data-block-action="${action}"]`)!;
    const transform = popover.querySelector<HTMLDetailsElement>('[data-block-transform]')!;
    const invoke = (action: string, operation: () => void) => button(action).addEventListener('click', () => {
      popover.hidePopover();
      operation();
    });
    const toggleSelection = (range: boolean) => {
      if (range && anchor?.parentElement === blocks) {
        const frames = ordered();
        const ends = [frames.indexOf(anchor), frames.indexOf(frame)].sort((a, b) => a - b);
        frames.slice(ends[0], ends[1] + 1).forEach(item => chosen.add(item));
      } else {
        if (chosen.has(frame)) chosen.delete(frame);
        else chosen.add(frame);
        anchor = frame;
      }
      updateSelection();
    };
    handle.addEventListener('click', event => {
      if (!event.shiftKey && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      toggleSelection(event.shiftKey);
    });
    popover.addEventListener('beforetoggle', () => {
      const selected = selectionFor(frame);
      const first = selected[0];
      const last = selected.at(-1)!;
      button('up').disabled = button('first').disabled = !first.previousElementSibling;
      button('down').disabled = button('last').disabled = !last.nextElementSibling;
      button('select').setAttribute('aria-pressed', String(chosen.has(frame)));
      const current = editors.get(frame)?.read();
      transform.open = false;
      transform.hidden = !current || selected.length !== 1 || ![...transform.querySelectorAll('button')]
        .some(item => item.dataset.transformTo === current.type);
      if (!transform.hidden && current) {
        for (const target of transform.querySelectorAll<HTMLButtonElement>('button')) {
          const type = target.dataset.transformTo as BlockType;
          target.disabled = type === current.type || (scientificBlocks[type].editor === 'input' && /[\r\n]/.test(current.value ?? ''));
        }
      }
    });
    invoke('select', () => { toggleSelection(false); handle.focus(); });
    const move = (action: string, target: (selected: HTMLElement[]) => Element | null, before: boolean) => {
      invoke(action, () => {
        const selected = selectionFor(frame);
        const relative = target(selected);
        if (!relative || selected.includes(relative as HTMLElement)) return;
        checkpoint();
        if (before) relative.before(...selected);
        else relative.after(...selected);
        handle.focus();
        setUnsaved();
      });
    };
    move('up', selected => selected[0].previousElementSibling, true);
    move('down', selected => selected.at(-1)!.nextElementSibling, false);
    move('first', () => blocks.firstElementChild, true);
    move('last', () => blocks.lastElementChild, false);
    invoke('duplicate', () => {
      const selected = selectionFor(frame);
      checkpoint();
      for (const item of selected) add({ ...editors.get(item)!.read(), id: undefined }, true, item);
    });
    invoke('remove', () => {
      const selected = selectionFor(frame);
      const neighbor = selected.at(-1)!.nextElementSibling ?? selected[0].previousElementSibling;
      checkpoint();
      selected.forEach(discard);
      emptyMenu.hidden = blocks.childElementCount > 0;
      (neighbor?.querySelector<HTMLElement>('.note-block-handle') ?? emptyMenu.querySelector('button'))?.focus();
      setUnsaved();
    });
    for (const target of transform.querySelectorAll<HTMLButtonElement>('button')) {
      target.addEventListener('click', () => {
        const type = target.dataset.transformTo as BlockType;
        const current = editors.get(frame)!.read();
        checkpoint();
        popover.hidePopover();
        add({ ...current, type }, true, frame);
        discard(frame);
      });
    }
    handle.addEventListener('dragstart', event => {
      if (!event.dataTransfer) return;
      dragged = selectionFor(frame);
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-mysample-block', '');
      document.body.append(transparentDragImage);
      event.dataTransfer.setDragImage(transparentDragImage, 0, 0);
      dragged.forEach(item => item.classList.add('note-block-dragging'));
    });
    handle.addEventListener('dragend', finishDrag);
    frame.addEventListener('dragover', event => {
      if (!dragged.length || dragged.includes(frame)) return;
      event.preventDefault();
      const bounds = frame.getBoundingClientRect();
      const before = event.clientY <= bounds.top + bounds.height / 2;
      if (destination?.frame === frame && destination.before === before) return;
      destination = { frame, before };
      if (before) frame.before(dropMarker);
      else frame.after(dropMarker);
    });
    frame.addEventListener('drop', event => {
      if (destination?.frame === frame) placeDragged(event);
    });
    frame.append(actions);
    if (after?.parentElement === blocks) after.after(frame);
    else blocks.append(frame);
    emptyMenu.hidden = true;
    if (block.type === 'calculation') {
      const grid = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
      frame.append(grid);
      const scale = grid.querySelector<HTMLInputElement>('[data-batch-scale]')!;
      scale.value = String(block.batchScale ?? 1);
      const table = mountReagentGrid(grid.querySelector<HTMLElement>('[data-reagent-grid]')!, block.rows);
      if (focus) scale.focus();
      let ready = false;
      table?.on('tableBuilt', () => { ready = true; });
      table?.on('dataChanged', setUnsaved);
      table?.on('cellEdited', setUnsaved);
      editors.set(frame, {
        read: () => ({ type: 'calculation', batchScale: scale.valueAsNumber, rows: (ready ? table?.getData() : block.rows) ?? [] }),
        destroy: () => table?.destroy(),
        redraw: () => table?.redraw(true),
      });
    } else if (block.type === 'furnaceRamp') {
      const ramp = document.createElement('section');
      ramp.className = 'panel panel-body stack';
      const heading = document.createElement('input');
      heading.className = 'sample-block-title';
      heading.value = block.title ?? copy.furnaceRamp;
      heading.setAttribute('aria-label', copy.furnaceRamp);
      heading.addEventListener('input', setUnsaved);
      const header = document.createElement('div');
      header.className = 'ramp-editor-header';
      const body = document.createElement('div');
      body.className = 'stack';
      const toggle = document.createElement('button');
      header.append(heading, toggle);
      ramp.append(header, body);
      frame.append(ramp);
      const readRamp = mountFurnaceRamp(body, copy as RampCopy, block.value, setUnsaved, toggle);
      editors.set(frame, { read: () => ({ type: 'furnaceRamp', title: heading.value.trim() || copy.furnaceRamp, value: readRamp() }) });
      if (focus) ramp.querySelector('input')?.focus();
    } else if (block.type === 'image') {
      const image = document.createElement('img');
      image.src = block.value ?? '';
      image.alt = copy.image;
      frame.append(image);
      editors.set(frame, { read: () => block });
    } else if (block.type === 'opaqueMdx') {
      const source = document.createElement('pre');
      source.textContent = block.value ?? '';
      frame.append(source);
      editors.set(frame, { read: () => block });
    } else if (block.type === 'attachment') {
      const label = document.createElement('label');
      const name = document.createElement('input');
      name.required = true;
      name.maxLength = 200;
      name.value = block.name ?? '';
      label.append(copy.fileName, name);
      if (block.extension) {
        const extension = document.createElement('small');
        extension.textContent = block.extension;
        label.append(extension);
      }
      frame.append(label, sampleAttachmentLink(block.downloadName ?? `${block.name}${block.extension ?? ''}`, block.value ?? ''));
      editors.set(frame, { read: () => ({ ...block, name: name.value }) });
      if (focus) name.focus();
    } else {
      const control = document.createElement(scientificBlocks[block.type].editor === 'input' ? 'input' : 'textarea');
      control.className = `note-block-${block.type}`;
      control.setAttribute('aria-label', copy[block.type]);
      control.placeholder = copy[block.type];
      control.value = block.value ?? '';
      if (block.type === 'portion') {
        control.required = true;
        control.maxLength = 40;
        const label = document.createElement('label');
        label.append(copy.portion, control);
        const hint = document.createElement('small');
        hint.dataset.portionHint = '';
        hint.textContent = block.id ? block.portionUid ?? copy.portionHint : copy.portionHint;
        label.append(hint);
        const section = document.createElement('section');
        section.className = 'sample-portion stack';
        const fields = document.createElement('div');
        fields.className = 'fields sample-portion-fields';
        const inputs = (['tag', 'lin', 'label_date'] as const).map(key => {
          const wrapper = document.createElement('label');
          const input = document.createElement('input');
          input.type = key === 'label_date' ? 'date' : 'text';
          input.maxLength = 120;
          input.required = key === 'label_date';
          input.value = block[key] ?? field(key).value;
          wrapper.append(field(key).labels![0].firstChild!.textContent!, input);
          fields.append(wrapper);
          return input;
        });
        section.append(label, fields);
        frame.append(section);
        editors.set(frame, { read: () => ({
          type: 'portion', value: control.value, tag: inputs[0].value,
          lin: inputs[1].value, label_date: inputs[2].value,
        }) });
      } else {
        control.maxLength = 50000;
        frame.append(control);
        if (control instanceof HTMLTextAreaElement) control.rows = block.type === 'text' ? 3 : 4;
        editors.set(frame, { read: () => ({ type: block.type, value: control.value }) });
      }
      if (focus) control.focus();
    }
    const editor = editors.get(frame)!;
    const id = block.id ?? crypto.randomUUID();
    editors.set(frame, { ...editor, read: () => ({ ...editor.read(), id }) });
    if (focus) setUnsaved();
  };
  const show = (record: Sample) => {
    sample = record;
    titleInput.placeholder = `${sampleGroupPrefix(record.group_key)}-YYYY-ZZZ-000`;
    const code = room.querySelector<HTMLElement>('[data-note-code]')!;
    code.querySelector('strong')!.textContent = '';
    code.hidden = true;
    document.querySelector('.page-title h1')!.textContent = record.title;
    for (const name of ['title', 'tag', 'lin', 'author', 'label_date'] as const) field(name).value = record[name];
    const parentLink = parent.querySelector('a')!;
    parent.hidden = !record.parent_uid;
    if (record.parent_uid) {
      parentLink.href = recordUrl(base, record.parent_uid);
      parentLink.textContent = record.parent_title ?? copy.source;
    }
    printRecord.disabled = false;
    const original = document.querySelector<HTMLAnchorElement>('[data-original-id]')!;
    original.parentElement!.id = record.uid;
    original.href = recordUrl(base, record.uid);
    original.querySelector('code')!.textContent = record.uid;
    original.hidden = false;
    const metadata = document.querySelector<HTMLElement>('[data-record-meta]')!;
    for (const [key, value] of Object.entries({ tag: record.tag, lin: record.lin, date: record.label_date })) {
      const item = metadata.querySelector<HTMLElement>(`[data-record-${key}]`)!;
      item.textContent = value;
      item.parentElement!.hidden = !value;
    }
    metadata.hidden = false;
    byline.textContent = record.author;
    byline.hidden = !record.author;
    form.hidden = true;
    reader.replaceChildren(buildReadView());
    reader.hidden = false;
    edit.hidden = false;
    edit.textContent = edit.dataset.editLabel!;
    edit.disabled = Boolean(record.document_changed_externally);
    if (record.document_changed_externally) status.textContent = copy.documentConflict;
    const portions = record.blocks.filter(block => block.type === 'portion' && block.portionUid);
    const savedIds = new Map(portions.map(block => [block.id, block.portionUid]));
    for (const frame of ordered()) {
      const hint = frame.querySelector<HTMLElement>('[data-portion-hint]');
      if (hint) hint.textContent = savedIds.get(editors.get(frame)!.read().id) ?? copy.portionHint;
    }
    const selectedUid = target.value;
    const previous = new Set(Array.from(target.options, option => option.value));
    target.replaceChildren(new Option(copy.original, record.uid));
    for (const portion of portions) {
      target.add(new Option(portion.value + ' · ' + portion.portionUid, portion.portionUid));
    }
    picker.hidden = !portions.length;
    if (previous.size) {
      const added = portions.find(block => !previous.has(block.portionUid!));
      if (added) target.value = added.portionUid!;
      else if (portions.some(part => part.portionUid === selectedUid)) target.value = selectedUid;
    }
    target.onchange = () => {
      const part = portions.find(block => block.portionUid === target.value);
      const detail = part ? {
        ...record, uid: part.portionUid,
        tag: part.tag ?? record.tag, lin: part.lin ?? record.lin,
        label_date: part.label_date ?? record.label_date,
      } : record;
      preview.dispatchEvent(new CustomEvent('sample-label-change', { detail }));
    };
    target.dispatchEvent(new Event('change'));
    unsaved = false;
    hint.hidden = true;
    print.hidden = false;
  };

  const bindings = new AbortController();
  const followPortion = (uid: string) => {
    const section = document.getElementById(uid);
    if (!section || !reader.contains(section) || !section.matches('.sample-portion')) return;
    target.value = uid;
    target.dispatchEvent(new Event('change'));
    section.dataset.current = 'true';
    section.scrollIntoView({ block: 'start' });
  };
  const printRecord = document.querySelector<HTMLButtonElement>('[data-print-record]')!;
  const buildReadView = mountRecordPrint(printRecord, form, field, () => {
    if (form.hidden && sample) return sample.blocks;
    return readBlocks();
  }, template, copy, bindings.signal, () => sample?.uid ?? '');
  edit.addEventListener('click', () => {
    if (busy) return;
    if (!form.hidden) {
      form.requestSubmit();
      return;
    }
    printRecord.disabled = true;
    reader.hidden = true;
    form.hidden = false;
    edit.textContent = edit.dataset.saveLabel!;
    editors.forEach(editor => editor.redraw?.());
    field('title').focus();
  });
  const beforeSwap = () => {
    finishDrag();
    bindings.abort();
    editors.forEach(editor => editor.destroy?.());
  };
  document.addEventListener('astro:before-swap', beforeSwap, { once: true });

  void (async () => {
    if (editorHost) {
      editorHost.querySelector('h1')!.textContent = copy.createTemplate;
      titleInput.labels![0].firstChild!.textContent = copy.templateName;
      titleInput.placeholder = copy.templateName;
      for (const key of ['author', 'label_date']) {
        field(key).disabled = true;
        field(key).labels![0].hidden = true;
      }
      printRecord.hidden = hint.hidden = true;
      form.hidden = edit.hidden = false;
      edit.textContent = edit.dataset.saveLabel!;
      add({ type: 'text' });
      titleInput.focus();
      return;
    }
    const uid = params.get('id') || fixtures?.[0].uid;
    if (uid) {
      const demo = fixtures?.find(item => item.uid === uid || item.blocks.some(block => block.portionUid === uid));
      const { sample: record } = fixtures ? { sample: demo ?? fixtures[0] } : await read(`${api}/${encodeURIComponent(uid)}`, { signal: bindings.signal });
      form.hidden = false;
      for (const key of ['tag', 'lin', 'label_date'] as const) field(key).value = record[key];
      record.blocks.forEach((block: Block) => add(block));
      emptyMenu.hidden = blocks.childElementCount > 0;
      show(record);
      if (uid !== record.uid) followPortion(uid);
    } else {
      const { user } = await read('/api/auth/status', { signal: bindings.signal });
      if (!user) throw new Error('Authentication required');
      const groupKey = selectedGroup();
      let templateId = params.get('template');
      let initial: Block[] = [];
      if (groupKey) {
        const { groups } = await read('/api/groups', { signal: bindings.signal });
        const group = groups.find((item: { key: string }) => item.key === groupKey);
        if (!group) throw new Error('Unknown group');
        if (group.template_id || group.template) templateId = group.template_id;
        initial = templateBlocks(group.template) as Block[];
        titleInput.value = sampleGroupPrefix(groupKey) + '-';
      }
      if (templateId) {
        const { template } = await read('/api/templates?id=' + encodeURIComponent(templateId), { signal: bindings.signal });
        initial = template.blocks;
        field('tag').value = template.tag;
        field('lin').value = template.lin;
      }
      field('author').value = user.authorName || user.username;
      field('label_date').value = localDate();
      form.hidden = false;
      edit.textContent = edit.dataset.saveLabel!;
      edit.hidden = false;
      if (initial.length) initial.forEach(block => add(block));
      else add({ type: 'text' });
    }
  })().catch(() => { if (!bindings.signal.aborted) status.textContent = copy.loadFailed; });

  form.addEventListener('input', event => {
    if (!(event.target instanceof HTMLElement) || !event.target.matches('[data-block-search]')) setUnsaved();
  });
  form.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      form.requestSubmit();
    }
    if (!blocks.contains(document.activeElement)) return;
    if (event.key === 'Escape') clearSelection();
    if (!(event.target instanceof HTMLElement) || !event.target.matches('.note-block-handle')) return;
    const modifier = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (modifier && key === 'z') {
      event.preventDefault();
      if (event.shiftKey) restore(redo, undo);
      else restore(undo, redo);
    } else if (modifier && key === 'a') {
      event.preventDefault();
      ordered().forEach(frame => chosen.add(frame));
      updateSelection();
    } else if ((modifier && key === 'd') || key === 'delete') {
      event.preventDefault();
      const action = key === 'delete' ? 'remove' : 'duplicate';
      event.target.closest('.note-block')?.querySelector<HTMLButtonElement>(`[data-block-action="${action}"]`)?.click();
    }
  });
  emptyMenu.append(makeMenu().actions);
  imageInput.addEventListener('change', () => {
    const file = imageInput.files?.[0];
    imageInput.value = '';
    const after = importAfter;
    importAfter = undefined;
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2_000_000) {
      status.textContent = copy.failed;
      return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      checkpoint();
      add({ type: 'image', value: String(reader.result) }, false, after);
      setUnsaved();
      status.textContent = '';
    });
    reader.addEventListener('error', () => { status.textContent = copy.failed; });
    reader.readAsDataURL(file);
  });

  attachmentInput.addEventListener('change', () => {
    const file = attachmentInput.files?.[0];
    attachmentInput.value = '';
    const after = importAfter;
    importAfter = undefined;
    if (!file) return;
    if (file.size > 2_000_000) {
      status.textContent = copy.fileLimit;
      return;
    }
    const dot = file.name.lastIndexOf('.');
    const extension = dot > 0 ? file.name.slice(dot) : '';
    const name = (extension ? file.name.slice(0, dot) : file.name).slice(0, 200);
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      const encoded = String(reader.result);
      checkpoint();
      add({ type: 'attachment', name, extension, value: encoded.slice(encoded.indexOf(',') + 1) }, true, after);
      status.textContent = '';
    });
    reader.addEventListener('error', () => { status.textContent = copy.failed; });
    reader.readAsDataURL(file);
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    edit.disabled = true;
    form.inert = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      if (editorHost) {
        const result = await read('/api/templates', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: data.title, tag: data.tag, lin: data.lin, blocks: readBlocks() }),
        });
        unsaved = false;
        location.assign(location.pathname + (params.has('draft') ? '?resume=' + result.id : ''));
        return;
      }
      const response = fixtures && sample ? {
        sample: { ...sample, ...data, blocks: readBlocks().map(block => {
          if (block.type !== 'portion') return block;
          const saved = sample?.blocks.find(previous => previous.id === block.id);
          const portionUid = saved?.portionUid ?? crypto.randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase();
          return { ...block, portionUid };
        }) },
      } : await read(sample ? `${api}/${sample.uid}` : api, {
        method: sample ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, group_key: sample ? sample.group_key : new URLSearchParams(location.search).get('group'), updated_at: sample?.updated_at, blocks: readBlocks() }),
      });
      if (bindings.signal.aborted) return;
      show(response.sample);
      const currentId = new URLSearchParams(location.search).get('id');
      const portionId = currentId && response.sample.blocks.some((block: Block) => block.portionUid === currentId) ? currentId : null;
      history.replaceState(history.state, '', recordUrl(base, portionId ?? response.sample.uid));
      if (portionId) followPortion(portionId);
      status.textContent = copy.saved;
    } catch (error) {
      const code = error instanceof SampleRequestError ? error.code : undefined;
      if (editorHost) status.textContent = copy.templateFailed;
      else if (code === 'sample-document-conflict') status.textContent = copy.documentConflict;
      else if (code === 'stale-sample') status.textContent = copy.staleSample;
      else if (code === 'group-template') status.textContent = copy.groupTemplate;
      else status.textContent = copy.failed;
    } finally {
      busy = false;
      edit.disabled = Boolean(sample?.document_changed_externally);
      form.inert = false;
    }
  });
}
