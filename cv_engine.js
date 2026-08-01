/**
 * CV Engine — Harsh Patel
 * Usage: node cv_engine.js '[job JSON]'
 * Generates tailored ATS .docx + .pdf for a specific job
 * Output: Downloads/Harsh_Patel_CV_[Company].pdf
 */

const { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, convertInchesToTwip } = require('docx');
const { execSync } = require('child_process');
const fs = require('fs');

// ─── Job input ────────────────────────────────────────────────
const jobData = JSON.parse(process.argv[2] || '{}');
const {
  title = 'Operations Manager',
  company = 'Company',
  track = 'ops',   // ops | engineering | planning | csm | procurement
  keywords = [],
  summary = '',
  filename = company.replace(/[^a-zA-Z0-9]/g,'_')
} = jobData;

// ─── Design ───────────────────────────────────────────────────
const FONT='Arial', BLACK='1a1a1a', MID='666666', NAVY='1a1a2e';
const S=n=>n*2, T=n=>n*20;
const r=(t,o={})=>new TextRun({text:t,font:FONT,size:S(10.5),color:BLACK,...o});
const rb=(t,o={})=>r(t,{bold:true,...o});
const ri=(t,o={})=>r(t,{italics:true,color:MID,...o});
const ctr=(ch,b=0,a=0)=>new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:T(b),after:T(a)},children:ch});
const sec=txt=>new Paragraph({spacing:{before:T(10),after:T(3)},border:{bottom:{style:BorderStyle.SINGLE,size:8,color:NAVY,space:2}},children:[new TextRun({text:txt.toUpperCase(),font:FONT,size:S(9.5),bold:true,color:NAVY,characterSpacing:100})]});
const job=(t,d)=>new Paragraph({spacing:{before:T(6),after:T(1)},children:[rb(t,{size:S(11)}),r('    '+d,{size:S(9.5),color:MID})]});
const meta=(co,note='')=>new Paragraph({spacing:{before:0,after:T(4)},children:[ri(co,{size:S(10)}),note?r('  |  '+note,{size:S(9.5),color:MID}):r('')]});
const bul=parts=>new Paragraph({spacing:{before:T(2),after:T(2)},indent:{left:convertInchesToTwip(0.22),hanging:convertInchesToTwip(0.14)},children:[r('• ',{color:NAVY}),...(Array.isArray(parts)?parts:[r(parts)])]});
const sk=(l,t)=>new Paragraph({spacing:{before:T(2),after:T(2)},children:[rb(l+':  ',{size:S(10)}),r(t,{size:S(10)})]});
const gap=pt=>new Paragraph({spacing:{before:0,after:0},children:[r('',{size:pt*2})]});

// ─── Track-based content blocks ───────────────────────────────
const SUBTITLES = {
  ops:          'Operations & Supply Chain Manager  |  AI Systems Builder  |  Process Optimization',
  engineering:  'Mechanical Design Engineer  |  Manufacturing & Production Manager  |  3D Printing Specialist',
  planning:     'Program Manager  |  Operations & Project Coordination  |  Multi-stakeholder Planning',
  csm:          'Customer Success Manager  |  Account Management  |  Operations & Project Coordination',
  procurement:  'Procurement & Vendor Manager  |  Supply Chain  |  Operations',
  bd:           'Business Development Manager  |  Operations  |  B2B Client Management',
};

const SUMMARIES = {
  ops: `Operations and Supply Chain Manager with 9+ years across startup, scale-up, and manufacturing environments. ${summary || 'Proven in supply chain optimization, logistics management, and end-to-end process improvement — delivering 97.5%+ OTIF, 9.3/10 delivery performance, and 30% year-on-year logistics cost reduction.'} Built 9 AI-powered operational tools (KPI dashboards, SLA tracking, QC automation) using React, Firebase, and Gemini AI. Mechanical Engineer with hands-on procurement, vendor management, and production planning expertise. English native; German conversational (B2).`,
  engineering: `Mechanical Engineer with 9+ years of hands-on experience in product design, manufacturing, and 3D printing — progressing from Design Engineer to Business Development Manager. ${summary || 'Expert in SolidWorks, Autodesk Inventor, and Solid Edge; managed full machine lifecycle from concept through procurement, production, quality inspection, and dispatch.'} Additionally built 9 AI-powered operational tools at a Berlin startup. English native; German conversational (B2).`,
  planning: `Program Manager and Operations Engineer with 9+ years leading complex, multi-stakeholder programs across regulated environments and manufacturing. ${summary || 'Proven in program planning, governance, risk management, and executive-level reporting — coordinating multiple workstreams while maintaining 97.5%+ delivery performance.'} Built 9 AI-powered program management tools deployed in production across two cities. Fluent English; German B2.`,
  csm: `Customer Success Manager with 9+ years managing B2B client relationships in manufacturing, custom product development, and operations. ${summary || 'Proven track record owning the complete post-sales customer journey — onboarding, health monitoring, and expansion — across 15+ corporate accounts including PayPal, GetYourGuide, and Revolut.'} Built AI-powered customer management tools. English native; German B2.`,
  procurement: `Procurement and Supply Chain Manager with 9+ years across manufacturing and food-tech operations. ${summary || 'Deep expertise in supplier negotiation, vendor development, material planning, and end-to-end procurement — achieving 30% cost reduction through strategic vendor management and process optimization.'} Built 9 AI analytics tools for operational visibility. English native; German B2.`,
  bd: `Business Development Manager with 9+ years driving B2B growth across engineering manufacturing and food-tech. ${summary || 'Proven in end-to-end commercial ownership — market analysis, client acquisition, technical demonstrations, order management, and customer retention across B2B manufacturing and services.'} Also built 9 AI operational tools. English native; German B2.`,
};

