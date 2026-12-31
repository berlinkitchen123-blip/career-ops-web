/**
 * CV Engine v2 - Career-Ops
 *
 * Builds one CV per job from the job description: it scores the ad against
 * Harsh's real experience, then chooses and orders the headline, profile,
 * bullets and skills. It only ever uses the FACTS below. Nothing is invented,
 * and what the ad asks for but the CV can't show is returned as "gaps".
 *
 * In the browser (index.html / cv-studio.html):  window.CVEngine
 * In Node (needs: npm i docx@9.5.1):
 *   node cv_engine.js                 CVs for all jobs with status "new"
 *   node cv_engine.js --all           rebuild every job that isn't applied yet
 *   node cv_engine.js --job <jobId>   rebuild one job
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CVEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = 2;

  // ─── FACTS: edit these when something changes ─────────────────
  const PERSON = {
    name: 'Harshkumar Patel',
    location: 'Remscheid, Germany',
    phone: '+49 155 6093 8054',
    email: 'patelharsh513@gmail.com',
    linkedin: 'linkedin.com/in/patelharsh513',
    portfolio: 'harshkumar-patel.netlify.app',
    languages: 'English (native level), German (A2), Gujarati (native), Hindi (native)',
  };

  // Themes found in a job description (English and German words)
  const THEMES = {
    logistics:   /logisti\w*|transport\w*|last.?mile|delivery|deliveries|courier|carrier|freight|fulfil\w*|distribution|spedition|versand|zustell\w*|lieferung/gi,
    threepl:     /\b3pl\b|third.party|service providers?|logistics partners?|external partners?|dienstleister|\bsla\b|carriers?/gi,
    routing:     /rout(e|ing)s?|dispatch\w*|fleet|drivers?|tour(en)?planung|disposition|disponent\w*|fahrer/gi,
    supply:      /supply.chain|lieferkette|s&op|end.to.end|material flow|materialfluss/gi,
    warehouse:   /warehous\w*|inventory|stock|lager\w*|bestand\w*|kommission\w*/gi,
    procurement: /procure\w*|sourcing|purchas\w*|buyers?|suppliers?|vendors?|negotiat\w*|einkauf\w*|einkäufer\w*|lieferant\w*|beschaff\w*|\brf[qpi]s?\b/gi,
    planning:    /forecast\w*|demand plan\w*|capacity plan\w*|production plan\w*|supply plan\w*|bedarfsplan\w*|produktionsplan\w*|scheduling/gi,
    launch:      /launch\w*|expansion|new (market|region|site|city|cities)|set.?up|ramp.?up|greenfield|roll.?out|scal(e|ing)|from scratch|aufbau/gi,
    leadership:  /lead(ing)? (a |the |an )?(\w+ ){0,3}team|team lead\w*|people manage\w*|manage (a |the )?(\w+ ){0,2}team|leadership|coach\w*|führung\w*|teamleit\w*|shift/gi,
    quality:     /quality|\bqa\b|\bqc\b|audit\w*|complian\w*|non.?conform\w*|qualität\w*|iso ?\d+/gi,
    food:        /food|haccp|kitchen|catering|restaurant|hygiene|culinary|meal|grocery|fresh|lebensmittel|küche|gastro\w*/gi,
    process:     /process\w*|continuous improvement|operational excellence|\blean\b|kaizen|root.cause|corrective action|\bcapa\b|\bsops?\b|standardi[sz]\w*|prozess\w*|optimier\w*|efficien\w*/gi,
    data:        /\bkpis?\b|dashboards?|report\w*|analy(tics|sis|se|ze|tical)\w*|data.driven|metrics|excel|kennzahl\w*|power ?bi|tableau/gi,
    finance:     /\bp&l\b|budget\w*|cost\w*|margin\w*|profitab\w*|kosten\w*|controlling/gi,
    project:     /projects?|programme?s?|milestone\w*|stakeholder\w*|cross.functional|projekt\w*|\bpmo\b|implementation/gi,
    software:    /software|automat\w*|\bai\b|\bki\b|no.?code|low.?code|react|typescript|javascript|firebase|workflows?|internal tools?|digitali[sz]\w*|llms?|\bapps?\b/gi,
    design:      /mechanical|\bcad\b|solidworks|inventor|solid edge|autocad|design engineer\w*|drawings?|toleranc\w*|gd&t|konstrukt\w*|maschinenbau|hvac/gi,
    production:  /manufactur\w*|production|\bcnc\b|machining|assembly|fertigung\w*|produktion\w*|shop.?floor|tooling|fixtures?/gi,
    printing:    /3d.?(print\w*|druck\w*)|additive|\bfdm\b|\bdlp\b|\bsla\b print\w*/gi,
    sales:       /business develop\w*|sales|commercial|revenue|pipeline|new business|account manage\w*|vertrieb\w*|lead generation|deals?|b2b/gi,
    customer:    /customers?|clients?|customer success|account manage\w*|onboarding|retention|kunden\w*|complaints?/gi,
  };

  const J = (o) => o; // keeps the data below readable

  // Each bullet: themes it proves, a base weight, and optional wordings by theme.
  const ROLES = [
    J({ id: 'city', title: 'City Manager NRW', dates: '09/2026 – Present', org: 'Bella & Bona GmbH, Remscheid, Germany', min: 3, max: 5, bullets: [
      { t: { launch: 3, project: 2, procurement: 1, food: 1 }, w: 2,
        text: "Launched the company's new region. Managed the set-up of a production kitchen for 400 dishes a day, including business registration, suppliers and more than 90 items of equipment.",
        alt: {
          procurement: 'Organised the suppliers and more than 90 items of equipment for a new production kitchen (400 dishes a day) when launching the company\'s new region.',
          project: 'Managed the launch of a new region as a project: business registration, suppliers, more than 90 items of equipment and the set-up of a production kitchen for 400 dishes a day.',
          production: 'Set up a production site for 400 dishes a day in a new region, including business registration, suppliers and more than 90 items of equipment.',
        } },
      { t: { leadership: 3, supply: 1, food: 1, logistics: 1 }, w: 2, text: 'Lead a team of 30 in kitchen, supply chain and delivery.' },
      { t: { routing: 3, threepl: 2, logistics: 2, procurement: 1 }, w: 1,
        text: 'Plan the delivery routes across the region and negotiate rates with the external logistics company.',
        alt: { procurement: 'Negotiate rates with the external logistics company and plan the delivery routes across the region.' } },
      { t: { planning: 3, warehouse: 3, procurement: 2, supply: 2, software: 1 }, w: 1,
        text: 'Order ingredients every week based on the sales forecast, using an inventory planner I built.',
        alt: { software: 'Built an inventory planner that turns the sales forecast into the weekly ingredient order, and use it every week.' } },
      { t: { finance: 3, data: 2, software: 1 }, w: 1,
        text: 'Track what each dish really costs (food, logistics, staff, energy) in a P&L tool I also built.',
        alt: { software: 'Built a P&L tool that shows what each dish really costs (food, logistics, staff, energy).' } },
    ] }),
    J({ id: 'qa', title: 'Operations Specialist & QA Manager', dates: '03/2026 – 08/2026', org: 'Bella & Bona GmbH, Berlin, Germany', min: 1, max: 3, bullets: [
      { t: { quality: 3, food: 3 }, w: 1, text: 'Responsible for food safety (HACCP) in the Berlin kitchen.' },
      { t: { process: 3, quality: 2, customer: 2 }, w: 1,
        text: 'Looked into customer complaints and quality incidents, found the root cause and changed the process so the same mistake would not happen again.',
        alt: { customer: 'Looked into customer complaints, found the root cause and changed the process so the same mistake would not happen again.' } },
      { t: { software: 3, quality: 2, food: 1, process: 1 }, w: 1, text: 'Built the quality check app that the Berlin and Munich kitchens use.' },
    ] }),
    J({ id: 'log', title: 'Logistics Manager', dates: '10/2025 – 02/2026', org: 'Bella & Bona GmbH, Berlin and Munich, Germany', min: 2, max: 4, bullets: [
      { t: { threepl: 3, logistics: 2, procurement: 1, leadership: 1 }, w: 2,
        text: 'Managed 12 external delivery companies (3PL) in two cities.' },
      { t: { logistics: 3, threepl: 1, quality: 1, customer: 1 }, w: 2,
        text: 'Kept on-time delivery (OTIF) above 97.5% and the delivery rating at 9.3 out of 10.' },
      { t: { finance: 3, process: 1, logistics: 1, procurement: 1 }, w: 2,
        text: 'Reduced logistics costs by about 30% compared with the year before.' },
      { t: { data: 3, software: 2, process: 1 }, w: 1,
        text: 'Built the KPI dashboard that the managing directors use in their weekly review, and automated the daily KPI reports.' },
    ] }),
    J({ id: 'coord', title: 'Logistics Coordinator', dates: '05/2025 – 09/2025', org: 'Bella & Bona GmbH, Berlin, Germany', min: 1, max: 2, bullets: [
      { t: { routing: 3, warehouse: 2, logistics: 2 }, w: 1, text: 'Planned routes, dispatch, drivers and warehouse work every day.' },
      { t: { process: 3, routing: 1, project: 1 }, w: 1, text: 'Wrote the dispatch procedure (SOP) that the whole company now follows.' },
    ] }),
    J({ id: 'driver', title: 'Driver', dates: '01/2025 – 04/2025', org: 'Bella & Bona GmbH, Berlin, Germany', min: 1, max: 1, bullets: [
      { t: { logistics: 1 }, w: 0, text: 'Delivered catering orders to office customers in Berlin.' },
    ] }),
    J({ id: 'et', title: 'Design Engineer, later Business Development Manager', dates: '03/2018 – 10/2024', org: 'Engineering Technique, India', min: 2, max: 3, bullets: [
      { t: { production: 3, design: 2, procurement: 2, planning: 1, leadership: 1, project: 1 }, w: 2,
        text: 'Ran the machine-building division until April 2021: design, procurement, CNC parts, production planning and dispatch of welding machines.',
        alt: {
          procurement: 'Ran the machine-building division until April 2021, including procurement, CNC parts and production planning for welding machines, from design to dispatch.',
          project: 'Ran the machine-building division until April 2021 and took each welding machine from design through procurement and production to dispatch.',
        } },
      { t: { printing: 3, design: 2, production: 1, launch: 1 }, w: 1,
        text: 'Took the company from importing 3D printers to designing and building its own (FDM and DLP).' },
      { t: { sales: 3, customer: 3, printing: 1, procurement: 1 }, w: 1,
        text: 'From 2022 responsible for 3D printer sales, from finding customers and giving demos to orders, service and supplier development.',
        alt: { customer: 'From 2022 looked after 3D printer customers from the first contact and demo to the order and service, and developed suppliers.' } },
    ] }),
    J({ id: 'kd', title: 'Design Engineer', dates: '07/2016 – 01/2018', org: 'Kustomind Design LLP, India', min: 1, max: 2, bullets: [
      { t: { design: 3 }, w: 1, text: 'Designed HVAC enclosures for Larsen & Toubro and belt conveyors for Minipan in Italy (Autodesk Inventor).' },
      { t: { design: 2, production: 1 }, w: 0, text: 'Reverse-engineered components for Mahindra & Mahindra (Solid Edge).' },
    ] }),
  ];

  // Skill, themes it belongs to, words in the ad that should pull it forward
  const SKILLS = {
    Operations: { t: ['logistics', 'supply', 'warehouse', 'procurement', 'planning', 'routing', 'threepl'], items: [
      ['supply chain', /supply.chain|lieferkette/i], ['logistics', /logisti/i], ['route planning', /\brout(es?|ing)\b|touren/i], ['dispatch', /dispatch|dispo/i],
      ['3PL management', /3pl|carrier|service provider|dienstleister/i], ['inventory', /inventory|stock|bestand|lager/i], ['procurement', /procure|purchas|sourcing|einkauf|beschaff|buyer/i],
      ['supplier negotiation', /negotiat|supplier|vendor|lieferant|verhandl/i], ['forecasting', /forecast|demand|prognose/i], ['cost control', /cost|budget|kosten/i], ['P&L tracking', /p&l|profit|margin|ebit/i] ] },
    Management: { t: ['leadership', 'project', 'process', 'data', 'launch'], items: [
      ['team leadership', /team|leader|führung|people manag/i], ['project management', /project|program|projekt/i], ['process improvement', /process|improve|prozess|lean|kaizen|efficien/i],
      ['stakeholder management', /stakeholder|cross.functional/i], ['KPI reporting', /kpi|report|dashboard|metric|kennzahl/i] ] },
    Quality: { t: ['quality', 'food'], items: [
      ['HACCP', /haccp|food safety|hygiene|lebensmittel/i], ['standard operating procedures (SOP)', /\bsop|procedure|work instruction|standardi/i], ['root cause analysis', /root.cause|ursach|8d/i], ['corrective actions (CAPA)', /capa|corrective/i] ] },
    Engineering: { t: ['design', 'production', 'printing'], items: [
      ['SolidWorks (CSWP)', /solidworks|\bcad\b/i], ['Autodesk Inventor', /inventor|\bcad\b/i], ['Solid Edge', /solid edge|\bcad\b/i], ['AutoCAD', /autocad|\bcad\b/i],
      ['production planning', /production plan|manufactur|fertigung|produktion/i], ['CNC parts', /\bcnc\b|machin(ing|ed|ist)/i], ['3D printing (FDM, DLP)', /3d|additive/i], ['machine design', /machine design|mechanical design|design engineer|konstrukt/i] ] },
    'Sales and customers': { t: ['sales', 'customer'], items: [
      ['finding customers', /new business|leads\b|lead generation|prospect|acquisition|acquire|neukunden/i], ['product demos', /demo|present/i], ['order handling', /customer orders?|order (management|process|handling)|auftrag/i], ['after-sales service', /customer (service|support)|after.sales|kundenservice/i], ['supplier development', /supplier|partner/i] ] },
    Software: { t: ['software', 'data'], items: [
      ['Excel', /excel|spreadsheet/i], ['React', /\breact\b|front.?end/i], ['TypeScript', /typescript|javascript/i], ['Firebase', /firebase|google cloud|\bgcp\b|databases?\b/i], ['Gemini API', /gemini|\bllms?\b|\bai\b|genai/i], ['GitHub', /\bgit(hub|lab)?\b/i], ['Apicbase', /apicbase|recipe|food cost/i] ] },
  };

  const TRACKS = {
    ops:         { label: 'Operations and logistics', head: 'City Manager, Operations and Logistics', t: { logistics: 1, routing: 1, supply: 1, warehouse: 1, threepl: 1, launch: .6, leadership: .6 }, title: /operation|logist|supply|fleet|transport|city|area|regional|site|fulfil|warehouse|delivery|dispo|lager|general manager/i },
    procurement: { label: 'Procurement', head: 'City Manager, Procurement and Supply Chain', t: { procurement: 2, planning: .6, supply: .5 }, title: /procure|purchas|sourcing|buyer|einkauf|einkäufer|category manager|supplier|inventory|beschaff/i },
    quality:     { label: 'Quality and process', head: 'Operations and Quality Manager', t: { quality: 1.4, food: 1, process: .7 }, title: /quality|qualität|\bqa\b|fsqa|food safety|excellence|process|continuous improvement|icqa|regulatory/i },
    engineering: { label: 'Engineering and production', head: 'Mechanical Engineer, Design and Production', t: { design: 1.6, production: 1, printing: 1.4 }, title: /engineer|mechanical|design|cad|drafting|manufactur|production|technician|additive|3d|konstrukt|ingenieur/i },
    project:     { label: 'Projects', head: 'City Manager, Projects and Operations', t: { project: 1.1, launch: .8, process: .4 }, title: /project|program|pmo|projekt|chief of staff|founders? associate|strategy|implementation|transformation/i },
    sales:       { label: 'Sales and customers', head: 'Business Development and Operations Manager', t: { sales: 1.3, customer: .8 }, title: /sales|business develop|account|customer|gtm|commercial|partner|vertrieb|growth|revenue/i },
    software:    { label: 'Automation and tools', head: 'Operations Manager and Internal Tool Builder', t: { software: 1.3, data: .7 }, title: /automation|\bai\b|\bki\b|tools|digital|solutions/i },
  };

  const INTRO = {
    ops: "I run Bella & Bona's catering operations in North Rhine-Westphalia: a production kitchen in Remscheid, a team of 30 and lunch deliveries to companies from Bonn to Dortmund.",
    procurement: "I run Bella & Bona's operations in North Rhine-Westphalia, where I organised the suppliers and more than 90 items of equipment for a new kitchen and order the ingredients every week from the sales forecast.",
    quality: "I run Bella & Bona's catering operations in North Rhine-Westphalia, with a team of 30, and before that was responsible for food safety (HACCP) in the Berlin kitchen.",
    engineering: 'I am a mechanical engineer with eight years in India in design, production and 3D printing. Today I run a production kitchen and a team of 30 at Bella & Bona in North Rhine-Westphalia.',
    project: "I launched and now run Bella & Bona's new region in North Rhine-Westphalia: a production kitchen for 400 dishes a day, a team of 30 and lunch deliveries from Bonn to Dortmund.",
    sales: "I run Bella & Bona's catering operations in North Rhine-Westphalia, with a team of 30. Before that I sold 3D printers in India, from finding customers and giving demos to orders and service.",
    software: "I run Bella & Bona's catering operations in North Rhine-Westphalia, with a team of 30, and I build the tools we need myself: a KPI dashboard, a quality check app, an inventory planner and a P&L tool.",
  };

  // Proof sentences for the profile. The two or three that fit the ad best are used.
  const PROOF = [
    { id: 'log', t: { logistics: 2, threepl: 2, routing: 1, finance: 1 }, not: [], s: 'As Logistics Manager I managed 12 external delivery companies in Berlin and Munich, kept on-time delivery above 97.5% and cut logistics costs by about 30%.' },
    { id: 'career', t: { leadership: 2, logistics: .5, routing: .5 }, not: [], s: 'I joined as a driver in January 2025 and worked my way up through logistics and quality.' },
    { id: 'launch', t: { launch: 2.5, project: 1.5 }, not: ['project', 'procurement'], s: 'I managed the set-up of our new kitchen from the start, including business registration, suppliers and more than 90 items of equipment.' },
    { id: 'quality', t: { quality: 2, food: 2, process: 1 }, not: ['quality'], s: 'As QA Manager in Berlin I was responsible for HACCP, found the root cause of incidents and changed the process behind them.' },
    { id: 'process', t: { process: 2, quality: 1 }, not: [], s: 'I wrote the dispatch procedure the whole company follows, and as QA Manager I found the root cause of incidents and changed the process behind them.' },
    { id: 'proc', t: { procurement: 2.2, production: 1, planning: 1 }, not: [], s: 'In India I ran a machine-building division, including procurement, CNC parts and production planning.' },
    { id: 'eng', t: { design: 2, production: 1.2, printing: 2 }, not: ['engineering'], s: 'I am also a mechanical engineer with eight years in design, production and 3D printing.' },
    { id: 'cad', t: { design: 2.4, printing: 1 }, only: ['engineering'], s: 'I am a Certified SolidWorks Professional and have also designed in Autodesk Inventor, Solid Edge and AutoCAD.' },
    { id: 'print', t: { printing: 3 }, only: ['engineering', 'sales', 'project'], s: 'I took my last company from importing 3D printers to designing and building its own (FDM and DLP).' },
    { id: 'sales', t: { sales: 2, customer: 1.4 }, not: ['sales'], s: 'From 2022 I was responsible for 3D printer sales in India, from finding customers to orders and service.' },
    { id: 'tools', t: { software: 1.8, data: 1.6 }, not: ['software'], s: 'When a tool is missing, I build it: a KPI dashboard, a quality check app, an inventory planner and a P&L tool.' },
    { id: 'stack', t: { software: 3 }, only: ['software'], s: 'I build with React, TypeScript, Firebase and the Gemini API.' },
  ];

  // Things ads often ask for that are NOT on the CV. Shown in CV Studio, never written into the CV.
  const GAPS = [
    ['German above A2', /(fluent|fließend\w*|verhandlungssicher\w*|sehr gute|gute|business.level|native|proficien\w*|B1|B2|C1|C2)[^.;\n]{0,40}\b(german|deutsch\w*)|\b(german|deutsch\w*)\b[^.;\n]{0,25}(B1|B2|C1|C2|fluent|native|required|mandatory|fließend|verhandlungssicher)|deutschkenntnisse/i],
    ['Dutch', /(fluent|proficien\w*|native|mandatory|required)[^.;\n]{0,30}\bdutch\b|\bdutch\b[^.;\n]{0,25}(required|mandatory|fluent)/i],
    ['French', /(fluent|native|proficien\w*)[^.;\n]{0,30}\bfrench\b/i],
    ['SAP', /\bSAP\b/], ['ERP system', /\bERP\b/], ['WMS / TMS', /\b(WMS|TMS)\b/], ['Six Sigma', /six sigma/i], ['Lean', /\blean\b/i], ['SQL', /\bSQL\b/], ['Python', /\bpython\b/i],
    ['Power BI / Tableau', /power ?bi|tableau|looker/i], ['CRM (HubSpot, Salesforce)', /hubspot|salesforce|\bCRM\b/i], ['Customs / Incoterms', /incoterm|customs|zoll/i], ['Ocean or air freight', /ocean freight|sea freight|air freight|seefracht|luftfracht/i],
    ['IFS / BRC / FSSC audits', /\b(IFS|BRC|FSSC|GFSI)\b/], ['ISO 9001 / EN 9100', /iso ?9001|en ?9100|as9100/i], ['FMEA / SPC', /p?fmea|\bspc\b/i], ['GD&T', /gd&t/i], ['PMP / PRINCE2 / Scrum', /\bPMP\b|prince2|scrum/i],
    ['Consulting background', /consult(ing|ancy) (background|experience|firm)|(top.tier|tier.?1|strategy) consult/i], ["Master's degree", /master.?s? degree (is )?required/i], ['Security clearance', /security clearance|sicherheitsüberprüfung/i],
  ];

  // ─── Read the ad ──────────────────────────────────────────────
  function cleanText(t) {
    t = String(t || '');
    for (let i = 0; i < 2; i++) t = t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&rsquo;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
    return t.replace(/<li[^>]*>/gi, '\n- ').replace(/<\/?(p|div|h\d|ul|ol|br|tr)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
      .replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function readAd(job) {
    const title = cleanText(job.title), jd = cleanText(job.jd);
    const need = Object.create(null); let max = 0;
    for (const [k, re] of Object.entries(THEMES)) {
      const inTitle = (title.match(re) || []).length, inJd = (jd.match(re) || []).length;
      need[k] = Math.log2(1 + inJd) + (inTitle ? 3 : 0);
      max = Math.max(max, need[k]);
    }
    for (const k in need) need[k] = max ? need[k] / max : 0;
    let track = 'ops', best = -1;
    for (const [k, tr] of Object.entries(TRACKS)) {
      let s = 0, w = 0;
      for (const t in tr.t) { s += tr.t[t] * need[t]; w += tr.t[t]; }
      s = s / w + (tr.title.test(title) ? .55 : 0);
      // "Operations Engineer" is engineering, "Quality Manager" is quality, not plain operations
      if (k === 'ops' && /engineer|quality|procure|sourcing|buyer|project|program|sales|excellence|process|supplier/i.test(title)) s -= .3;
      if (k === 'software' && !tr.title.test(title)) s -= .35;
      if (k === 'engineering') s += /(design|mechanical|manufactur\w*|production|additive)\b.*(engineer|draft)|(engineer|draft)\w*.*(design|mechanical|manufactur)/i.test(title) ? .35 : tr.title.test(title) ? 0 : -.2;
      if (s > best) { best = s; track = k; }
    }
    return { title, jd, need, track };
  }

  // 'required' (above A2), 'plus' or 'not_mentioned', from the ad text and the languageReq note
  function germanNeed(job) {
    const note = cleanText(job.languageReq), jd = cleanText(job.jd), text = cleanText(job.title) + '\n' + jd + '\n' + note;
    // a clear note wins over guessing from the text
    if (/german is a plus/i.test(note)) return 'plus';
    if (/^english( is enough)?$/i.test(note)) return 'not_mentioned';
    if (/no german|german (is )?not (required|needed|necessary)|english.only/i.test(text)) return 'not_mentioned';
    const soft = /plus|bonus|advantag|nice.to.have|beneficial|preferred|desirable|not a (must|blocker)|von vorteil|helpful|\basset\b|optional|german or english|english or german|not stated|not specified/i;
    let plus = false;
    const hard = /(fluent|fluency|proficien\w*|business.level|native|excellent|very good|strong|good|professional|speak|written|skills?|C1|C2|B1|B2)[^.;\n]{0,60}\b(german|deutsch\w*)\b|\b(german|deutsch\w*)\b[^.;\n]{0,40}(required|mandatory|must|fluent|native|B1|B2|C1|C2|proficien|speaking|expected)|(german|deutsch) (and|&|und|\/|\+) (english|englisch)|(english|englisch) ?(and|&|und|\/|\+|as well as) ?(german|deutsch)|deutschkenntnisse|verhandlungssicher\w* deutsch/gi;
    for (const m of text.matchAll(/\b(german|deutsch(?!land|e bahn|e bank)\w*)\b/gi)) {
      const near = text.slice(Math.max(0, m.index - 90), m.index + 70).split('\n').find((l) => /german|deutsch/i.test(l)) || '';
      hard.lastIndex = 0;
      if (soft.test(near)) plus = true; else if (hard.test(near)) return 'required';
    }
    // an ad written in German is a German-speaking job unless it says otherwise
    const de = (jd.match(/\b(und|wir|du|sie|für|mit|dein|ihre|eine|zur|bei)\b/gi) || []).length, en = (jd.match(/\b(and|we|you|the|for|with|your|our|to)\b/gi) || []).length;
    if (de > 8 && de > en) return 'required';
    return plus ? 'plus' : 'not_mentioned';
  }

  const fit = (tags, need) => Object.entries(tags).reduce((s, [t, w]) => s + w * (need[t] || 0), 0);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function yearsAsked(text) {
    const out = []; const re = /(\d{1,2})\s*\+?\s*(?:-|–|to|bis)?\s*(\d{1,2})?\s*\+?\s*(?:years|yrs|jahre)/gi; let m;
    while ((m = re.exec(text))) {
      const n = +m[1], around = text.slice(Math.max(0, m.index - 70), m.index + 110);
      if (n >= 1 && n <= 15 && /experien|erfahrung|track record|background/i.test(around)) out.push(n);
    }
    return out.length ? Math.max(...out) : null;
  }

  // ─── Build the CV for one job ─────────────────────────────────
  function buildModel(job) {
    const ad = readAd(job), { need, track } = ad, hay = ad.title + '\n' + ad.jd;

    const roles = ROLES.map((r) => {
      const scored = r.bullets.map((b, i) => ({ b, i, s: fit(b.t, need) + b.w * .35 })).sort((x, y) => y.s - x.s || x.i - y.i);
      const top = scored[0].s || 1;
      const keep = scored.filter((x, i) => i < r.min || (i < r.max && x.s > top * .22));
      return { id: r.id, title: r.title, dates: r.dates, org: r.org, bullets: keep.map(({ b }) => {
        let text = b.text, bs = 0;
        for (const [t, alt] of Object.entries(b.alt || {})) if (need[t] > .55 && need[t] > bs) { bs = need[t]; text = alt; }
        return text;
      }) };
    });

    const proofs = PROOF.filter((p) => !(p.not || []).includes(track) && (!p.only || p.only.includes(track)))
      .map((p) => ({ ...p, v: fit(p.t, need) })).sort((a, b) => b.v - a.v);
    const chosen = []; const clash = { quality: 'process', process: 'quality', proc: 'eng', eng: 'proc' };
    for (const p of proofs) { if (chosen.length === 3) break; if (chosen.some((c) => clash[c.id] === p.id)) continue; chosen.push(p); }
    const profile = [INTRO[track], ...chosen.map((p) => p.s)].join(' ');

    const skills = Object.entries(SKILLS).map(([name, g]) => {
      const items = g.items.map(([label, re], i) => ({ label, i, hit: re.test(hay) })).sort((a, b) => b.hit - a.hit || a.i - b.i);
      const v = Math.max(...g.t.map((t) => need[t])) + items.filter((x) => x.hit).length / items.length;
      return { name, v, items };
    }).filter((g) => g.name !== 'Sales and customers' || need.sales > .35 || need.customer > .5 || track === 'sales')
      .sort((a, b) => b.v - a.v).map((g) => ({ name: g.name, items: g.items.map((x) => x.label), hits: g.items.filter((x) => x.hit).map((x) => x.label) }));

    const matched = [...new Set(skills.flatMap((g) => g.hits))];
    const gaps = GAPS.filter(([, re]) => re.test(hay)).map(([g]) => g).filter((g) => g !== 'German above A2');
    if (germanNeed(job) === 'required') gaps.unshift('German above A2');
    const years = yearsAsked(ad.jd);
    if (years && years >= 4) gaps.unshift(`${years}+ years of experience in the field`);

    return { version: VERSION, track, trackLabel: TRACKS[track].label, name: PERSON.name, headline: TRACKS[track].head,
      contact: [PERSON.location, PERSON.phone, PERSON.email, PERSON.linkedin, PERSON.portfolio],
      profile, roles, skills: skills.map(({ name, items }) => ({ name, items: cap(items.join(', ')) })),
      education: { title: 'Bachelor of Engineering, Mechanical Engineering', dates: '2012 – 2016', org: 'Gujarat Technological University, India' },
      certificates: 'Certified SolidWorks Professional (CSWP), Dassault Systèmes',
      languages: PERSON.languages, matched, gaps, german: germanNeed(job), thinJd: ad.jd.length < 400 };
  }

  function fileName(job) {
    const part = (s, n) => cleanText(s).replace(/\(.*?\)|\[.*?\]/g, ' ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(new RegExp(`^(.{0,${n}})(_.*)?$`), '$1').slice(0, n);
    return `Harsh_Patel_CV_${part(job.company, 28) || 'Company'}_${part(job.title, 40) || 'Role'}.docx`;
  }

  // ─── Output: web page (CV Studio sheet) ───────────────────────
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function toHtml(m) {
    const e = 'contenteditable="true"';
    const entry = (r) => `<div class="job-entry" data-cv="role"><div class="job-header"><span class="job-title" ${e}>${esc(r.title)}</span><span class="job-date" ${e}>${esc(r.dates)}</span></div>
      <div class="job-description" ${e}>${esc(r.org)}</div><ul ${e}>${r.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>`;
    return `<div class="page-break-indicator indicator-page-1" data-label="End of A4 Page 1"></div>
      <div class="page-break-indicator indicator-page-2" data-label="End of A4 Page 2"></div>
      <h1 ${e} data-cv="name">${esc(m.name)}</h1>
      <div class="cv-headline" ${e} data-cv="headline">${esc(m.headline)}</div>
      <div class="contact-info" ${e} data-cv="contact">${m.contact.map(esc).join(' &nbsp;|&nbsp; ')}</div>
      <h2>Profile</h2><p ${e} data-cv="profile">${esc(m.profile)}</p>
      <h2>Skills</h2>${m.skills.map((s) => `<p class="cv-skill" ${e} data-cv="skill"><strong>${esc(s.name)}:</strong> ${esc(s.items)}</p>`).join('')}
      <h2>Work Experience</h2>${m.roles.map(entry).join('')}
      <h2>Education</h2><div class="edu-entry" data-cv="education"><div class="edu-header"><span class="job-title" ${e}>${esc(m.education.title)}</span><span class="edu-date" ${e}>${esc(m.education.dates)}</span></div><div class="job-description" ${e}>${esc(m.education.org)}</div></div>
      <h2>Certificates</h2><p ${e} data-cv="certificates">${esc(m.certificates)}</p>
      <h2>Languages</h2><p ${e} data-cv="languages">${esc(m.languages)}</p>`;
  }

  // Reads the (edited) sheet back, so Word files contain the edits made on screen
  function fromSheet(sheet) {
    const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
    const one = (k) => sheet.querySelector(`[data-cv="${k}"]`);
    if (!one('name')) return null;
    const role = (el) => ({ title: txt(el.querySelector('.job-title')), dates: txt(el.querySelector('.job-date,.edu-date')), org: txt(el.querySelector('.job-description')), bullets: [...el.querySelectorAll('li')].map(txt).filter(Boolean) });
    return { name: txt(one('name')), headline: txt(one('headline')), contact: txt(one('contact')).split('|').map((s) => s.trim()).filter(Boolean), profile: txt(one('profile')),
      roles: [...sheet.querySelectorAll('[data-cv="role"]')].map(role), education: role(one('education')), certificates: txt(one('certificates')),
      skills: [...sheet.querySelectorAll('[data-cv="skill"]')].map((el) => { const t = txt(el), i = t.indexOf(':'); return { name: t.slice(0, i), items: t.slice(i + 1).trim() }; }), languages: txt(one('languages')) };
  }

  // ─── Output: Word document ────────────────────────────────────
  function toDocx(m, docx) {
    const { Document, Paragraph, TextRun, AlignmentType, BorderStyle, TabStopType, LevelFormat } = docx;
    const FONT = 'Arial', INK = '1A1A1A', MID = '595959', NAVY = '1A1A2E';
    const run = (text, o = {}) => new TextRun({ text, font: FONT, size: 20, color: INK, ...o });
    const h = (t) => new Paragraph({ heading: 'Heading1', keepNext: true, spacing: { before: 180, after: 70 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: NAVY, space: 2 } }, children: [run(t.toUpperCase(), { bold: true, size: 20, color: NAVY })] });
    const head = (r) => [
      new Paragraph({ keepNext: true, spacing: { before: 90, after: 0 }, tabStops: [{ type: TabStopType.RIGHT, position: 9900 }], children: [run(r.title, { bold: true, size: 21 }), run('\t' + r.dates, { color: MID, size: 19 })] }),
      new Paragraph({ keepNext: !!(r.bullets && r.bullets.length), spacing: { after: 30 }, children: [run(r.org, { italics: true, color: MID, size: 19 })] })];
    const p = (t, o = {}) => new Paragraph({ spacing: { after: 40 }, ...o, children: [run(t)] });
    const children = [
      new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 20 }, children: [run(m.name, { bold: true, size: 40, color: NAVY })] }),
      new Paragraph({ spacing: { after: 40 }, children: [run(m.headline, { size: 23, color: MID })] }),
      new Paragraph({ spacing: { after: 60 }, children: [run(m.contact.slice(0, 3).join('  |  '), { size: 18, color: MID }), run(m.contact.slice(3).join('  |  '), { size: 18, color: MID, break: 1 })] }),
      h('Profile'), p(m.profile),
      h('Skills'), ...m.skills.map((s) => new Paragraph({ spacing: { after: 30 }, children: [run(s.name + ': ', { bold: true }), run(s.items)] })),
      h('Work Experience'),
      ...m.roles.flatMap((r) => [...head(r), ...r.bullets.map((b) => new Paragraph({ numbering: { reference: 'dots', level: 0 }, spacing: { after: 20 }, children: [run(b)] }))]),
      h('Education'), ...head(m.education),
      h('Certificates'), p(m.certificates),
      h('Languages'), p(m.languages),
    ];
    return new Document({ creator: 'Harshkumar Patel', title: `CV ${m.name}`, styles: { default: { document: { run: { font: FONT, size: 20 } } } },
      numbering: { config: [{ reference: 'dots', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 200 } } } }] }] },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 850, bottom: 850, left: 1000, right: 1000 } } }, children }] });
  }

  return { VERSION, PERSON, TRACKS, cleanText, readAd, germanNeed, buildModel, fileName, toHtml, fromSheet, toDocx, yearsAsked };
});

