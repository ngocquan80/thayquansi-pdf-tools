import { t, trText } from './i18n/i18n.js';

export const dom = {
  gridView: document.getElementById('grid-view'),
  toolGrid: document.getElementById('tool-grid'),
  toolInterface: document.getElementById('tool-interface'),
  toolContent: document.getElementById('tool-content'),
  backToGridBtn: document.getElementById('back-to-grid'),
  loaderModal: document.getElementById('loader-modal'),
  loaderText: document.getElementById('loader-text'),
  alertModal: document.getElementById('alert-modal'),
  alertTitle: document.getElementById('alert-title'),
  alertMessage: document.getElementById('alert-message'),
  alertOkBtn: document.getElementById('alert-ok'),
  heroSection: document.getElementById('hero-section'),
  featuresSection: document.getElementById('features-section'),
  toolsHeader: document.getElementById('tools-header'),
  dividers: document.querySelectorAll('.section-divider'),
  hideSections: document.querySelectorAll('.hide-section'),
  shortcutsModal: document.getElementById('shortcuts-modal'),
  closeShortcutsModalBtn: document.getElementById('close-shortcuts-modal'),
  shortcutsList: document.getElementById('shortcuts-list'),
  shortcutSearch: document.getElementById('shortcut-search'),
  resetShortcutsBtn: document.getElementById('reset-shortcuts-btn'),
  importShortcutsBtn: document.getElementById('import-shortcuts-btn'),
  exportShortcutsBtn: document.getElementById('export-shortcuts-btn'),
  openShortcutsBtn: document.getElementById('open-shortcuts-btn'),
  warningModal: document.getElementById('warning-modal'),
  warningTitle: document.getElementById('warning-title'),
  warningMessage: document.getElementById('warning-message'),
  warningCancelBtn: document.getElementById('warning-cancel-btn'),
  warningConfirmBtn: document.getElementById('warning-confirm-btn'),
};

export const showLoader = (text = t('common.loading'), progress?: number) => {
  if (dom.loaderText) dom.loaderText.textContent = trText(text);

  const loaderModal = dom.loaderModal;
  if (loaderModal) {
    let progressBar = loaderModal.querySelector(
      '.loader-progress-bar'
    ) as HTMLElement;
    let progressContainer = loaderModal.querySelector(
      '.loader-progress-container'
    ) as HTMLElement;

    if (progress !== undefined && progress >= 0) {
      if (!progressContainer) {
        progressContainer = document.createElement('div');
        progressContainer.className = 'loader-progress-container w-64 mt-4';
        progressContainer.innerHTML = `
                    <div class="bg-gray-700 rounded-full h-2 overflow-hidden">
                        <div class="loader-progress-bar bg-indigo-500 h-full transition-all duration-300" style="width: 0%"></div>
                    </div>
                    <p class="loader-progress-text text-xs text-gray-400 mt-1 text-center">0%</p>
                `;
        loaderModal
          .querySelector('.bg-gray-800')
          ?.appendChild(progressContainer);
        progressBar = progressContainer.querySelector(
          '.loader-progress-bar'
        ) as HTMLElement;
      }

      if (progressBar) {
        progressBar.style.width = `${progress}%`;
      }
      const progressText = progressContainer.querySelector(
        '.loader-progress-text'
      );
      if (progressText) {
        progressText.textContent = trText('{{progress}}%', {
          progress: Math.round(progress),
        });
      }
      progressContainer.classList.remove('hidden');
    } else {
      if (progressContainer) {
        progressContainer.classList.add('hidden');
      }
    }

    loaderModal.classList.remove('hidden');
  }
};

export const hideLoader = () => {
  if (dom.loaderModal) dom.loaderModal.classList.add('hidden');
};

let alertPreviousFocus: HTMLElement | null = null;
let alertKeydownHandler: ((e: KeyboardEvent) => void) | null = null;