const SKILLS = {
  ops: ['Operations & Supply Chain','Supply chain optimization · Logistics management · OTIF · Inventory accuracy · SLA management · Root cause analysis · CAPA · Process optimization · SOP authorship · Warehousing · Procurement · Vendor management · Dispatch management · E2E project management · Stakeholder management'],
  engineering: ['Engineering & Design','SolidWorks · Autodesk Inventor · Solid Edge · AutoCAD · DFM/DFA · Tolerance analysis · BOM management · FDM/DLP 3D printing · Welding machine design · Production planning · Quality inspection'],
  planning: ['Programme Management','Programme planning & governance · Multi-project coordination · Risk management · Dependency management · CAPA · SOP authorship · Executive reporting · Stakeholder management · Milestone tracking · Continuous improvement'],
  csm: ['Customer Success & Account Management','Post-sales journey ownership · Onboarding · Relationship management · Customer health metrics · Account expansion · Retention · Upselling · Multi-stakeholder coordination · SLA management · B2B communication'],
  procurement: ['Procurement & Supply Chain','Supplier negotiation · Vendor development · Material planning · Strategic sourcing · Cost optimization · SLA management · BOM management · Inventory management · Contract management'],
  bd: ['Business Development','B2B client acquisition · Market analysis · Business case development · Technical demonstrations · Partner management · Account management · Revenue growth · Strategic partnerships'],
};

const kwStr = keywords.length > 0 ? ' Key competencies: ' + keywords.slice(0,8).join(' · ') + '.' : '';
const subtitle = SUBTITLES[track] || SUBTITLES.ops;
const summaryText = SUMMARIES[track] || SUMMARIES.ops;
const [skillLabel, skillText] = SKILLS[track] || SKILLS.ops;