// ─── Command line: build CVs straight into the database ─────────
if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  const DB = 'https://bellabona-logistic-default-rtdb.europe-west1.firebasedatabase.app/career-ops';
  const Engine = module.exports, docx = require('docx');
  const call = async (path, method = 'GET', body) => {
    const r = await fetch(`${DB}/${path}.json`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${method} ${path}: HTTP ${r.status}`);
    return r.json();
  };
  (async () => {
    const args = process.argv.slice(2), one = args.includes('--job') ? args[args.indexOf('--job') + 1] : null;
    const jobs = one ? { [one]: await call(`jobs/${one}`) } : await call('jobs');
    // CVs that were already sent stay as they were
    const todo = Object.entries(jobs || {}).filter(([, j]) => j && j.title && j.company && (one || !['applied', 'interview', 'offer', 'rejected'].includes(j.status)) && (one || args.includes('--all') || !j.status || j.status === 'new'));
    let ok = 0;
    for (const [id, job] of todo) {
      try {
        const m = Engine.buildModel(job), b64 = await docx.Packer.toBase64String(Engine.toDocx(m, docx));
        await call(`cvs/${id}/docx`, 'PUT', { docx: b64, filename: Engine.fileName(job), savedAt: new Date().toISOString(), track: m.track, engine: Engine.VERSION, matched: m.matched, gaps: m.gaps });
        const patch = { cvGeneratedAt: new Date().toISOString() };
        if (!job.status || job.status === 'new') patch.status = 'cv_ready';
        await call(`jobs/${id}`, 'PATCH', patch);
        ok++;
      } catch (e) { console.error(`FAILED ${id} ${job.company}: ${e.message}`); }
    }
    console.log(`Done: ${ok} of ${todo.length} CVs built.`);
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
