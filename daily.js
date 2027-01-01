/*
 * Daily helper for the scheduled task - Career-Ops (run with Node)
 *   npm i docx@9.5.1
 *   node daily.js find             search the career pages, save good new jobs with CV and letter, close dead ads
 *   node daily.js pick             the best open jobs to apply for, best first
 *   node daily.js attach <id> <CV field> [<letter field>]   code that attaches this job's files on the form page
 *   node daily.js letter <id>      the cover letter as plain text
 * Add --dry to "find" to see what it would do without saving anything, or --max=100 to save more at once.
 * It never sends an application.
 */
const zlib = require('zlib'), crypto = require('crypto'), docx = require('docx');
const E = require('./cv_engine.js'), Finder = require('./job_finder.js');
const DB = process.env.CAREER_OPS_DB || 'https://bellabona-logistic-default-rtdb.europe-west1.firebasedatabase.app/career-ops';
const MIN_SAVE = 70, MAX_SAVE = 30, PER_COMPANY = 5, MIN_APPLY = 75, OPEN = ['new', 'cv_ready', 'reviewed'];
const PERMIT = 'Asks for the right to work there', TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const call = async (path, method = 'GET', body) => {
  const r = await fetch(`${DB}/${path}.json`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path}: HTTP ${r.status}`);
  return r.json();
};
const pack64 = (d) => docx.Packer.toBase64String(d);
const needId = (id) => { if (!/^[\w-]{5,60}$/.test(id || '')) throw new Error('Give the job id'); return id; };

async function find(dry) {
  const jobs = await call('jobs'), r = await Finder.run(jobs), now = new Date().toISOString();
  // Ads that ask for an existing right to work in another country are left for the search on the website
  const each = {}, max = +(args.find((x) => /^--max=\d+$/.test(x)) || '').slice(6) || MAX_SAVE;
  const good = r.found.filter((x) => x.fit.score >= MIN_SAVE && !x.fit.why.includes(PERMIT) && (each[x.job.company] = (each[x.job.company] || 0) + 1) <= PER_COMPANY).slice(0, max), gone = r.closed.filter((id) => OPEN.includes(jobs[id].status || 'new'));
  for (const { job, fit } of good) {
    console.log(`NEW ${fit.score}% ${job.company} | ${job.title} | ${fit.country} | ${job.link}`);
    if (dry) continue;
    const m = E.buildModel(job), { name: id } = await call('jobs', 'POST', { ...job, matchScore: fit.score, status: 'cv_ready', dateAdded: now.slice(0, 10), cvGeneratedAt: now });
    await call(`cvs/${id}`, 'PUT', {
      docx: { docx: await pack64(E.toDocx(m, docx)), filename: E.fileName(job), savedAt: now, track: m.track, engine: E.VERSION, matched: m.matched, gaps: m.gaps },
      letter: { docx: await pack64(E.letterToDocx(E.buildLetter(job), docx)), filename: E.fileName(job, 'Cover_Letter'), savedAt: now, engine: E.VERSION },
    });
  }
  // Many dead ads at once usually means a career page had a problem, so nothing is closed then
  const close = gone.length <= 40 ? gone : [];
  for (const id of close) { console.log(`CLOSED ${jobs[id].company} | ${jobs[id].title}`); if (!dry) await call(`jobs/${id}`, 'PATCH', { status: 'closed' }); }
  console.log(`${dry ? 'Would save' : 'Saved'} ${good.length} new jobs, ${close.length} ads closed, ${r.seen} jobs read on ${r.pages} pages, ${r.failed} errors.${gone.length > 40 ? ` ${gone.length} ads looked closed, nothing changed.` : ''}`);
}

// Jobs in Germany, and jobs abroad with visa or relocation help, come before other jobs abroad
const easy = (f) => +(['Germany', 'Remote', ''].includes(f.country) || f.plus.length > 0);

async function pick() {
  const [jobs, log] = await Promise.all([call('jobs'), call('applyLog')]), since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const handled = new Set(Object.keys(log || {}).filter((id) => jobs[id]).map((id) => Finder.key(jobs[id])));
  for (const j of Object.values(jobs)) if (j && j.title && j.company && !OPEN.includes(j.status || 'new')) handled.add(Finder.key(j));
  const list = Object.entries(jobs).filter(([, j]) => j && j.title && j.company && (j.dateAdded || '') >= since && !/bella ?& ?bona|bellabona/i.test(j.company))
    .map(([id, j]) => ({ id, j, f: E.fitScore(j), form: !!Finder.source(j.link) || /recruitee|gh_jid/.test(j.link || '') }))
    .filter((x) => x.f.score >= MIN_APPLY && x.f.german !== 'required' && !x.f.why.some((w) => w === PERMIT || /^(Needs|Outside|Below)/.test(w))).sort((a, b) => b.form - a.form || easy(b.f) - easy(a.f) || b.f.score - a.f.score)
    .filter((x) => { const k = Finder.key(x.j); return !handled.has(k) && handled.add(k); });
  for (const { id, j, f, form } of list.slice(0, 15)) console.log(JSON.stringify({ id, fit: f.score, company: j.company, title: j.title, location: j.location, country: f.country, german: f.german, good: f.plus, watch: f.why, notOnCv: f.gaps, companyForm: form, link: j.link }));
  console.log(`${list.length} jobs to choose from`);
}

// The CV of this job: the one Harsh edited in CV Studio if there is one, otherwise a fresh one
async function files(id) {
  const [job, saved] = await Promise.all([call(`jobs/${id}`), call(`cvs/${id}`)]);
  if (!job) throw new Error('No job with this id');
  const own = saved || {};
  return [
    { name: E.fileName(job), b64: own.versions ? own.docx.docx : await pack64(E.toDocx(E.buildModel(job), docx)) },
    { name: E.fileName(job, 'Cover_Letter'), b64: own.letter && own.letter.html ? own.letter.docx : await pack64(E.letterToDocx(E.buildLetter(job), docx)) },
  ];
}

async function attach(id, ...fields) {
  const list = (await files(id)).slice(0, fields.length);
  if (!fields.length) throw new Error('Give the CSS selector of the CV field');
  const sent = await Promise.all(list.map(async ({ name, b64 }, i) => {
    const bytes = await slim(Buffer.from(b64, 'base64'));
    return { field: fields[i], name, sha: crypto.createHash('sha256').update(bytes).digest('hex'), data: zlib.deflateRawSync(bytes, { level: 9 }).toString('base64').match(/.{1,400}/g) };
  }));
  console.log(`const files = ${JSON.stringify(sent, null, 0).replace(/","/g, '",\n"')};
const out = [];
for (const f of files) {
  let b; try { const raw = Uint8Array.from(atob(f.data.join('')), (c) => c.charCodeAt(0)); b = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); } catch (e) { out.push(f.name + ': NOT attached, damaged copy'); continue; }
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const i = document.querySelector(f.field);
  if (h !== f.sha || !i) { out.push(f.name + (i ? ': NOT attached, damaged copy' : ': NOT attached, field not found')); continue; }
  const dt = new DataTransfer(); dt.items.add(new File([b], f.name, { type: '${TYPE}' }));
  i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 5000));
  out.push(f.name + ': attached, name shown on page: ' + document.body.innerText.includes(f.name));
}
out.join(' | ')`);
}

// The same document without parts Word doesn't need, stored flat so that it packs small
async function slim(bytes) {
  const JSZip = require('jszip'), zip = await JSZip.loadAsync(bytes), out = new JSZip(), drop = /footnotes|comments|fontTable|custom\.xml/;
  for (const [path, f] of Object.entries(zip.files)) {
    if (f.dir || drop.test(path)) continue;
    let x = await f.async('string');
    if (/\[Content_Types\]|\.rels$/.test(path)) x = x.replace(/<(Override|Relationship)\b[^>]*(footnotes|comments|fontTable|custom(-properties|\.xml))[^>]*\/>/g, '');
    if (path === 'word/document.xml') x = x.replace(/<w:(szCs|bCs)\b[^>]*\/>/g, '').replace(/<w:rFonts\b[^>]*"Calibri"[^>]*\/>/g, '');
    if (path === 'word/settings.xml') x = x.replace(/<w:footnotePr>.*?<\/w:footnotePr>/gs, '');
    out.file(path, x, { date: new Date('2027-01-01T00:00:00Z') });
  }
  return out.generateAsync({ type: 'nodebuffer', compression: 'STORE' });
}

async function letter(id) {
  const l = E.buildLetter(await call(`jobs/${id}`));
  console.log([l.greeting, l.opening, l.lead, l.points.map((p) => `- ${p.label}: ${p.text}`).join('\n'), l.story, l.closing, `${l.signoff}\n${l.name}`].join('\n\n'));
}

const [cmd, ...args] = process.argv.slice(2);
const run = { find: () => find(args.includes('--dry')), pick, attach: () => attach(needId(args[0]), ...args.slice(1)), letter: () => letter(needId(args[0])) }[cmd];
if (!run) console.log('Use: find | pick | attach <id> <CV field> [<letter field>] | letter <id>');
else run().catch((e) => { console.error('FAILED: ' + e.message); process.exitCode = 1; });
