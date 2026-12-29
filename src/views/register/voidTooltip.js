/**
 * Floating Void Reason Tooltip & Status Badge Renderer
 * Shared by Cheque Register and Dashboard Recent Activity.
 */

const VALID_STATUSES = new Set(['draft', 'issued', 'printed', 'pdc', 'cleared', 'void']);
let voidTooltipInitialized = false;

export function safeStatus(status) {
  return VALID_STATUSES.has(status) ? status : 'issued';
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderStatusBadgeHtml(cheque) {
  const st = safeStatus(cheque.status);
  if (st === 'void') {
    const reason = (cheque.voidReason || '').trim() || 'No cancellation reason recorded';
    return `<span class="badge-status status-void void-reason-trigger" tabindex="0" data-void-reason="${escapeHtml(reason)}" aria-label="Void reason: ${escapeHtml(reason)}">${st}<svg class="void-info-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></span>`;
  }
  return `<span class="badge-status status-${st}">${st}</span>`;
}

export function setupVoidReasonTooltip() {
  if (voidTooltipInitialized) return;
  voidTooltipInitialized = true;

  let tooltip = document.getElementById('voidReasonTooltip');
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.id = 'voidReasonTooltip';
    tooltip.className = 'void-reason-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.innerHTML = `<div class="void-reason-tooltip-label">Void Reason</div><div class="void-reason-tooltip-text"></div>`;
    document.body.appendChild(tooltip);
  }

  let activeTrigger = null;

  const hideTooltip = () => {
    activeTrigger = null;
    tooltip.classList.remove('visible');
  };

  const showTooltip = (trigger) => {
    const reason = trigger.getAttribute('data-void-reason');
    if (!reason) return;
    activeTrigger = trigger;

    const textEl = tooltip.querySelector('.void-reason-tooltip-text');
    if (textEl) textEl.textContent = reason;

    tooltip.classList.add('visible');

    const rect = trigger.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();
    const margin = 8;

    let top = rect.top - tipRect.height - margin;
    if (top < margin) {
      top = rect.bottom + margin;
    }

    let left = rect.left + (rect.width / 2) - (tipRect.width / 2);
    const maxLeft = window.innerWidth - tipRect.width - margin;
    left = Math.max(margin, Math.min(left, maxLeft));

    tooltip.style.top = `${Math.round(top)}px`;
    tooltip.style.left = `${Math.round(left)}px`;
  };

  document.addEventListener('mouseover', (e) => {
    const trigger = e.target.closest?.('.void-reason-trigger[data-void-reason]');
    if (trigger) {
      showTooltip(trigger);
    } else if (activeTrigger) {
      hideTooltip();
    }
  });

  document.addEventListener('mouseout', (e) => {
    if (!activeTrigger) return;
    const related = e.relatedTarget;
    if (!related || !activeTrigger.contains(related)) {
      const nextTrigger = related?.closest?.('.void-reason-trigger[data-void-reason]');
      if (!nextTrigger) hideTooltip();
    }
  });

  document.addEventListener('focusin', (e) => {
    const trigger = e.target.closest?.('.void-reason-trigger[data-void-reason]');
    if (trigger) showTooltip(trigger);
  });

  document.addEventListener('focusout', (e) => {
    if (activeTrigger && e.target.closest?.('.void-reason-trigger[data-void-reason]') === activeTrigger) {
      hideTooltip();
    }
  });

  window.addEventListener('scroll', hideTooltip, true);
  window.addEventListener('resize', hideTooltip);
}

