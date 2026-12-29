/**
 * Cheque Form Formatting & Field Validation
 * Handles live currency formatting and strict pre-commit / pre-print validation.
 */

import { showToast } from '../../components/toast/toast.js';
import { getPrintFieldStates } from './chequePreview.js';

export function formatAmountLive(val) {
  if (!val) return '';
  const clean = val.replace(/[^0-9.]/g, '');
  if (!clean) return '';

  const dotIdx = clean.indexOf('.');
  let intStr = dotIdx !== -1 ? clean.slice(0, dotIdx) : clean;
  const decStr = dotIdx !== -1 ? clean.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2) : null;

  if (intStr.length > 1) {
    intStr = intStr.replace(/^0+/, '') || '0';
  } else if (intStr.length === 0 && dotIdx !== -1) {
    intStr = '0';
  }

  const formattedInt = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return dotIdx !== -1 ? `${formattedInt}.${decStr}` : formattedInt;
}

export function formatAmountBlur(val) {
  if (!val || !val.trim()) return '';
  const num = parseFloat(val.replace(/,/g, ''));
  if (isNaN(num) || num <= 0) return '';
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function validateFormFields(isSaveOnly = false) {
  const inputCheckNo = document.getElementById('inputCheckNo');
  const inputIssuedBy = document.getElementById('inputIssuedBy');
  const inputDate = document.getElementById('inputDate');
  const inputPayee = document.getElementById('inputPayee');
  const inputAmount = document.getElementById('inputAmount');
  const inputWords = document.getElementById('inputAmountWords');

  [inputCheckNo, inputIssuedBy, inputDate, inputPayee, inputAmount, inputWords].forEach(el => {
    el?.classList.remove('input-field-error');
  });

  const printFields = getPrintFieldStates();
  const checkNoVal = inputCheckNo?.value.trim() || '';
  const issuedByVal = inputIssuedBy?.value.trim() || '';
  const dateVal = inputDate.value.trim();
  const payeeVal = inputPayee.value.trim();
  const rawAmt = inputAmount.value.replace(/,/g, '').trim();
  const amt = parseFloat(rawAmt);
  const wordsVal = inputWords?.value.trim() || '';

  if (!isSaveOnly && !printFields.date && !printFields.payee && !printFields.amount) {
    showToast('Please enable at least one field (Date, Amount, or Name) to print', 'error');
    return false;
  }

  if (checkNoVal && !/^\d+$/.test(checkNoVal)) {
    inputCheckNo?.classList.add('input-field-error');
    showToast('Check Number must contain numbers only (no letters or symbols)', 'error');
    inputCheckNo?.focus();
    return false;
  }

  if (issuedByVal && /\d/.test(issuedByVal)) {
    inputIssuedBy?.classList.add('input-field-error');
    showToast('Issued By name cannot contain numbers', 'error');
    inputIssuedBy?.focus();
    return false;
  }

  if (printFields.date && !dateVal) {
    inputDate.classList.add('input-field-error');
    showToast('Please select a cheque date (or toggle Date OFF)', 'error');
    inputDate.focus();
    return false;
  }

  if (printFields.payee) {
    if (!payeeVal || payeeVal.length < 2) {
      inputPayee.classList.add('input-field-error');
      showToast('Please enter a valid payee name (or toggle Name OFF)', 'error');
      inputPayee.focus();
      return false;
    }
    if (payeeVal.includes('*')) {
      inputPayee.classList.add('input-field-error');
      showToast('Please enter payee without asterisks (***)', 'error');
      inputPayee.focus();
      return false;
    }
  } else if (payeeVal && payeeVal.includes('*')) {
    inputPayee.classList.add('input-field-error');
    showToast('Please enter payee without asterisks (***)', 'error');
    inputPayee.focus();
    return false;
  }

  if (rawAmt && !/^\d+(\.\d{1,2})?$/.test(rawAmt)) {
    inputAmount.classList.add('input-field-error');
    showToast('Amount must be a valid number only (no text)', 'error');
    inputAmount.focus();
    return false;
  }

  if (printFields.amount) {
    if (!rawAmt || isNaN(amt) || amt <= 0) {
      inputAmount.classList.add('input-field-error');
      showToast('Please enter an amount greater than ₱0.00 (or toggle Amount OFF)', 'error');
      inputAmount.focus();
      return false;
    }
    if (amt > 999999999.99) {
      inputAmount.classList.add('input-field-error');
      showToast('Amount exceeds maximum allowable cheque limit (₱999,999,999.99)', 'error');
      inputAmount.focus();
      return false;
    }
  } else if (rawAmt && !isNaN(amt) && amt > 999999999.99) {
    inputAmount.classList.add('input-field-error');
    showToast('Amount exceeds maximum allowable cheque limit (₱999,999,999.99)', 'error');
    inputAmount.focus();
    return false;
  }

  if (wordsVal && /\d/.test(wordsVal)) {
    inputWords?.classList.add('input-field-error');
    showToast('Amount in Words cannot contain numbers — use words only', 'error');
    inputWords?.focus();
    return false;
  }

  return true;
}

