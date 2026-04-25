/**
 * app.js — Passport Photo Studio
 * UI state management and event wiring.
 */

'use strict';

(function () {

  // ── DOM refs ──────────────────────────────────────────────
  const dropZone       = document.getElementById('dropZone');
  const fileInput      = document.getElementById('fileInput');
  const previewImg     = document.getElementById('previewImg');
  const changePhotoBtn = document.getElementById('changePhotoBtn');
  const generateBtn    = document.getElementById('generateBtn');
  const dlBtn          = document.getElementById('dlBtn');
  const printBtn       = document.getElementById('printBtn');
  const regenerateBtn  = document.getElementById('regenerateBtn');
  const startOverBtn   = document.getElementById('startOverBtn');
  const outputCanvas   = document.getElementById('outputCanvas');
  const canvasOverlay  = document.getElementById('canvasOverlay');
  const outputMeta     = document.getElementById('outputMeta');
  const fitNote        = document.getElementById('fitNote');
  const countInput     = document.getElementById('countInput');
  const countDown      = document.getElementById('countDown');
  const countUp        = document.getElementById('countUp');
  const sizeSelect     = document.getElementById('sizeSelect');
  const gapSelect      = document.getElementById('gapSelect');
  const dpiSelect      = document.getElementById('dpiSelect');
  const formatSelect   = document.getElementById('formatSelect');

  // Edit Controls
  const editBrightness = document.getElementById('editBrightness');
  const editContrast   = document.getElementById('editContrast');
  const editSaturation = document.getElementById('editSaturation');

  const openCropperBtn = document.getElementById('openCropperBtn');
  const cropperModal   = document.getElementById('cropperModal');
  const cropperImg     = document.getElementById('cropperImg');
  const cancelCropBtn  = document.getElementById('cancelCropBtn');
  const applyCropBtn   = document.getElementById('applyCropBtn');

  const step1 = document.getElementById('step1');
  const step2 = document.getElementById('step2');
  const step3 = document.getElementById('step3');

  // ── State ─────────────────────────────────────────────────
  let uploadedImage = null;
  let originalImageSource = null;
  let lastGeneratedOpts = null;
  let cropperInstance = null;

  // ── Helpers ───────────────────────────────────────────────
  function show(el) { el.classList.remove('hidden'); }
  function hide(el) { el.classList.add('hidden'); }

  function parseSize(val) {
    const [w, h] = val.split('x').map(Number);
    return { w, h };
  }

  function getOpts() {
    const { w, h } = parseSize(sizeSelect.value);
    return {
      photoWmm: w,
      photoHmm: h,
      count: Math.max(1, Math.min(32, parseInt(countInput.value, 10) || 8)),
      gapMM: parseInt(gapSelect.value, 10),
      dpi: parseInt(dpiSelect.value, 10),
      bgColor: document.getElementById('bgSelect').value,
      format: formatSelect.value,
      edits: {
        brightness: parseInt(editBrightness.value, 10),
        contrast: parseInt(editContrast.value, 10),
        saturation: parseInt(editSaturation.value, 10)
      }
    };
  }

  function updatePreviewStyles() {
    const b = editBrightness.value;
    const c = editContrast.value;
    const s = editSaturation.value;
    
    const filterStr = `brightness(${b}%) contrast(${c}%) saturate(${s}%)`;
    previewImg.style.filter = filterStr;

    // Apply to Cropper.js view-box if active
    if (!cropperModal.classList.contains('hidden')) {
      const cropperViewBoxImg = cropperModal.querySelector('.cropper-view-box img');
      if (cropperViewBoxImg) {
        cropperViewBoxImg.style.filter = filterStr;
      }
    }
  }

  function resetEdits() {
    editBrightness.value = 100;
    editContrast.value = 100;
    editSaturation.value = 100;
    updatePreviewStyles();
  }

  [editBrightness, editContrast, editSaturation].forEach(el => {
    el.addEventListener('input', updatePreviewStyles);
  });

  function updateFitNote() {
    const opts = getOpts();
    const max = Generator.calcMaxFit(opts.photoWmm, opts.photoHmm, opts.gapMM, 150);
    const count = opts.count;
    if (count > max) {
      fitNote.textContent = `⚠ Only ${max} photos fit per A4 at this size/gap. Will use ${max}.`;
      fitNote.style.color = '#b45309';
    } else {
      fitNote.textContent = `Up to ${max} photos fit per A4 at this size & gap.`;
      fitNote.style.color = '';
    }
  }

  function buildMeta(opts, layout) {
    const chips = [
      `${opts.photoWmm}×${opts.photoHmm} mm`,
      `${layout.placed} photos`,
      `${layout.cols} cols × ${layout.rows} rows`,
      `A4 · 210×297 mm`,
      `${opts.dpi} DPI`,
    ];
    outputMeta.innerHTML = chips.map(t => `<span class="meta-chip">${t}</span>`).join('');
  }

  // ── File handling ─────────────────────────────────────────
  function handleFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 20 * 1024 * 1024) {
      alert('File is too large. Please use an image under 20 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        originalImageSource = img.src;
        uploadedImage = img;
        previewImg.src = img.src;
        resetEdits();
        show(step2);
        hide(step3);
        updateFitNote();
        step2.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
      img.onerror = () => alert('Could not load image. Please try a different file.');
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  // ── Drag & drop ───────────────────────────────────────────
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    handleFile(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));

  // Change photo
  changePhotoBtn.addEventListener('click', () => {
    fileInput.click();
  });

  // ── Cropper Modal Logic ───────────────────────────────────
  openCropperBtn.addEventListener('click', () => {
    if (!originalImageSource) return;
    show(cropperModal);
    cropperImg.src = originalImageSource;
    
    const { w, h } = parseSize(sizeSelect.value);
    
    if (cropperInstance) cropperInstance.destroy();
    
    cropperInstance = new Cropper(cropperImg, {
      aspectRatio: w / h,
      viewMode: 1,
      autoCropArea: 0.9,
      ready() {
        updatePreviewStyles();
      }
    });
  });

  cancelCropBtn.addEventListener('click', () => {
    hide(cropperModal);
    if (cropperInstance) {
      cropperInstance.destroy();
      cropperInstance = null;
    }
  });

  applyCropBtn.addEventListener('click', () => {
    if (!cropperInstance) return;
    
    const croppedCanvas = cropperInstance.getCroppedCanvas();
    if (!croppedCanvas) return;
    
    const newImg = new Image();
    newImg.onload = () => {
      uploadedImage = newImg;
      previewImg.src = newImg.src;
      hide(cropperModal);
      cropperInstance.destroy();
      cropperInstance = null;
    };
    newImg.src = croppedCanvas.toDataURL('image/jpeg', 1.0);
  });

  // ── Count controls ────────────────────────────────────────
  countDown.addEventListener('click', () => {
    const v = parseInt(countInput.value, 10) || 1;
    if (v > 1) { countInput.value = v - 1; updateFitNote(); }
  });
  countUp.addEventListener('click', () => {
    const v = parseInt(countInput.value, 10) || 0;
    if (v < 32) { countInput.value = v + 1; updateFitNote(); }
  });
  countInput.addEventListener('input', updateFitNote);
  sizeSelect.addEventListener('change', updateFitNote);
  gapSelect.addEventListener('change', updateFitNote);

  // ── Generate ──────────────────────────────────────────────
  generateBtn.addEventListener('click', generate);

  function generate() {
    if (!uploadedImage) return;

    const opts = getOpts();
    lastGeneratedOpts = opts;

    // Cap count to what fits
    const max = Generator.calcMaxFit(opts.photoWmm, opts.photoHmm, opts.gapMM, opts.dpi);
    opts.count = Math.min(opts.count, max);

    // Show step 3 and loading overlay
    show(step3);
    canvasOverlay.classList.remove('hidden');
    step3.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    // Use rAF to let overlay paint before heavy canvas work
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        try {
          const result = Generator.generate(uploadedImage, outputCanvas, opts);
          buildMeta(opts, result);
        } catch (err) {
          console.error('Generation error:', err);
          alert('Something went wrong generating the sheet. Please try again.');
        } finally {
          canvasOverlay.classList.add('hidden');
        }
      });
    });
  }

  // ── Download ──────────────────────────────────────────────
  dlBtn.addEventListener('click', () => {
    if (!lastGeneratedOpts) return;
    const fmt = lastGeneratedOpts.format || 'png';
    const mimeType = fmt === 'jpeg' ? 'image/jpeg' : 'image/png';
    const quality = fmt === 'jpeg' ? 0.92 : undefined;
    const ext = fmt === 'jpeg' ? 'jpg' : 'png';

    const link = document.createElement('a');
    link.download = `passport-photos-${lastGeneratedOpts.photoWmm}x${lastGeneratedOpts.photoHmm}mm-${lastGeneratedOpts.count}pcs.${ext}`;
    link.href = outputCanvas.toDataURL(mimeType, quality);
    link.click();
  });

  // ── Print ─────────────────────────────────────────────────
  printBtn.addEventListener('click', () => {
    if (!lastGeneratedOpts) return;
    window.print();
  });

  // ── Regenerate / Start over ───────────────────────────────
  regenerateBtn.addEventListener('click', () => {
    hide(step3);
    step2.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  startOverBtn.addEventListener('click', () => {
    uploadedImage = null;
    lastGeneratedOpts = null;
    previewImg.src = '';
    fileInput.value = '';
    countInput.value = '8';
    resetEdits();
    hide(step2);
    hide(step3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // ── Keyboard shortcut: Enter on Generate button ───────────
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && uploadedImage && !step3.classList.contains('hidden') === false) {
      if (document.activeElement === generateBtn) generate();
    }
  });

})();
