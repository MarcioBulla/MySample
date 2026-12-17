import { workspaceRequest } from './workspace-request';
type Group = { name: string; key: string; template: string; template_id?: string };

document.addEventListener('astro:page-load', async () => {
  const form = document.querySelector<HTMLFormElement>('[data-group-form]');
  if (!form) return;
  const dialog = form.closest('dialog')!;
  const title = dialog.querySelector('h2')!;
  const createTitle = title.textContent;
  const name = form.querySelector<HTMLInputElement>('[name="name"]')!;
  const key = form.querySelector<HTMLInputElement>('[name="key"]')!;
  const template = form.querySelector('textarea')!;
  const submit = form.querySelector('button[type="submit"]')!;
  const createLabel = submit.textContent;
  const error = form.querySelector('p[role="alert"]')!;
  const select = document.querySelector<HTMLSelectElement>('#new-sample select[name="group"]')!;
  const model = document.querySelector<HTMLSelectElement>('#new-sample select[name="template"]')!;
  const list = document.querySelector<HTMLElement>('[data-group-list]');
  const current = new URLSearchParams(location.search).get('group');
  const picker = form.querySelector<HTMLSelectElement>('[name=template_id]')!;
  const library = document.querySelector<HTMLElement>('[data-library]');
  const catalog = library?.querySelector<HTMLElement>('[data-library-list]');
  const response = await workspaceRequest('/api/groups').catch(() => null);
  if (!form.isConnected) return;
  if (!response?.ok) {
    if (catalog) catalog.textContent = library!.dataset.error!;
    return;
  }
  const { groups, templates }: { groups: Group[]; templates: { id: string; name: string }[] } = await response.json();
  if (catalog && templates.length) catalog.replaceChildren();
  for (const entry of templates) {
    picker.add(new Option(entry.name, entry.id));
    model.add(new Option(entry.name, entry.id));
    if (catalog) {
      const row = document.createElement('div');
      row.className = 'panel-header';
      const heading = document.createElement('h2');
      heading.textContent = entry.name;
      const link = document.createElement('a');
      link.className = 'button';
      link.href = library!.dataset.record + '?template=' + entry.id;
      link.textContent = library!.dataset.use!;
      row.append(heading, link);
      catalog.append(row);
    }
  }
  const draftKey = 'mysample.groupDraft';
  picker.onchange = () => {
    if (picker.value === 'new') {
      sessionStorage.setItem(draftKey, JSON.stringify({ name: name.value, key: key.value, edit: key.readOnly, template: template.value }));
      location.assign(form.dataset.libraryUrl + '?new=1&draft=1');
    }
    template.parentElement!.hidden = Boolean(picker.value) || !template.value;
  };
  const resume = new URLSearchParams(location.search).get('resume');
  const savedDraft = sessionStorage.getItem(draftKey);
  if (library && resume && savedDraft && templates.some(item => item.id === resume)) {
    const draft = JSON.parse(savedDraft);
    name.value = draft.name;
    key.value = draft.key;
    key.readOnly = draft.edit;
    template.value = draft.template;
    picker.value = resume;
    if (draft.edit) {
      title.textContent = form.dataset.edit!;
      submit.textContent = form.dataset.save!;
    }
    sessionStorage.removeItem(draftKey);
    history.replaceState(history.state, '', location.pathname);
    dialog.showModal();
  }
  submit.disabled = false;
  select.length = 1;
  const empty = model.options[0].text;
  const updateModel = () => {
    const active = groups.find(group => group.key === select.value);
    model.disabled = Boolean(active?.template_id || active?.template);
    model.value = active?.template_id || '';
    model.options[0].text = active?.template ? form.dataset.model! : empty;
  };
  select.onchange = updateModel;
  dialog.addEventListener('close', () => {
    form.reset();
    template.parentElement!.hidden = true;
    key.readOnly = false;
    title.textContent = createTitle;
    submit.textContent = createLabel;
    error.hidden = true;
  });
  for (const group of groups) {
    const label = group.name + ' · ' + group.key.toUpperCase();
    select.add(new Option(label, group.key));
    if (group.key === current || location.pathname.endsWith('/groups/test')) {
      if (group.key === (current || 'test')) select.value = group.key;
      if (group.key === current && document.querySelector('[data-note-list]')) {
        document.querySelector('main h1')!.textContent = label;
      }
    }
    if (!list) continue;
    const row = document.createElement('div');
    row.className = 'panel-header';
    const link = document.createElement('a');
    link.href = form.dataset.samples + '?group=' + group.key;
    link.textContent = label;
    const edit = document.createElement('button');
    edit.className = 'button';
    edit.dataset.dialog = 'new-group';
    edit.textContent = form.dataset.edit!;
    edit.onclick = () => {
      key.value = group.key.toUpperCase();
      key.readOnly = true;
      name.value = group.name;
      picker.value = group.template_id || '';
      template.value = group.template;
      template.parentElement!.hidden = !group.template;
      title.textContent = form.dataset.edit!;
      submit.textContent = form.dataset.save!;
    };
    row.append(link, edit);
    list.append(row);
  }
  updateModel();
  if (list) {
    list.hidden = false;
    list.nextElementSibling?.setAttribute('hidden', '');
  }
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    const result = await workspaceRequest('/api/groups', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: key.value.toLowerCase(), name: name.value, template_id: picker.value, template: template.value.trim(), edit: key.readOnly }),
    }).catch(() => null);
    submit.disabled = false;
    if (!result?.ok) { error.hidden = false; return; }
    const saved = key.value.toLowerCase();
    const updated = { key: saved, name: name.value.trim(), template_id: picker.value, template: picker.value ? '' : template.value.trim() };
    const previous = groups.find(group => group.key === saved);
    if (previous) Object.assign(previous, updated);
    else groups.push(updated);
    const option = Array.from(select.options).find(option => option.value === saved);
    const label = name.value.trim() + ' · ' + saved.toUpperCase();
    if (option) option.text = label;
    else select.add(new Option(label, saved));
    select.value = saved;
    updateModel();
    dialog.close();
    if (list) location.reload();
  };
});
