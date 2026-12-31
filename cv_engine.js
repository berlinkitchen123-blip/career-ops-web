/**
 * CV Engine v3 - Career-Ops
 *
 * Builds one CV and one cover letter per job from the job description: it
 * scores the ad against Harsh's real experience, then chooses and orders what
 * to show. It only ever uses the FACTS below. Nothing is invented, and what
 * the ad asks for but the CV can't show is returned as "gaps".
 *
 * The layout is made for applicant tracking systems (ATS): one column, real
 * headings and bullets, standard section names, no tables, images or text boxes.
 *
 * In the browser (index.html / cv-studio.html):  window.CVEngine
 * In Node (needs: npm i docx@9.5.1):
 *   node cv_engine.js                 CV and letter for all jobs with status "new"
 *   node cv_engine.js --all           rebuild every job that isn't applied yet
 *   node cv_engine.js --job <jobId>   rebuild one job
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CVEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = 3;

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
    warehouse:   /warehous\w*|inventory|\bstock\b(?! option)|\blager\w*|bestand\w*|kommission\w*/gi,
    procurement: /procure\w*|sourcing|purchas\w*|buyers?|suppliers?|vendors?|negotiat\w*|einkauf\w*|einkäufer\w*|lieferant\w*|beschaff\w*|\brf[qpi]s?\b/gi,
    planning:    /forecast\w*|demand plan\w*|capacity plan\w*|production plan\w*|supply plan\w*|bedarfsplan\w*|produktionsplan\w*|scheduling/gi,
    launch:      /launch\w*|expansion|new (market|region|site|city|cities)|set.?up|ramp.?up|greenfield|roll.?out|scal(e|ing)|from scratch|aufbau/gi,
    leadership:  /lead(ing)? (a |the |an )?(\w+ ){0,3}team|team lead\w*|people manage\w*|manage (a |the )?(\w+ ){0,2}team|leadership|coach\w*|führung\w*|teamleit\w*|shift (plan|lead|manage)\w*|(build|grow|scale|hire|develop)\w* (a |the |your |our )?(\w+ ){0,2}teams?/gi,
    quality:     /quality|\bqa\b|\bqc\b|audit\w*|complian\w*|non.?conform\w*|qualität\w*|iso ?\d+/gi,
    food:        /food|haccp|kitchen|catering|restaurant|hygiene|culinary|meal|grocery|fresh|lebensmittel|küche|gastro\w*/gi,
    process:     /process\w*|continuous improvement|operational excellence|\blean\b|kaizen|root.cause|corrective action|\bcapa\b|\bsops?\b|standardi[sz]\w*|prozess\w*|optimier\w*|efficien\w*/gi,
    data:        /\bkpis?\b|dashboards?|report\w*|analy(tics|sis|se|ze|tical)\w*|data.driven|metrics|excel|kennzahl\w*|power ?bi|tableau/gi,
    finance:     /\bp&l\b|budget\w*|cost\w*|margin\w*|profitab\w*|kosten\w*|controlling/gi,
    project:     /projects?|programme?s?|milestone\w*|stakeholder\w*|cross.functional|projekt\w*|\bpmo\b|implementation/gi,
    software:    /software|automat\w*|\bai\b|\bki\b|no.?code|low.?code|\breact\b|typescript|javascript|firebase|workflows?|internal tools?|digitali[sz]\w*|llms?|\bapps?\b/gi,
    design:      /mechanical|\bcad\b|solidworks|\binventor\b|solid edge|autocad|design engineer\w*|drawings?|toleranc\w*|gd&t|konstrukt\w*|maschinenbau|hvac/gi,
    production:  /manufactur\w*|production|\bcnc\b|machining|assembly|fertigung\w*|produktion\w*|shop.?floor|tooling|fixtures?/gi,
    printing:    /3d.?(print\w*|druck\w*)|additive|\bfdm\b|\bdlp\b|\bsla\b print\w*/gi,
    sales:       /business develop\w*|sales|commercial|revenue|pipeline|new business|account manage\w*|vertrieb\w*|lead generation|\bdeals?\b(?! with)|b2b/gi,
    customer:    /customers?|clients?|customer success|account manage\w*|onboarding|retention|kunden\w*|complaints?/gi,
  };

  const J = (o) => o; // keeps the data below readable

  // Each bullet: themes it proves, a base weight, and optional wordings by theme.
  const ROLES = [
    { title: 'City Manager NRW', dates: '09/2026 – Present', org: 'Bella & Bona GmbH, Remscheid, Germany', min: 4, max: 5, bullets: [
      { t: { launch: 3, project: 2, procurement: 1, food: 1 }, w: 9,
        text: "Launched the company's new region and set up a production kitchen for 400 dishes a day, from business registration and suppliers to more than 90 items of equipment.",
        alt: {
          procurement: "Organised the suppliers and more than 90 items of equipment for a new production kitchen (400 dishes a day) to launch the company's new region.",
          project: 'Managed the launch of a new region end to end: business registration, suppliers, more than 90 items of equipment and a production kitchen for 400 dishes a day.',
        } },
      { t: { leadership: 3, supply: 1, food: 1, logistics: 1 }, w: 7, text: 'Lead a team of 30 across kitchen, supply chain and delivery.' },
      { t: { routing: 3, threepl: 2, logistics: 2, procurement: 1 }, w: 1,
        text: 'Plan the delivery routes across the region and negotiate rates with the external logistics company.',
        alt: { procurement: 'Negotiate rates with the external logistics company and plan the delivery routes across the region.' } },
      { t: { planning: 3, warehouse: 3, procurement: 2, supply: 2, software: 1 }, w: 1,
        text: 'Order ingredients every week from the sales forecast, using a self-built inventory planner.',
        alt: { software: 'Built an inventory planner that turns the sales forecast into the weekly ingredient order.' } },
      { t: { finance: 3, data: 2, software: 1 }, w: 1,
        text: 'Track the full cost of each dish (food, logistics, staff, energy) in a self-built P&L tool.',
        alt: { software: 'Built a P&L tool that shows the full cost of each dish (food, logistics, staff, energy).' } },
    ] },
    { title: 'Operations Specialist & QA Manager', dates: '03/2026 – 08/2026', org: 'Bella & Bona GmbH, Berlin, Germany', min: 2, max: 3, bullets: [
      { t: { quality: 3, food: 3 }, w: 1, text: 'Responsible for food safety (HACCP) in the Berlin kitchen.' },
      { t: { process: 3, quality: 2, customer: 2 }, w: 2,
        text: 'Investigated customer complaints and quality incidents, found the root cause and changed the process to prevent repeats.' },
      { t: { software: 3, quality: 2, food: 1, process: 1 }, w: 1, text: 'Built the quality check app that the Berlin and Munich kitchens use.' },
    ] },
    { title: 'Logistics Manager', dates: '10/2025 – 02/2026', org: 'Bella & Bona GmbH, Berlin and Munich, Germany', min: 3, max: 4, bullets: [
      { t: { finance: 3, process: 1, logistics: 2, procurement: 1 }, w: 3,
        text: 'Cut logistics costs by about 30% compared with the year before.' },
      { t: { logistics: 3, threepl: 1, quality: 1, customer: 1 }, w: 3,
        text: 'Kept on-time delivery (OTIF) above 97.5% and the delivery rating at 9.3 out of 10.' },
      { t: { threepl: 3, logistics: 2, procurement: 1, leadership: 1 }, w: 2,
        text: 'Managed 12 external delivery companies (3PL) in two cities.' },
      { t: { data: 3, software: 2, process: 1 }, w: 1,
        text: 'Built the KPI dashboard that the managing directors use in their weekly review, and automated the daily KPI reports.' },
    ] },
    { title: 'Logistics Coordinator', dates: '05/2025 – 09/2025', org: 'Bella & Bona GmbH, Berlin, Germany', min: 1, max: 2, bullets: [
      { t: { routing: 3, warehouse: 2, logistics: 2 }, w: 1, text: 'Planned routes, dispatch, drivers and warehouse work every day.' },
      { t: { process: 3, routing: 1, project: 1 }, w: 1, text: 'Wrote the dispatch procedure (SOP) that the whole company now follows.' },
    ] },
    { title: 'Driver', dates: '01/2025 – 04/2025', org: 'Bella & Bona GmbH, Berlin, Germany', min: 1, max: 1, bullets: [
      { t: { logistics: 1 }, w: 0, text: 'Delivered catering orders to office customers in Berlin.' },
    ] },
    { title: 'Design Engineer, later Business Development Manager', dates: '03/2018 – 10/2024', org: 'Engineering Technique, India', min: 3, max: 3, bullets: [
      { t: { production: 3, design: 2, procurement: 2, planning: 1, leadership: 1, project: 1 }, w: 2,
        text: 'Ran the machine-building division until April 2021: design, procurement, CNC parts, production planning and dispatch of welding machines.',
        alt: {
          procurement: 'Ran the machine-building division until April 2021, including procurement, CNC parts and production planning for welding machines.',
          project: 'Ran the machine-building division until April 2021 and took each welding machine from design through procurement and production to dispatch.',
        } },
      { t: { printing: 3, design: 2, production: 1, launch: 1 }, w: 1,
        text: 'Took the company from importing 3D printers to designing and building its own (FDM and DLP).' },
      { t: { sales: 3, customer: 3, printing: 1, procurement: 1 }, w: 1,
        text: 'Responsible for 3D printer sales from 2022: finding customers, demos, orders, service and supplier development.' },
    ] },
    { title: 'Design Engineer', dates: '07/2016 – 01/2018', org: 'Kustomind Design LLP, India', min: 1, max: 2, bullets: [
      { t: { design: 3 }, w: 1, text: 'Designed HVAC enclosures for Larsen & Toubro and belt conveyors for Minipan in Italy (Autodesk Inventor).' },
      { t: { design: 2, production: 1 }, w: 0, text: 'Reverse-engineered components for Mahindra & Mahindra (Solid Edge).' },
    ] },
  ];

  // Four of these are shown at the top, so the first look lands on results
  const RESULTS = [
    { id: 'eng', t: { design: 2, production: 1.5, printing: 1 }, w: -3, s: '8 years in mechanical engineering' },
    { id: 'cswp', t: { design: 2 }, w: -3, s: 'Certified SolidWorks Professional' },
    { id: 'printers', t: { printing: 3 }, w: -3, s: 'Own FDM and DLP 3D printers built' },
    { id: 'otd', t: { logistics: 2, customer: .5, quality: .5 }, w: 6, s: '97.5%+ on-time delivery' },
    { id: 'cost', t: { finance: 2, logistics: 1, procurement: 1.5 }, w: 6, s: 'About 30% lower logistics costs' },
    { id: 'team', t: { leadership: 2 }, w: 6, s: 'Team of 30' },
    { id: 'partners', t: { threepl: 3, procurement: 1.5 }, w: 1, s: '12 delivery partners managed' },
    { id: 'region', t: { launch: 2, project: 2 }, w: 3, s: 'New region launched' },
    { id: 'tools', t: { software: 2.5, data: 1 }, w: 1, s: '4 internal tools built' },
    { id: 'haccp', t: { quality: 1.5, food: 2 }, w: -2, s: 'HACCP responsibility' },
    { id: 'rating', t: { customer: 1.5, quality: 1 }, w: 0, s: '9.3/10 delivery rating' },
  ];

  // Skill, themes it belongs to, words in the ad that pull it forward, and the ad's own
  // word for the same skill: many ATS search for the exact term
  const SKILLS = {
    Operations: { t: ['logistics', 'supply', 'warehouse', 'procurement', 'planning', 'routing', 'threepl'], items: [
      ['supply chain', /supply.chain|lieferkette/i, [[/supply chain management/i, 'supply chain management']]], ['logistics', /logisti/i, [[/last.mile/i, 'last-mile logistics']]],
      ['route planning', /\brout(es?|ing)\b|touren/i], ['dispatch', /dispatch|\bdispo(nent\w*|sition)?\b/i], ['3PL management', /3pl|carrier|service provider|dienstleister/i, [[/carrier/i, 'carrier and 3PL management']]],
      ['inventory', /inventory|\bstock\b(?! option)|bestand|\blager/i, [[/inventory management/i, 'inventory management']]], ['procurement', /procure|purchas|sourcing|einkauf|beschaff|buyer/i, [[/procurement/i, 'procurement'], [/purchasing/i, 'purchasing']]],
      ['supplier negotiation', /negotiat|supplier|vendor|lieferant|verhandl/i, [[/supplier management/i, 'supplier management and negotiation'], [/vendor management/i, 'vendor management and negotiation']]],
      ['forecasting', /forecast|demand|prognose/i], ['cost control', /\bcosts?\b|budget|kosten/i, [[/cost (reduction|saving)/i, 'cost reduction']]], ['P&L tracking', /p&l|profitab|margins?\b|\bebit/i] ] },
    Management: { t: ['leadership', 'project', 'process', 'data', 'launch'], items: [
      ['team leadership', /team|leader|führung|people manag/i, [[/people management/i, 'people management']]], ['project management', /project|\bprogram(me)?s?\b|projekt/i],
      ['process improvement', /process|improve|prozess|lean|kaizen|efficien/i, [[/continuous improvement/i, 'continuous improvement'], [/process optimi[sz]ation/i, 'process optimisation']]],
      ['stakeholder management', /stakeholder|cross.functional/i], ['KPI reporting', /kpi|report|dashboard|metric|kennzahl/i, [[/dashboard/i, 'KPI dashboards and reporting']]] ] },
    Quality: { t: ['quality', 'food'], items: [
      ['HACCP', /haccp|food safety|hygiene|lebensmittel/i, [[/food safety/i, 'food safety (HACCP)']]], ['standard operating procedures (SOP)', /\bsop|procedure|work instruction|standardi/i], ['root cause analysis', /root.cause|ursach|8d/i], ['corrective actions (CAPA)', /\bcapa\b|corrective action/i] ] },
    Engineering: { t: ['design', 'production', 'printing'], items: [
      ['SolidWorks (CSWP)', /solidworks|\bcad\b/i], ['Autodesk Inventor', /\binventor\b|\bcad\b/i], ['Solid Edge', /solid edge|\bcad\b/i], ['AutoCAD', /autocad|\bcad\b/i],
      ['production planning', /production plan|manufactur|fertigung|produktion/i], ['CNC parts', /\bcnc\b|machin(ing|ed|ist)/i], ['3D printing (FDM, DLP)', /\b3d\b|additive/i, [[/additive manufacturing/i, 'additive manufacturing (FDM, DLP)']]], ['machine design', /machine design|mechanical design|design engineer|konstrukt/i, [[/mechanical design/i, 'mechanical design']]] ] },
    'Sales and customers': { t: ['sales', 'customer'], items: [
      ['customer acquisition', /new business|leads\b|lead generation|prospect|acquisition|acquire|neukunden/i, [[/business development/i, 'business development']]], ['product demos', /\bdemos?\b|product demonstration/i], ['order handling', /customer orders?|order (management|process|handling)|auftrag/i], ['after-sales service', /customer (service|support)|after.sales|kundenservice/i], ['supplier development', /supplier|partner/i] ] },
    Software: { t: ['software', 'data'], items: [
      ['Excel', /excel|spreadsheet/i], ['React', /\breact\b|front.?end/i], ['TypeScript', /typescript|javascript/i], ['Firebase', /firebase|google cloud|\bgcp\b|databases?\b/i], ['Gemini API', /gemini|\bllms?\b|\bai\b|genai/i], ['GitHub', /\bgit(hub|lab)?\b/i], ['Apicbase', /apicbase|recipe|food cost/i] ] },
  };

  const TRACKS = {
    ops:         { label: 'Operations and logistics', head: 'City Manager | Operations, Logistics and Supply Chain', t: { logistics: 1, routing: 1, supply: 1, warehouse: 1, threepl: 1, launch: .6, leadership: .6 }, title: /operation|logist|supply|fleet|transport|city|area|regional|site|fulfil|warehouse|delivery|dispo|lager|general manager/i },
    procurement: { label: 'Procurement', head: 'City Manager | Procurement and Supply Chain', t: { procurement: 2, planning: .6, supply: .5 }, title: /procure|purchas|sourcing|buyer|einkauf|einkäufer|category manager|supplier|inventory|beschaff/i },
    quality:     { label: 'Quality and process', head: 'City Manager | Quality, Food Safety and Process Improvement', t: { quality: 1.4, food: 1, process: .7 }, title: /quality|qualität|\bqa\b|fsqa|food safety|excellence|process|continuous improvement|icqa|regulatory/i },
    engineering: { label: 'Engineering and production', head: 'Mechanical Engineer | Design, Production and 3D Printing', t: { design: 1.6, production: 1, printing: 1.4 }, title: /engineer|mechanical|design|cad|drafting|manufactur|production|technician|additive|3d|konstrukt|ingenieur/i },
    project:     { label: 'Projects', head: 'City Manager | Project and Operations Management', t: { project: 1.1, launch: .8, process: .4 }, title: /project|program|pmo|projekt|chief of staff|founders? associate|strategy|implementation|transformation/i },
    sales:       { label: 'Sales and customers', head: 'City Manager | Business Development, Customers and Operations', t: { sales: 1.3, customer: .8 }, title: /sales|business develop|account|customer|gtm|commercial|partner|vertrieb|growth|revenue/i },
    software:    { label: 'Automation and tools', head: 'City Manager | Operations, Automation and Internal Tools', t: { software: 1.3, data: .7 }, title: /automation|\bai\b|\bki\b|tools|digital|solutions/i },
  };

  // First sentence of the CV profile
  const INTRO = {
    ops: "City Manager running Bella & Bona's catering operations in North Rhine-Westphalia: a production kitchen, a team of 30 and lunch deliveries to companies from Bonn to Dortmund.",
    procurement: "City Manager responsible for suppliers, weekly ordering and logistics rates at Bella & Bona in North Rhine-Westphalia, with a team of 30 and a production kitchen set up from scratch.",
    quality: "City Manager running Bella & Bona's catering operations in North Rhine-Westphalia with a team of 30, previously QA Manager responsible for food safety (HACCP) in Berlin.",
    engineering: 'Mechanical engineer with eight years of experience in design, production and 3D printing, now running a production kitchen and a team of 30 at Bella & Bona in North Rhine-Westphalia.',
    project: "City Manager who launched and now runs Bella & Bona's new region in North Rhine-Westphalia: a production kitchen for 400 dishes a day, a team of 30 and lunch deliveries from Bonn to Dortmund.",
    sales: "City Manager running Bella & Bona's catering operations in North Rhine-Westphalia with a team of 30, with earlier experience as Business Development Manager for 3D printers.",
    software: "City Manager running Bella & Bona's catering operations in North Rhine-Westphalia with a team of 30, who builds the internal tools the business needs.",
  };

  // Two of these complete the profile: the ones that fit the ad best
  const PROOF = [
    { id: 'log', t: { logistics: 2, threepl: 2, routing: 1, finance: 1 }, s: 'Previously Logistics Manager for Berlin and Munich, responsible for 12 external delivery companies, service quality and cost.' },
    { id: 'career', t: { leadership: 1.6, logistics: .5, routing: .5 }, s: 'Rose from driver to City Manager in under two years, through logistics and quality.' },
    { id: 'launch', t: { launch: 2.5, project: 1.2 }, not: ['project', 'procurement'], s: 'Set up the new kitchen from business registration and suppliers to more than 90 items of equipment.' },
    { id: 'quality', t: { quality: 2, food: 2, process: 1 }, not: ['quality'], s: 'As QA Manager in Berlin, was responsible for HACCP and removed the root causes of quality incidents.' },
    { id: 'process', t: { process: 2, quality: 1 }, s: 'Wrote the dispatch procedure the whole company follows and removed the root causes of customer complaints and quality incidents.' },
    { id: 'proc', t: { procurement: 2.2, production: 1, planning: 1 }, s: 'Earlier ran a machine-building division in India, including procurement, CNC parts and production planning.' },
    { id: 'eng', t: { design: 2, production: 1.2, printing: 2 }, not: ['engineering'], s: 'Mechanical engineer with eight years in design, production and 3D printing.' },
    { id: 'cad', t: { design: 2.4, printing: 1 }, only: ['engineering'], s: 'Certified SolidWorks Professional who has also designed in Autodesk Inventor, Solid Edge and AutoCAD.' },
    { id: 'print', t: { printing: 3 }, only: ['engineering', 'sales', 'project'], s: 'Took a company from importing 3D printers to designing and building its own (FDM and DLP).' },
    { id: 'sales', t: { sales: 2, customer: 1.4 }, s: 'Responsible for 3D printer sales from 2022, from finding customers and demos to orders and service.' },
    { id: 'tools', t: { software: 1.8, data: 1.6 }, s: 'Built the KPI dashboard, quality check app, inventory planner and P&L tool used in the business.' },
  ];

  // ─── Cover letter texts ───────────────────────────────────────
  const LETTER_INTRO = {
    ops: "I run Bella & Bona's catering operations in North Rhine-Westphalia: a production kitchen in Remscheid, a team of 30 and lunch deliveries to companies from Bonn to Dortmund.",
    procurement: "I run Bella & Bona's operations in North Rhine-Westphalia, where I organise suppliers, order the ingredients every week and negotiate rates with our logistics company.",
    quality: "I run Bella & Bona's catering operations in North Rhine-Westphalia with a team of 30, and before that I was QA Manager and responsible for food safety (HACCP) in our Berlin kitchen.",
    engineering: 'I am a mechanical engineer with eight years of experience in design, production and 3D printing. Today I run a production kitchen and a team of 30 at Bella & Bona in North Rhine-Westphalia.',
    project: "I launched and now run Bella & Bona's new region in North Rhine-Westphalia: a production kitchen for 400 dishes a day, a team of 30 and lunch deliveries from Bonn to Dortmund.",
    sales: "I run Bella & Bona's catering operations in North Rhine-Westphalia with a team of 30. Before that I was Business Development Manager for 3D printers.",
    software: "I run Bella & Bona's catering operations in North Rhine-Westphalia with a team of 30, and I build the internal tools we need myself.",
  };

  // Three points for the letter. Only one from each group, so they never overlap.
  const POINTS = [
    { g: 'delivery', t: { logistics: 3, finance: 1, customer: .5 }, label: 'Delivery and cost', s: 'In Berlin and Munich I kept on-time delivery above 97.5% and the delivery rating at 9.3 out of 10, and cut logistics costs by about 30%.' },
    { g: 'partners', t: { threepl: 3, logistics: .8, procurement: .5 }, label: 'Managing partners', s: 'I managed 12 external delivery companies in two cities, and today I negotiate rates with our logistics company in North Rhine-Westphalia.' },
    { g: 'routing', t: { routing: 3 }, label: 'Route planning and dispatch', s: 'I planned routes, dispatch and drivers every day and wrote the dispatch procedure the whole company follows.' },
    { g: 'planning', t: { planning: 2.4, warehouse: 2.2, supply: 1.2 }, label: 'Planning and inventory', s: 'I order our ingredients every week from the sales forecast, with an inventory planner I built.' },
    { g: 'procurement', t: { procurement: 3 }, label: 'Procurement and suppliers', s: 'I organised the suppliers and more than 90 items of equipment for our new kitchen. In India I ran procurement and CNC parts for a machine-building division.' },
    { g: 'launch', t: { launch: 2.8, project: 2.4 }, label: 'Building something new', s: 'I launched our new region, from business registration and suppliers to a production kitchen for 400 dishes a day.' },
    { g: 'team', t: { leadership: 3 }, label: 'Leading people', s: 'I lead a team of 30 in kitchen, supply chain and delivery, and before that I planned drivers and warehouse work every day.' },
    { g: 'quality', t: { quality: 2.2, food: 2.2 }, label: 'Quality and food safety', s: 'I was responsible for HACCP in our Berlin kitchen and built the quality check app that the Berlin and Munich kitchens use.' },
    { g: 'process', t: { process: 2.8, quality: .5 }, label: 'Better processes', s: 'I traced customer complaints and quality incidents back to their root cause and changed the process, so the same mistake would not happen again.' },
    { g: 'numbers', t: { data: 2.6, finance: 1.6 }, label: 'Working with numbers', s: 'I built the KPI dashboard our managing directors use in their weekly review, and a P&L tool that shows what each dish really costs.' },
    { g: 'tools', t: { software: 3 }, label: 'Automation and tools', s: 'I built our KPI dashboard, quality check app, inventory planner and P&L tool. I work with React, TypeScript, Firebase and the Gemini API.' },
    { g: 'design', t: { design: 3 }, label: 'Mechanical design', s: 'I am a Certified SolidWorks Professional and have also designed in Autodesk Inventor, Solid Edge and AutoCAD, from HVAC enclosures to belt conveyors.' },
    { g: 'production', t: { production: 2.6 }, label: 'Production', s: 'I ran a machine-building division in India, from design and procurement to CNC parts, production planning and dispatch.' },
    { g: 'printing', t: { printing: 3.4 }, label: '3D printing', s: 'I took my last company from importing 3D printers to designing and building its own (FDM and DLP).' },
    { g: 'sales', t: { sales: 2.8, customer: 1.6 }, label: 'Sales and customers', s: 'From 2022 I was responsible for 3D printer sales, from finding customers and giving demos to orders and service.' },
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

  // "Operations Manager (m/w/d) - Night shift | Berlin" -> "Operations Manager"
  function cleanTitle(t) {
    let x = cleanText(t).replace(/\((?=[^)]*(?:[mwfdx]\s*[\/|]|gender|geschlecht|divers))[^)]*\)|\((senior|junior|gn|100%)\)|\([mwfdxh](\s*[,\/|]\s*[mwfdxh])+\)|\[[^\]]*\]/gi, ' ').replace(/[*:_]in(nen)?\b/g, '').replace(/\s-\s(F\/H|H\/F|CDI)\b/g, '').replace(/\b(all|alle) (genders?|geschlechter)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    if (x.length > 60) x = x.split(/\s[-–|·]\s|\s*[|]\s*|:\s/)[0].trim();
    return x.replace(/[\s,;:|–-]+$/, '') || cleanText(t);
  }

  const BOOST = {
    ops: { log: 1.4, team: 1.2, delivery: 1.2, partners: .6, otd: 1, cost: 1 }, procurement: { proc: 1, procurement: 1.5, partners: 1.4 }, quality: { process: .8, quality: .8, haccp: 2, rating: 1 },
    engineering: { cad: 1.6, proc: .8, design: 1, production: 1, eng: 5, cswp: 4, printers: 2 }, project: { launch: 1.2, log: .5, team: .6, region: 1.5 }, sales: { sales: 1.6 }, software: { tools: 2.4, numbers: .8 },
  };
  const boost = (track, id) => ((BOOST[track] || {})[id] || 0) - (id === 'sales' && track !== 'sales' ? 1.2 : 0);

  // Name and city as they should appear in a letter. Agencies sometimes hide the employer.
  function cleanCompany(c) {
    const x = cleanText(c).replace(/\s*\((?!AG|SE|KG)[^)]*\)/g, '').split(' / ')[0].trim();
    return /^(general$|confidential|unknown|global manufacturer)/i.test(x) ? '' : x;
  }

  // ─── Build the CV for one job ─────────────────────────────────
  function buildModel(job) {
    const ad = readAd(job), { need, track } = ad, hay = ad.title + '\n' + ad.jd;

    const roles = ROLES.map((r) => {
      const scored = r.bullets.map((b, i) => ({ b, i, s: fit(b.t, need) + b.w * .35 })).sort((x, y) => y.s - x.s || x.i - y.i);
      const top = scored[0].s || 1;
      return { title: r.title, dates: r.dates, org: r.org, bullets: scored.filter((x, i) => i < r.min || (i < r.max && x.s > top * .22)).map(({ b }) => {
        let text = b.text, bs = 0;
        for (const [t, alt] of Object.entries(b.alt || {})) if (need[t] > .55 && need[t] > bs) { bs = need[t]; text = alt; }
        return text;
      }) };
    });

    const best = (list, n, clash = {}) => {
      const out = [];
      for (const p of list.map((x) => ({ ...x, v: fit(x.t, need) + (x.w || 0) * .3 + boost(track, x.id) })).sort((a, b) => b.v - a.v)) {
        if (out.length === n) break;
        if (!out.some((c) => clash[c.id] && clash[c.id] === p.id)) out.push(p);
      }
      return out;
    };
    const proofs = PROOF.filter((p) => !(p.not || []).includes(track) && (!p.only || p.only.includes(track)));
    const profile = [INTRO[track], ...best(proofs, 2, { quality: 'process', process: 'quality', proc: 'eng', eng: 'proc' }).map((p) => p.s)].join(' ');
    const top = best(RESULTS, 4).map((x) => x.s), results = RESULTS.map((x) => x.s).filter((x) => top.includes(x));

    // Skills the ad asks for come first, in the ad's own words
    const groups = Object.entries(SKILLS).map(([name, g]) => ({ name, v: Math.max(...g.t.map((t) => need[t])), items: g.items.map(([label, re, own], i) => {
      const hit = re.test(hay), alt = hit && (own || []).find(([x]) => x.test(hay));
      return { label: alt ? alt[1] : label, i, hit };
    }) })).filter((g) => g.name !== 'Sales and customers' || need.sales > .6 || track === 'sales').sort((a, b) => b.v - a.v);
    const matched = [...new Set(groups.flatMap((g) => g.items.filter((x) => x.hit).map((x) => x.label)))];
    const core = matched.slice(0, 14);
    const skills = [...(core.length >= 4 ? [{ name: 'Most relevant for this role', items: core.join(', ') }] : []),
      ...groups.map((g) => ({ name: g.name, items: g.items.filter((x) => core.length < 4 || !core.includes(x.label)).map((x) => x.label).join(', ') })).filter((g) => g.items)]
      .map((g) => ({ name: g.name, items: cap(g.items) }));

    const gaps = GAPS.filter(([, re]) => re.test(hay)).map(([g]) => g).filter((g) => g !== 'German above A2');
    if (germanNeed(job) === 'required') gaps.unshift('German above A2');
    const years = yearsAsked(ad.jd);
    if (years && years >= 4) gaps.unshift(`${years}+ years of experience in the field`);

    return { version: VERSION, track, trackLabel: TRACKS[track].label, name: PERSON.name, headline: track === 'quality' && need.food < .4 ? 'City Manager | Quality and Process Improvement' : TRACKS[track].head, target: job.jd || job.title ? `Target role: ${cleanTitle(job.title)}` : '',
      contact: [PERSON.location, PERSON.phone, PERSON.email, PERSON.linkedin, PERSON.portfolio],
      profile, results, roles, skills,
      education: { title: 'Bachelor of Engineering, Mechanical Engineering', dates: '2012 – 2016', org: 'Gujarat Technological University, India' },
      certificates: 'Certified SolidWorks Professional (CSWP), Dassault Systèmes',
      languages: PERSON.languages, matched, gaps, keywordMatch: matched.length + gaps.length ? Math.round(100 * matched.length / (matched.length + gaps.length)) : null,
      german: germanNeed(job), thinJd: ad.jd.length < 400 };
  }

  // ─── Build the cover letter for one job ───────────────────────
  function buildLetter(job, date = new Date()) {
    const { need, track, jd } = readAd(job), title = cleanTitle(job.title), company = cleanCompany(job.company), city = cleanText(job.location).split(/[(\/|,;]/)[0].trim();
    const points = [];
    for (const p of POINTS.map((x) => ({ ...x, v: fit(x.t, need) + boost(track, x.g) })).sort((a, b) => b.v - a.v)) { if (points.length === 3) break; points.push(p); }
    const has = (g) => points.some((p) => p.g === g);
    const story = track === 'engineering'
      ? 'After eight years in engineering I moved into operations in Germany, starting as a driver in January 2025 and becoming City Manager in September 2026. This role would bring both sides of my experience together.'
      : 'I joined Bella & Bona as a driver in January 2025 and became City Manager in September 2026.' + (has('design') || has('production') || has('printing') ? '' : ' Before that I worked in India for eight years as a mechanical engineer and in 3D printer sales.');
    const extra = [];
    if (!has('tools') && !has('numbers')) extra.push('When a tool is missing, I build it: our KPI dashboard, quality check app, inventory planner and P&L tool are my own work.');
    if (germanNeed(job) !== 'not_mentioned') extra.push('I speak English at native level, and my German is at A2.');
    return { name: PERSON.name, contact: [PERSON.location, PERSON.phone, PERSON.email, PERSON.linkedin, PERSON.portfolio],
      to: [company || 'Hiring Team', /^(remote|multiple|germany|europe|netherlands)/i.test(city) ? '' : city].filter(Boolean),
      date: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
      subject: `Application for ${title}`, greeting: 'Dear Hiring Team,',
      opening: `I am applying for the ${title} position${company ? ` at ${company}` : ''}. ${LETTER_INTRO[track]}`,
      lead: jd.length < 400 ? 'Three things I would bring to this role:' : 'Three things your ad asks for, and what I have done in each:',
      points: points.map(({ label, s }) => ({ label, text: s })),
      story: [story, ...extra].join(' '),
      closing: 'I would be glad to go through the details with you in a conversation. Thank you for your time.',
      signoff: 'Kind regards,' };
  }

  function fileName(job, kind = 'CV') {
    const part = (s, n) => cleanText(s).replace(/\(.*?\)|\[.*?\]/g, ' ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(new RegExp(`^(.{0,${n}})(_.*)?$`), '$1').slice(0, n);
    return `Harsh_Patel_${kind}_${part(job.company, 28) || 'Company'}_${part(cleanTitle(job.title), 40) || 'Role'}.docx`;
  }

  // ─── Output: web page (CV Studio sheet) ───────────────────────
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Key figures stand out in the text, on screen and in Word
  const FIGURES = /(\babout \d+%|\b\d+(?:\.\d+)?%\+?|\b\d+(?:\.\d+)? out of 10\b|\b(?:more than )?\d+ (?:dishes a day|items of equipment|external delivery companies)|\bteam of \d+)/g;
  const strong = (t) => esc(t).replace(FIGURES, '<strong>$1</strong>');
  const EDIT = 'contenteditable="true"';
  const contactHtml = (c) => [c.slice(0, 3), c.slice(3)].map((x) => `<div>${x.map(esc).join(' &nbsp;|&nbsp; ')}</div>`).join('');

  function toHtml(m) {
    const e = EDIT;
    const entry = (r) => `<div class="job-entry" data-cv="role"><div class="job-header"><span class="job-title" ${e}>${esc(r.title)}</span><span class="job-date" ${e}>${esc(r.dates)}</span></div>
      <div class="job-description" ${e}>${esc(r.org)}</div><ul ${e}>${r.bullets.map((b) => `<li>${strong(b)}</li>`).join('')}</ul></div>`;
    return `<div class="page-break-indicator indicator-page-1" data-label="End of A4 Page 1"></div>
      <div class="page-break-indicator indicator-page-2" data-label="End of A4 Page 2"></div>
      <h1 ${e} data-cv="name">${esc(m.name)}</h1>
      <div class="cv-headline" ${e} data-cv="headline">${esc(m.headline)}</div>
      <div class="cv-target" ${e} data-cv="target">${esc(m.target)}</div>
      <div class="contact-info" ${e} data-cv="contact">${contactHtml(m.contact)}</div>
      <h2>Professional Summary</h2><p ${e} data-cv="profile">${strong(m.profile)}</p>
      <p class="cv-results" ${e} data-cv="results">${m.results.map(esc).join(' &nbsp;|&nbsp; ')}</p>
      <h2>Skills</h2>${m.skills.map((s) => `<p class="cv-skill" ${e} data-cv="skill"><strong>${esc(s.name)}:</strong> ${esc(s.items)}</p>`).join('')}
      <h2>Work Experience</h2>${m.roles.map(entry).join('')}
      <h2>Education</h2><div class="edu-entry" data-cv="education"><div class="edu-header"><span class="job-title" ${e}>${esc(m.education.title)}</span><span class="edu-date" ${e}>${esc(m.education.dates)}</span></div><div class="job-description" ${e}>${esc(m.education.org)}</div></div>
      <h2>Certifications</h2><p ${e} data-cv="certificates">${esc(m.certificates)}</p>
      <h2>Languages</h2><p ${e} data-cv="languages">${esc(m.languages)}</p>`;
  }

  function letterToHtml(l) {
    const e = EDIT;
    return `<h1 ${e} data-cl="name">${esc(l.name)}</h1>
      <div class="contact-info" ${e} data-cl="contact">${contactHtml(l.contact)}</div>
      <div class="cl-to" ${e} data-cl="to">${l.to.map((x) => `<div>${esc(x)}</div>`).join('')}</div>
      <p class="cl-date" ${e} data-cl="date">${esc(l.date)}</p>
      <p class="cl-subject" ${e} data-cl="subject">${esc(l.subject)}</p>
      <p ${e} data-cl="greeting">${esc(l.greeting)}</p>
      <p ${e} data-cl="opening">${esc(l.opening)}</p>
      <p ${e} data-cl="lead">${esc(l.lead)}</p>
      <ul ${e} data-cl="points">${l.points.map((p) => `<li><strong>${esc(p.label)}:</strong> ${esc(p.text)}</li>`).join('')}</ul>
      <p ${e} data-cl="story">${esc(l.story)}</p>
      <p ${e} data-cl="closing">${esc(l.closing)}</p>
      <p ${e} data-cl="signoff">${esc(l.signoff)}</p>
      <p ${e} data-cl="signature">${esc(l.name)}</p>`;
  }

  // Reads the (edited) sheet back, so Word files contain the edits made on screen
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const bar = (el) => (el && el.children.length ? [...el.children].map(txt).join('|') : txt(el)).split('|').map((s) => s.trim()).filter(Boolean);

  function fromSheet(sheet) {
    const one = (k) => sheet.querySelector(`[data-cv="${k}"]`);
    if (!one('name')) return null;
    const role = (el) => ({ title: txt(el.querySelector('.job-title')), dates: txt(el.querySelector('.job-date,.edu-date')), org: txt(el.querySelector('.job-description')), bullets: [...el.querySelectorAll('li')].map(txt).filter(Boolean) });
    return { name: txt(one('name')), headline: txt(one('headline')), target: txt(one('target')), contact: bar(one('contact')), profile: txt(one('profile')), results: bar(one('results')),
      roles: [...sheet.querySelectorAll('[data-cv="role"]')].map(role), education: role(one('education')), certificates: txt(one('certificates')),
      skills: [...sheet.querySelectorAll('[data-cv="skill"]')].map((el) => { const t = txt(el), i = t.indexOf(':'); return { name: t.slice(0, i), items: t.slice(i + 1).trim() }; }), languages: txt(one('languages')) };
  }

  function letterFromSheet(sheet) {
    const one = (k) => sheet.querySelector(`[data-cl="${k}"]`);
    if (!one('name')) return null;
    const to = one('to'), l = { name: txt(one('name')), contact: bar(one('contact')), to: to.children.length ? [...to.children].map(txt).filter(Boolean) : [txt(to)],
      points: [...one('points').querySelectorAll('li')].map((li) => { const t = txt(li), i = t.indexOf(':'), b = li.querySelector('strong'); return b && i > 0 ? { label: t.slice(0, i), text: t.slice(i + 1).trim() } : { label: '', text: t }; }) };
    for (const k of ['date', 'subject', 'greeting', 'opening', 'lead', 'story', 'closing', 'signoff', 'signature']) l[k] = txt(one(k));
    return l;
  }

  // ─── Output: Word document ────────────────────────────────────
  const FONT = 'Calibri', INK = '1F2933', MID = '52606D', NAVY = '1F3A5F';
  const wordKit = (docx, base) => {
    const { Paragraph, TextRun, ExternalHyperlink, BorderStyle, LevelFormat, AlignmentType, HeadingLevel } = docx;
    const run = (text, o = {}) => new TextRun({ text, font: FONT, size: base, color: INK, ...o });
    const rich = (t, o = {}) => String(t).split(FIGURES).filter(Boolean).map((x) => run(x, { ...o, bold: o.bold || new RegExp(`^(?:${FIGURES.source})$`).test(x) }));
    const link = (x) => (/@/.test(x) ? `mailto:${x}` : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(x) ? `https://${x}` : '');
      const contactRow = (list) => list.flatMap((x, i) => { const o = { size: 19, color: MID }, u = link(x); return [...(i ? [run('  |  ', o)] : []), u ? new ExternalHyperlink({ link: u, children: [run(x, { ...o, color: NAVY })] }) : run(x, o)]; });
    // Address and phone on one line, links on the next
    const contact = (list, last = {}) => [list.slice(0, 3), list.slice(3)].filter((x) => x.length).map((x, i, all) => new Paragraph({ spacing: { after: i === all.length - 1 ? 40 : 0 }, ...(i === all.length - 1 ? last : {}), children: contactRow(x) }));
    const nameLine = (n) => new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 20 }, children: [run(n, { bold: true, size: 44, color: NAVY })] });
    const make = (children, title, margin) => new docx.Document({ creator: 'Harshkumar Patel', title, styles: { default: { document: { run: { font: FONT, size: base, language: { value: 'en-GB' } } }, title: { run: { font: FONT } }, heading1: { run: { font: FONT, bold: true, size: 23, color: NAVY } } } },
      numbering: { config: [{ reference: 'dots', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 284, hanging: 200 } } } }] }] },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin } }, children }] });
    return { Paragraph, BorderStyle, HeadingLevel, run, rich, contact, nameLine, make };
  };

  function toDocx(m, docx) {
    const { Paragraph, BorderStyle, HeadingLevel, run, rich, contact, nameLine, make } = wordKit(docx, 21), { TabStopType, ShadingType } = docx;
    const h = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true, spacing: { before: 200, after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: NAVY, space: 2 } }, children: [run(t, { bold: true, size: 24, color: NAVY })] });
    const head = (r) => [
      new Paragraph({ keepNext: true, spacing: { before: 110, after: 0 }, tabStops: [{ type: TabStopType.RIGHT, position: 9866 }], children: [run(r.title, { bold: true, size: 22 }), run('\t' + r.dates, { bold: true, color: MID, size: 20 })] }),
      new Paragraph({ keepNext: !!(r.bullets && r.bullets.length), spacing: { after: 40 }, children: [run(r.org, { color: NAVY, size: 20 })] })];
    const p = (t) => new Paragraph({ spacing: { after: 50 }, children: rich(t) });
    return make([
      nameLine(m.name),
      new Paragraph({ spacing: { after: 10 }, children: [run(m.headline, { size: 25, color: INK })] }),
      ...(m.target ? [new Paragraph({ spacing: { after: 50 }, children: [run(m.target, { size: 20, bold: true, color: NAVY })] })] : []),
      ...contact(m.contact),
      h('Professional Summary'), p(m.profile),
      ...(m.results.length ? [new Paragraph({ spacing: { before: 80, after: 40 }, shading: { type: ShadingType.CLEAR, fill: 'E8EEF5' }, children: m.results.flatMap((x, i) => [...(i ? [run('   |   ', { color: MID })] : []), run(x, { bold: true, color: NAVY })]) })] : []),
      h('Skills'), ...m.skills.map((s) => new Paragraph({ spacing: { after: 40 }, children: [run(s.name + ': ', { bold: true }), run(s.items)] })),
      h('Work Experience'),
      ...m.roles.flatMap((r) => [...head(r), ...r.bullets.map((b) => new Paragraph({ numbering: { reference: 'dots', level: 0 }, spacing: { after: 30 }, children: rich(b) }))]),
      h('Education'), ...head(m.education),
      h('Certifications'), p(m.certificates),
      h('Languages'), p(m.languages),
    ], `CV ${m.name}`, { top: 850, bottom: 800, left: 1020, right: 1020 });
  }

  function letterToDocx(l, docx) {
    const { Paragraph, BorderStyle, run, contact, nameLine, make } = wordKit(docx, 22);
    const p = (t, o = {}, r = {}) => new Paragraph({ spacing: { after: 150, line: 276 }, ...o, children: [run(t, r)] });
    return make([
      nameLine(l.name),
      ...contact(l.contact, { spacing: { after: 320 }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: NAVY, space: 6 } } }),
      ...l.to.map((x) => new Paragraph({ children: [run(x)] })),
      p(l.date, { spacing: { before: 200, after: 240 } }),
      p(l.subject, {}, { bold: true, size: 25, color: NAVY }),
      p(l.greeting), p(l.opening), p(l.lead, { keepNext: true, spacing: { after: 80 } }),
      ...l.points.map((x, i) => new Paragraph({ numbering: { reference: 'dots', level: 0 }, spacing: { after: i === l.points.length - 1 ? 170 : 80, line: 276 }, children: [...(x.label ? [run(x.label + ': ', { bold: true, color: NAVY })] : []), run(x.text)] })),
      p(l.story), p(l.closing), p(l.signoff, { spacing: { before: 60, after: 60 } }), p(l.signature || l.name, {}, { bold: true }),
    ], `Cover letter ${l.name}`, { top: 1000, bottom: 900, left: 1134, right: 1134 });
  }

  return { VERSION, PERSON, TRACKS, cleanText, cleanTitle, readAd, germanNeed, buildModel, buildLetter, fileName, toHtml, letterToHtml, fromSheet, letterFromSheet, toDocx, letterToDocx, yearsAsked };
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
        const now = new Date().toISOString(), m = Engine.buildModel(job), b64 = await docx.Packer.toBase64String(Engine.toDocx(m, docx));
        await call(`cvs/${id}/docx`, 'PUT', { docx: b64, filename: Engine.fileName(job), savedAt: now, track: m.track, engine: Engine.VERSION, matched: m.matched, gaps: m.gaps });
        await call(`cvs/${id}/letter`, 'PUT', { docx: await docx.Packer.toBase64String(Engine.letterToDocx(Engine.buildLetter(job), docx)), filename: Engine.fileName(job, 'Cover_Letter'), savedAt: now, engine: Engine.VERSION });
        const patch = { cvGeneratedAt: now };
        if (!job.status || job.status === 'new') patch.status = 'cv_ready';
        await call(`jobs/${id}`, 'PATCH', patch);
        ok++;
      } catch (e) { console.error(`FAILED ${id} ${job.company}: ${e.message}`); }
    }
    console.log(`Done: ${ok} of ${todo.length} CVs and letters built.`);
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
