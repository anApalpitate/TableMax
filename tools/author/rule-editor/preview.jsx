import { createRoot } from 'react-dom/client';
import { FieldGuide } from '../../../apps/web/src/components/FieldGuide';
import '../../../games/pokemon-encounters/table/specimen.css';
import '../../../games/pokemon-encounters/table/rule-cards.css';
import '../../../games/modern-art/ui/notation.css';

import.meta.glob('../../../games/*/table/guide.css', { eager: true });

// Trusted game artwork and sanitized editor markup only. No room or identity.
let root;
const rich = (html) => (
  <span
    style={{ display: 'contents' }}
    dangerouslySetInnerHTML={{ __html: html }}
  />
);
export function mount(frame, pages, theme, index) {
  root?.unmount();
  const doc = frame.contentDocument;
  const style = doc.createElement('style');
  style.textContent =
    document.getElementById('readerCSS').textContent +
    'html,body{margin:0;height:100%;display:grid;place-items:center}*{box-sizing:border-box}button{cursor:pointer}.tm-book .tm-contents{padding-right:8px}';
  doc.head.replaceChildren(style);
  // Keep the game's viewport units, panel width and landscape insets.
  const panel = doc.createElement('div');
  panel.className = 'dialog-surface overlay-panel box-overlay-panel table-menu';
  const guide = doc.createElement('div');
  guide.className =
    'menu-subpage-content dialog-surface box-overlay-panel table-guide';
  const target = doc.createElement('div');
  target.className = 'box-overlay-panel__content';
  guide.appendChild(target);
  panel.appendChild(guide);
  doc.body.replaceChildren(panel);
  root = createRoot(target);
  root.render(
    <FieldGuide
      initialIndex={index}
      theme={theme}
      pages={pages.map((p) => ({
        ...p,
        lead: p.lead ? rich(p.lead) : null,
        body: (
          <div
            style={{ display: 'contents' }}
            dangerouslySetInnerHTML={{ __html: p.body }}
          />
        ),
        pictures: Object.fromEntries(
          Object.entries(p.pictures || {}).map(([id, pic]) => [
            id,
            { title: pic.title, content: rich(pic.content) },
          ]),
        ),
      }))}
    />,
  );
}
export function unmount() {
  root?.unmount();
  root = null;
}