export const showAlert = (
  title: string,
  message: string,
  type: string = 'error',
  callback?: () => void
) => {
  const modal = dom.alertModal || document.getElementById('alert-modal');
  const titleEl = dom.alertTitle || document.getElementById('alert-title');
  const msgEl = dom.alertMessage || document.getElementById('alert-message');
  const okBtn = dom.alertOkBtn || document.getElementById('alert-ok');

  if (modal) {
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    if (titleEl) {
      modal.setAttribute('aria-labelledby', titleEl.id || 'alert-title');
    }
    modal.dataset.alertType = type;

    const card = modal.firstElementChild as HTMLElement | null;
    if (card) {
      card.classList.remove(
        'border-red-500',
        'border-emerald-500',
        'border-amber-500',
        'border-indigo-500',
        'border-gray-700'
      );
      let badge = card.querySelector<HTMLElement>('.alert-status-badge');
      if (!badge) {
        badge = document.createElement('div');
        badge.className =
          'alert-status-badge inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full mb-3';
        card.insertBefore(badge, card.firstChild);
      }

      if (type === 'success') {
        card.classList.add('border-emerald-500');
        badge.className =
          'alert-status-badge inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full mb-3 bg-emerald-950 text-emerald-200 border border-emerald-600';
        badge.textContent = `✓ ${trText('Success')}`;
      } else if (type === 'warning') {
        card.classList.add('border-amber-500');
        badge.className =
          'alert-status-badge inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full mb-3 bg-amber-950 text-amber-200 border border-amber-600';
        badge.textContent = `! ${trText('Warning')}`;
      } else if (type === 'info') {
        card.classList.add('border-indigo-500');
        badge.className =
          'alert-status-badge inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full mb-3 bg-indigo-950 text-indigo-200 border border-indigo-500';
        badge.textContent = `i ${trText('Notice')}`;
      } else {
        card.classList.add('border-red-500');
        badge.className =
          'alert-status-badge inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full mb-3 bg-red-950 text-red-200 border border-red-600';
        badge.textContent = `✕ ${trText('Error')}`;
      }
    }
  }

  if (titleEl) titleEl.textContent = trText(title);
  if (msgEl) msgEl.textContent = trText(message);

  if (document.activeElement instanceof HTMLElement) {
    alertPreviousFocus = document.activeElement;
  }

  if (modal) modal.classList.remove('hidden');

  if (alertKeydownHandler) {
    document.removeEventListener('keydown', alertKeydownHandler);
    alertKeydownHandler = null;
  }

  const closeAndRun = () => {
    hideAlert();
    if (callback) callback();
  };

  if (okBtn) {
    const newOkBtn = okBtn.cloneNode(true) as HTMLElement;
    const translatedOk = t('alert.ok');
    if (translatedOk && translatedOk !== 'alert.ok') {
      newOkBtn.textContent = translatedOk;
    }
    okBtn.replaceWith(newOkBtn);
    dom.alertOkBtn = newOkBtn;

    newOkBtn.addEventListener('click', closeAndRun);
    requestAnimationFrame(() => newOkBtn.focus());
  }

  alertKeydownHandler = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
      e.preventDefault();
      closeAndRun();
    }
  };
  document.addEventListener('keydown', alertKeydownHandler);
};

export const hideAlert = () => {
  const modal = dom.alertModal || document.getElementById('alert-modal');
  if (modal) modal.classList.add('hidden');
  if (alertKeydownHandler) {
    document.removeEventListener('keydown', alertKeydownHandler);
    alertKeydownHandler = null;
  }
  if (alertPreviousFocus && alertPreviousFocus.isConnected) {
    alertPreviousFocus.focus();
  }
  alertPreviousFocus = null;
};

export const switchView = (view: string, onReset?: () => void) => {
  if (view === 'grid') {
    dom.gridView?.classList.remove('hidden');
    dom.toolInterface?.classList.add('hidden');
    dom.heroSection?.classList.remove('hidden');
    dom.featuresSection?.classList.remove('hidden');
    dom.toolsHeader?.classList.remove('hidden');
    dom.dividers.forEach((divider) => {
      divider.classList.remove('hidden');
    });
    dom.hideSections.forEach((section) => {
      section.classList.remove('hidden');
    });

    onReset?.();
  } else {
    dom.gridView?.classList.add('hidden');
    dom.toolInterface?.classList.remove('hidden');
    dom.featuresSection?.classList.add('hidden');
    dom.heroSection?.classList.add('hidden');
    dom.toolsHeader?.classList.add('hidden');
    dom.dividers.forEach((divider) => {
      divider.classList.add('hidden');
    });
    dom.hideSections.forEach((section) => {
      section.classList.add('hidden');
    });
  }
};
