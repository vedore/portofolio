// The full About, Projects, Skills and Contact pages, the same ones /bio has. Loaded only when they are needed.
import { createRoot } from 'react-dom/client';
import SectionPage from '../../src/components/ui/SectionPage.jsx';

const FADE = 600; // milliseconds; shorter than on /bio, because the camera is already on its way in
const root = createRoot(document.getElementById('page'));
let closing;

const show = (section, isOpen, onClose) => root.render(
  <SectionPage section={section} isOpen={isOpen} onClose={onClose} transitionMs={FADE} />,
);

// Opens a page over the scene. `onClose` runs as soon as it starts to close.
export function openPage(section, onClose) {
  clearTimeout(closing);
  const close = () => {
    show(section, false, close);
    closing = setTimeout(() => show(null, false, close), FADE);
    onClose();
  };
  // Closed first, so that opening can fade in.
  show(section, false, close);
  requestAnimationFrame(() => requestAnimationFrame(() => show(section, true, close)));
}
