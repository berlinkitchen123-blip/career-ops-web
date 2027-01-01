/* Career-Ops: Word and PDF export, and safe loading, shared by index.html and cv-studio.html */
window.CVTools = (() => {
  // The Word and PDF libraries are large, so they load only when a file is needed
  const CDN = 'https://cdn.jsdelivr.net/npm/', loaded = {};
  const load = (path, hash) => loaded[path] || (loaded[path] = new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = CDN + path; s.integrity = 'sha384-' + hash; s.crossOrigin = 'anonymous';
    s.onload = ok; s.onerror = () => { delete loaded[path]; fail(new Error('Could not load the file library')); };
    document.head.appendChild(s);
  }));
  const loadDocx = async () => { await load('docx@9.5.1/dist/index.iife.js', 'HWC8sFPgg/WYrr43jIR6e0YIKgPkS3VLdteGgh9MFlUet3xdAVEM8YS69xP4Puse'); return window.docx; };
  const pdf = async (definition, name) => {
    await load('pdfmake@0.2.23/build/pdfmake.min.js', '8Fgcdr1c4x0qG8ByTWhXwvf1iBa6tQReFeLNBSkvCN9F+/RZuP1ha8RUydfLSGeG');
    await load('pdfmake@0.2.23/build/vfs_fonts.js', 'ZiMMZvHUP692kyJimOQHoH2VdTrbcEwHaQfitnsxsR8tY0ntoRbPxIA6p+9yNNbz');
    await new Promise((ok) => window.pdfMake.createPdf(definition).download(name, ok));
  };
  const toBase64 = async (model) => { const d = await loadDocx(); return d.Packer.toBase64String(CVEngine.toDocx(model, d)); };
  const letterToBase64 = async (letter) => { const d = await loadDocx(); return d.Packer.toBase64String(CVEngine.letterToDocx(letter, d)); };
  const download = (b64, name) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  // The record that is stored under career-ops/cvs/{jobId}/docx
  const record = async (job, model, base) => ({ docx: await toBase64(model), filename: CVEngine.fileName(job), savedAt: new Date().toISOString(), track: base.track, engine: CVEngine.VERSION, matched: base.matched, gaps: base.gaps });
  // The record that is stored under career-ops/cvs/{jobId}/letter
  const letterRecord = async (job, letter, html) => ({ docx: await letterToBase64(letter), filename: CVEngine.fileName(job, 'Cover_Letter'), savedAt: new Date().toISOString(), engine: CVEngine.VERSION, ...(html ? { html } : {}) });
  // Saved CV pages come from the database, so scripts and unsafe links are removed first
  const cleanHtml = (html) => {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll('script,style,iframe,object,embed,link,meta,form,input,button,svg,img').forEach((e) => e.remove());
    doc.querySelectorAll('*').forEach((e) => [...e.attributes].forEach((a) => {
      if (/^on/i.test(a.name) || a.name === 'srcdoc' || (/^(href|src|action)$/i.test(a.name) && !/^(https?:|mailto:|tel:)/i.test(a.value.trim()))) e.removeAttribute(a.name);
    }));
    return doc.body.innerHTML;
  };
  const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');
  return { pdf, toBase64, letterToBase64, download, record, letterRecord, cleanHtml, safeUrl };
})();