// ─── Build document ───────────────────────────────────────────
const doc = new Document({
  styles:{default:{document:{run:{font:FONT,size:S(10.5)}}}},
  sections:[{
    properties:{page:{margin:{top:convertInchesToTwip(0.7),bottom:convertInchesToTwip(0.7),left:convertInchesToTwip(0.78),right:convertInchesToTwip(0.78)}}},
    children:[
      ctr([new TextRun({text:'HARSHKUMAR PATEL',font:FONT,size:S(22),bold:true,color:NAVY,characterSpacing:60})],0,3),
      ctr([new TextRun({text:subtitle,font:FONT,size:S(10),color:MID,italics:true})],0,2),
      ctr([new TextRun({text:'patelharsh513@gmail.com  ·  +49 155 6093 8054  ·  Berlin, Germany  ·  linkedin.com/in/patelharsh513',font:FONT,size:S(9.5),color:MID})],0,6),

      sec('Professional Summary'),
      new Paragraph({spacing:{before:T(4),after:T(4)},children:[r(summaryText+kwStr)]}),

      sec('Professional Experience'),

      // ── Bella & Bona ────────────────────────────────────────
      job('Quality & Operations Coordinator  —  AI Tools Owner','01/2025 – Present'),
      meta('Bella & Bona GmbH · Berlin, Germany','Driver → Logistics Specialist (May 2025) → Quality & Operations Coordinator (May 2026)'),
      bul([rb('Supply Chain & Logistics Optimization: '),r('Managed logistics operations across 12 partner driver agencies — maintained OTIF above 97.5%, delivery performance above 9.3/10, and achieved 30% year-on-year logistics cost reduction through route optimization, bottleneck identification, and SLA enforcement.')]),
      bul([rb('KPI Dashboards & Operational Reporting: '),r('Built AI-powered KPI dashboard (React, TypeScript, Firebase) tracking OTIF, stock turns, delivery performance, and SLA metrics across all logistics partners — used by Managing Directors and investors for weekly operational steering.')]),
      bul([rb('Root Cause Analysis & Process Optimization: '),r('Led end-to-end process improvement projects: identified inefficiencies, executed root cause analyses, implemented SOPs and CAPA plans — eliminating repeat incidents across Berlin and Munich.')]),
      bul([rb('Dispatch & Warehousing Management: '),r('Owned daily dispatch routing, warehousing coordination, and driver management. Authored the official Dispatch SOP (adopted company-wide). Named HACCP CCP Responsible Person (Critical severity).')]),
      bul([rb('Cost Initiative — Dispatch Platform: '),r('Identified €1,000/month cost on third-party routing tool lacking live GPS. Built replacement web + Android app with real-time driver tracking — prototype demo-ready.')]),
      bul([rb('9 AI Production Tools Built: '),r('KPI Dashboard · Culinary QC App (Gemini AI, Berlin & Munich) · Catering BEO/BOM Generator · Label Generator (4,175 entries) · LabelGen Pro (300–350 labels/week) · ProGlove Asset Tracking · B&B Pantry SaaS · KPI AI App.')]),
      gap(5),

      // ── Engineering Technique ────────────────────────────────
      job('Design Engineer  →  Business Development Manager','06/2016 – 10/2024'),
      meta('Engineering Technique · India','6.5 years — two divisions'),
      bul([rb('Procurement & Supplier Management: '),r('End-to-end material procurement, supplier negotiation, vendor development for custom welding machine manufacturing. Managed BOMs, tolerance analyses, production planning from order to dispatch.')]),
      bul([rb('Production Planning & Quality: '),r('Coordinated CNC machining and fabrication teams. Ran DFM/DFA reviews to reduce lead times and assembly costs. Managed production schedules and quality inspections.')]),
      bul([rb('3D Printing — Engineering & Operations: '),r('Led transition from imported FDM/DLP printers to in-house design and manufacturing (up to 500mm³). Managed customer order queue, delivery SLAs, and post-sale service.')]),
      bul([rb('Business Development: '),r('Full B2B commercial ownership — client acquisition, technical demonstrations, order management, and customer satisfaction across manufacturing and additive manufacturing sectors.')]),
      gap(5),

      job('Design Engineer','07/2015 – 05/2016'),
      meta('Kustomind Design LLP · India',''),
      bul('Reverse-engineered components for Mahindra & Mahindra (Solid Edge). Designed HVAC enclosures for Larsen & Toubro and belt-conveyor systems for Minipan Italy (Autodesk Inventor).'),

      sec('Core Skills'),
      sk(skillLabel, skillText),
      sk('AI & Analytics','React · TypeScript · Firebase · Gemini AI · KPI dashboards · QC automation · Asset tracking · GitHub Actions · Android app · SaaS platform'),
      sk('Engineering','SolidWorks · Autodesk Inventor · Solid Edge · AutoCAD · DFM/DFA · BOM management · FDM/DLP 3D printing'),
      sk('Languages','English — Native/Bilingual  ·  German — Conversational (B2)  ·  Gujarati & Hindi — Native'),

      sec('Key Achievements'),
      bul('97.5%+ OTIF  ·  9.3/10 delivery performance  ·  30% YoY logistics cost reduction'),
      bul('9 AI tools built and deployed in production — QC system adopted across 2 cities · Full B2B SaaS live'),
      bul('Dispatch SOP authored and adopted as official company-wide reference by Co-Founders'),
      bul('HACCP CCP Responsible Person (Critical) — sole accountable for food safety compliance, Berlin'),

      sec('Education'),
      job('Bachelor of Engineering — Mechanical Engineering','2012 – 2016'),
      meta('Gujarat Technological University · India',''),
      bul('Project Management · Industrial Engineering · Manufacturing Systems · CAD/CAM'),

      sec('References'),
      new Paragraph({spacing:{before:T(4),after:T(2)},children:[rb('Matteo Cricco'),r(' — Co-Founder & CEO, Bella Bona GmbH  ·  Matteo@Bellabona.com  ·  +49 151 540 79664')]}),
      new Paragraph({spacing:{before:T(2),after:T(2)},children:[rb('Ravindra Kulkarni'),r(' — Founder & CEO, Engineering Technique  ·  rkulkarni@enggtechnique.com  ·  +91 98240 15262')]}),
    ]
  }]
});

const DOWNLOADS = '/sessions/sweet-adoring-ritchie/mnt/Downloads';
const OUTDIR    = '/sessions/sweet-adoring-ritchie/mnt/outputs';
const docxPath  = `${OUTDIR}/Harsh_Patel_CV_${filename}.docx`;
const pdfPath   = `${DOWNLOADS}/Harsh_Patel_CV_${filename}.pdf`;

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(docxPath, buf);
  // Convert to PDF via LibreOffice
  execSync(`cd /tmp && cp "${docxPath}" . && python3 /sessions/sweet-adoring-ritchie/mnt/.claude/skills/docx/scripts/office/soffice.py --headless --convert-to pdf /tmp/Harsh_Patel_CV_${filename}.docx 2>/dev/null && cp /tmp/Harsh_Patel_CV_${filename}.pdf "${pdfPath}"`);
  console.log(JSON.stringify({ docx: docxPath, pdf: pdfPath }));
}).catch(e => { console.error(e.message); process.exit(1); });
