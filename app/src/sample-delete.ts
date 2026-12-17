import { workspaceRequest } from './workspace-request';
export function mountSampleDelete(dialog: HTMLDialogElement, api: string) {
  const copy = JSON.parse(dialog.dataset.copy!);
  const form = dialog.querySelector('form')!;
  const input = form.querySelector('input')!;
  const confirm = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  const cancel = form.querySelector<HTMLButtonElement>('[data-delete-cancel]')!;
  const copyId = form.querySelector<HTMLButtonElement>('[data-copy-id]')!;
  const copyStatus = form.querySelector('[data-delete-copy-status]')!;
  const error = form.querySelector('[data-delete-error]')!;
  let pending: { uid: string; done: () => void } | undefined;
  let busy = false;

  const sync = () => { confirm.disabled = busy || input.value !== pending?.uid; };
  input.addEventListener('input', sync);
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  copyId.addEventListener('click', async () => {
    const target = pending;
    if (!target) return;
    let message = copy.copied;
    try {
      await navigator.clipboard.writeText(target.uid);
    } catch {
      message = copy.copyFailed;
    }
    if (pending === target && dialog.open) copyStatus.textContent = message;
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!pending || busy || input.value !== pending.uid) return;
    const { uid, done } = pending;
    busy = true;
    cancel.disabled = input.readOnly = true;
    error.textContent = '';
    sync();
    try {
      const response = await workspaceRequest(`${api}/${uid}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: input.value }),
      });
      if (!response.ok) {
        error.textContent = response.status === 409 ? copy.variants : copy.failed;
        return;
      }
      dialog.close();
      done();
    } catch {
      error.textContent = copy.failed;
    } finally {
      busy = false;
      cancel.disabled = input.readOnly = false;
      sync();
    }
  });
  return {
    deleted: copy.deleted as string,
    listUrl: dialog.dataset.listUrl!,
    open(sample: { uid: string; title: string }, done: () => void) {
      if (dialog.open) return;
      pending = { uid: sample.uid, done };
      form.reset();
      error.textContent = copyStatus.textContent = '';
      form.querySelector('[data-delete-name]')!.textContent = sample.title;
      copyId.querySelector('[data-delete-id]')!.textContent = sample.uid;
      sync();
      dialog.showModal();
    },
  };
}
