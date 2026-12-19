const ROOT_ID = 'print-root';

let cleanupPrevious: (() => void) | null = null;

/** Escapa texto capturado por usuarios antes de insertarlo en el HTML a imprimir. */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function waitForImages(container: HTMLElement, timeoutMs: number): Promise<void> {
  const pending = Array.from(container.querySelectorAll('img')).map(img =>
    img.complete
      ? Promise.resolve()
      : new Promise<void>(resolve => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        })
  );
  const timeout = new Promise<void>(resolve => setTimeout(resolve, timeoutMs));
  return Promise.race([Promise.all(pending).then(() => undefined), timeout]);
}

/**
 * Imprime un documento HTML desde la página actual, sin ventanas emergentes.
 *
 * El contenido se agrega al <body> y solo es visible al imprimir; el resto de la
 * app se oculta (ver reglas `@media print` en index.css). `css` aplica solo al imprimir.
 * Los textos de usuarios deben pasar por `escapeHtml`.
 */
export async function printHtml({ title, html, css = '' }: { title: string; html: string; css?: string }) {
  cleanupPrevious?.();

  const root = document.createElement('div');
  root.id = ROOT_ID;
  root.innerHTML = html;

  const style = document.createElement('style');
  style.media = 'print';
  style.textContent = css;

  const previousTitle = document.title;
  document.head.appendChild(style);
  document.body.appendChild(root);
  document.body.classList.add('is-printing');
  document.title = title; // Nombre sugerido al guardar como PDF

  const cleanup = () => {
    window.removeEventListener('pointerdown', cleanup, true);
    window.removeEventListener('keydown', cleanup, true);
    root.remove();
    style.remove();
    document.body.classList.remove('is-printing');
    document.title = previousTitle;
    cleanupPrevious = null;
  };
  cleanupPrevious = cleanup;

  await waitForImages(root, 5000);
  if (!root.isConnected) return; // Otra impresión reemplazó a esta

  window.print();

  // En celulares print() regresa antes de generar la vista previa, así que el contenido
  // se conserva hasta que el usuario vuelve a interactuar con la página.
  window.addEventListener('pointerdown', cleanup, true);
  window.addEventListener('keydown', cleanup, true);
}
