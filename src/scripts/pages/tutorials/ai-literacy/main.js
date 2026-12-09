import '@/styles/components/main.css';
import '@/styles/components/navbar.css';
import '@/styles/components/footer.css';
import '@/styles/components/button.css';
import '@fortawesome/fontawesome-free/css/all.min.css';
import '@/styles/pages/tutorials/git-without-panic/index.css';
import '@/styles/pages/tutorials/ai-literacy/index.css';

import '@/scripts/components/navbar.js';
import '@/scripts/components/navbar-loader.js';
import '@/scripts/components/button.js';
import '@/scripts/components/footer.js';
import initGuideToc from '@/scripts/components/guide-toc.js';

function syncLearningDiagramLanguage() {
  const diagram = document.querySelector('[data-ai-learning-diagram]');
  if (!diagram) return;
  const filename = document.documentElement.lang === 'it' ? 'cos-e-ai' : 'what-is-ai';
  diagram.setAttribute('src', `/images/tutorials/ai-literacy/${filename}.svg`);
}

window.addEventListener('codedge:lang-changed', syncLearningDiagramLanguage);

document.addEventListener('DOMContentLoaded', () => {
  initGuideToc();
  syncLearningDiagramLanguage();
});
