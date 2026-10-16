/**
 * Calibration View Controller
 * Millimeter feeder adjustments (X / Y offsets), carrier paper mode toggles,
 * real-time crosshair visualizer, and test sheet printing.
 */

import { getCalibration, saveCalibration } from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';
import { executeTestSheetPrint } from '../../print/printEngine.js';

let getSession = () => null;
let onSavedCallback = () => {};

export function setupCalibrationView(sessionGetter, onSaved) {
  if (sessionGetter) getSession = sessionGetter;
  if (onSaved) onSavedCallback = onSaved;

  const inputX = document.getElementById('calibOffsetX');
  const inputY = document.getElementById('calibOffsetY');

  if (!inputX || !inputY) return;

  const calib = getCalibration();
  inputX.value = calib.offsetXmm;
  inputY.value = calib.offsetYmm;

  const inputDateX = document.getElementById('calibDateX');
  const inputDateY = document.getElementById('calibDateY');
  if (inputDateX && calib.fields?.date?.xMm !== undefined) {
    inputDateX.value = Number(calib.fields.date.xMm).toFixed(1);
  }
  if (inputDateY && calib.fields?.date?.yMm !== undefined) {
    inputDateY.value = Number(calib.fields.date.yMm).toFixed(1);
  }

  // Sync Paper Mode radio
  const paperRadio = document.querySelector(`input[name="feedOrientation"][value="${calib.paperMode || 'carrier-short-bond'}"]`);
  if (paperRadio) paperRadio.checked = true;

  // Nudge buttons
  document.querySelectorAll('.btn-nudge').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const delta = parseFloat(btn.dataset.delta);
      const targetInput = document.getElementById(targetId);
      if (targetInput) {
        let curr = parseFloat(targetInput.value) || 0;
        curr = Math.round((curr + delta) * 10) / 10;
        targetInput.value = curr.toFixed(1);
        updateCalibrationMarkers();
      }
    });
  });

  inputX.addEventListener('input', updateCalibrationMarkers);
  inputY.addEventListener('input', updateCalibrationMarkers);

  document.getElementById('btnSaveCalibration')?.addEventListener('click', () => {
    const session = getSession();
    calib.offsetXmm = parseFloat(inputX.value) || 0;
    calib.offsetYmm = parseFloat(inputY.value) || 0;

    if (!calib.fields) calib.fields = {};
    if (!calib.fields.date) calib.fields.date = {};
    if (inputDateX) {
      calib.fields.date.xMm = parseFloat(inputDateX.value) || 155.2;
    }
    if (inputDateY) {
      calib.fields.date.yMm = parseFloat(inputDateY.value) || 0.1;
    }

    const selectedMode = document.querySelector('input[name="feedOrientation"]:checked')?.value || 'carrier-short-bond';
    calib.paperMode = selectedMode;
    calib.feedOrientation = selectedMode;
    saveCalibration(calib, session ? session.fullName : 'Admin');
    if (onSavedCallback) onSavedCallback();
    showToast('Printer calibration saved successfully', 'success');
  });

  document.getElementById('btnResetCalibration')?.addEventListener('click', () => {
    inputX.value = '0.0';
    inputY.value = '0.0';
    if (inputDateX) inputDateX.value = '155.2';
    if (inputDateY) inputDateY.value = '0.1';
    if (calib.fields?.date) {
      calib.fields.date.xMm = 155.2;
      calib.fields.date.yMm = 0.1;
    }
    const defaultRadio = document.getElementById('feedCarrierShortBond');
    if (defaultRadio) defaultRadio.checked = true;
    updateCalibrationMarkers();
    showToast('Calibration reset to default', 'info');
  });

  document.getElementById('btnPrintTestGrid')?.addEventListener('click', () => {
    executeTestSheetPrint();
  });

  updateCalibrationMarkers();
}

export function updateCalibrationMarkers() {
  const inputX = document.getElementById('calibOffsetX');
  const inputY = document.getElementById('calibOffsetY');
  const offX = inputX ? parseFloat(inputX.value) || 0 : 0;
  const offY = inputY ? parseFloat(inputY.value) || 0 : 0;
  const marker = document.getElementById('calibCrosshair');
  if (marker) {
    marker.style.transform = `translate(${offX * 2}px, ${offY * 2}px)`;
  }
}
