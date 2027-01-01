/*
 * Job Finder - Career-Ops
 * Reads the public job lists of company career pages (Greenhouse, Ashby, Lever,
 * SmartRecruiters, Personio, Recruitee) and Arbeitnow. Keeps the jobs in Europe
 * that fit the CV and need no German above A2 or other local language, and finds
 * saved ads that are no longer online. To search another company, add its name
 * from the career page address to BOARDS.
 */
(function (root, make) {
  const api = make(typeof module === 'object' && module.exports ? require('./cv_engine.js') : root.CVEngine);
  if (typeof module === 'object' && module.exports) module.exports = api; else root.JobFinder = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const BOARDS = {
    greenhouse: `adyen agilerobotsse alpineeagle andurilindustries auterion auto1group autoscout24 avimedical beat81 bitpanda blacklane bloomreach bolcom buynomics catawiki cognite commercetools deliveroo emag feverup flaconi flexport flipdish flix formlabs gocardless gostudent graphcore hellofresh helsing intercom isaraerospace lucidmotors marvelfusion mentimeter n26 navvis ocadogroup oura quince raisin refurbed relex scout24 skybornrenewablesgmbh staffbase stripe sumup terraquantum tines trustpilot typeform uberfreight via wolt xometryeurope`,
    ashby: `alan ankorstore axelera babbel backmarket billie birdie blacksemiconductor buena bunch crisp deliveroo docplanner doctolib egym elevenlabs enpal flink frontify getyourguide gooddata helsing hived hostinger iceye koro ledger lemon-markets lightspeedhq lovable luminovo moss n8n oaknorth oviva ovoko parloa peec pennylane pergolux pleo pliant proxima-fusion qonto quantware rohlik satispay seon sereact tacto the-exploration-company tonies tourlane upvest vaeridion voodoo wayve wemolo wonderful yepoda`,
    lever: `agicap anybotics blablacar cargo-partner contentsquare farfetch finn gopuff gravisrobotics jobandtalent kpler malt pigment protolabs swile veo verkor`,
    smartrecruiters: `abbvie Accor AccorCorpo AccorHotel AntonPaar1 Aramark ATParchitekteningenieure BoschGroup brainlab Continental DeliveryHero DeltaElectronics DreesSommerSE eurofins HMGroup METROMAKRO NielsenIQ Primark rexel1 ScalableGmbH securitas SGS Sixt umdaschgroup Wise`,
    personio: `1komma5grad aroundhome bikeleasing cargobeamer circus esmc everphone filics goodbytz holy junglueck magazino mercanis mynaric oatsome personio proglove reverion snocks thermondo vivid westhouse westwing`,
    recruitee: `allego climeworks customssupport dpd eleqtron emobility everdrop fastned lillydoo limehome myflexbox pretamanger qblox rebuy seenons urbanarrow uturn`,
  };

  // Job titles worth reading. The fit score then decides.
  const WANT = /operations|operational|logisti|supply.chain|transport|last.?mile|fleet|3pl|warehouse|dispatch|delivery (manager|lead|network)|carrier|inbound|outbound|distribution|fulfil|procure|sourcing|purchas|buyer|inventory|(demand|supply|material|production|capacity)s? plann|vendor|supplier|category manager|quality|food safety|haccp|continuous improvement|process (improvement|manager|excellence|specialist|optimi)|excellence|\blean\b|(project|program|programme|implementation|rollout|deployment|launch|expansion|city|site|area|hub|regional|country|market|general|plant|facility|kitchen|production) (manager|lead|coordinator|specialist|launcher)|\bpmo\b|mechanical|(design|manufacturing|production|industrial|process) engineer|solidworks|additive|3d.?print|manufacturing|hvac|internal tools|automation (specialist|manager|lead)|founders? associate|chief of staff|catering|kitchen/i;
  const MIN_FIT = 60;

  const get = async (url, type = 'json') => {
    for (let i = 0; ; i++) {
      const r = await fetch(url);
      if (r.ok) return r[type]();
      if (r.status !== 429 || i === 2) throw new Error('HTTP ' + r.status);
      await new Promise((ok) => setTimeout(ok, 4000 * (i + 1)));
    }
  };
  const day = (d) => { const t = new Date(d); return d && !isNaN(t) ? t.toISOString().slice(0, 10) : ''; };
  const nice = (slug) => slug.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());

  // Each reader returns { id, title, company, location, link, posted, jd } or a "more" function that loads the text
  const READ = {
    async greenhouse(s) {
      const base = `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`;
      return (await get(base)).jobs.map((j) => ({ id: String(j.id), title: j.title, company: j.company_name || nice(s), location: (j.location || {}).name, link: j.absolute_url, posted: day(j.first_published || j.updated_at), more: async () => (await get(`${base}/${j.id}`)).content }));
    },
    async ashby(s) {
      return (await get(`https://api.ashbyhq.com/posting-api/job-board/${s}`)).jobs.map((j) => ({ id: j.id, title: j.title, company: nice(s), location: [j.location, ...(j.secondaryLocations || []).map((x) => x.location), j.isRemote ? 'Remote' : ''].filter(Boolean).join(' / '), link: j.jobUrl, posted: day(j.publishedAt), jd: j.descriptionHtml || j.descriptionPlain }));
    },
    async lever(s) {
      return (await get(`https://api.lever.co/v0/postings/${s}?mode=json`)).map((j) => ({ id: j.id, title: j.text, company: nice(s), location: (j.categories.allLocations || [j.categories.location]).join(' / '), link: j.hostedUrl, posted: day(j.createdAt), jd: [j.descriptionPlain, ...(j.lists || []).map((l) => `${l.text}\n${l.content}`), j.additionalPlain].join('\n') }));
    },
    async smartrecruiters(s) {
      const out = [], base = `https://api.smartrecruiters.com/v1/companies/${s}/postings?limit=100`;
      const pages = async (filter, first) => {
        for (let o = 0, d = first; o < 500; o += 100) {
          d = d || await get(`${base}${filter}&offset=${o}`);
          out.push(...d.content.map((j) => ({ id: j.id, title: j.name, company: j.company.name, location: j.location.fullLocation || j.location.city, link: `https://jobs.smartrecruiters.com/${s}/${j.id}`, posted: day(j.releasedDate), more: async () => Object.values((await get(j.ref)).jobAd.sections).map((x) => `${x.title || ''}\n${x.text || ''}`).join('\n') })));
          if (o + 100 >= d.totalFound) break;
          d = null;
        }
      };
      const all = await get(`${base}&offset=0`);
      // very large companies are read country by country
      if (all.totalFound <= 500) await pages('', all); else for (const c of 'de nl at ch be lu fr es pt it ie gb dk se no fi pl cz hu ro ee lt lv gr'.split(' ')) await pages(`&country=${c}`);
      return out;
    },
    async personio(s) {
      const xml = await get(`https://${s}.jobs.personio.de/xml?language=en`, 'text');
      const tag = (x, n) => ((x.match(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`)) || [])[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').trim();
      return [...xml.matchAll(/<position>([\s\S]*?)<\/position>/g)].map(([, x]) => ({ id: tag(x, 'id'), title: E.cleanText(tag(x, 'name')), company: E.cleanText(tag(x, 'subcompany')) || nice(s), location: [tag(x, 'office'), ...[...x.matchAll(/<office>([^<]*)<\/office>/g)].slice(1).map((m) => m[1])].join(' / '), link: `https://${s}.jobs.personio.de/job/${tag(x, 'id')}?language=en`, posted: day(tag(x, 'createdAt')), jd: [...x.matchAll(/<jobDescription>([\s\S]*?)<\/jobDescription>/g)].map(([, y]) => `${tag(y, 'name')}\n${tag(y, 'value')}`).join('\n\n') }));
    },
    async recruitee(s) {
      return (await get(`https://${s}.recruitee.com/api/offers/`)).offers.map((j) => ({ id: String(j.id), title: j.title, company: j.company_name || nice(s), location: [j.location, j.country, j.remote ? 'Remote' : ''].filter(Boolean).join(', '), link: j.careers_url, posted: day(j.published_at), jd: `${j.description}\n${j.requirements}` }));
    },
    async arbeitnow(page) {
      return (await get(`https://www.arbeitnow.com/api/job-board-api?page=${page}`)).data.map((j) => ({ id: j.slug, title: j.title, company: j.company_name, location: j.location + (j.remote ? ' (Remote)' : ''), link: j.url, posted: day(j.created_at * 1000), jd: j.description }));
    },
  };

  // Which career page does a saved link belong to?
  const LINKS = [['greenhouse', /greenhouse\.io\/(?:v1\/boards\/)?([a-z0-9]+)\/jobs\/(\d+)/i], ['ashby', /ashbyhq\.com\/([\w.-]+)\/([0-9a-f-]{36})/i], ['lever', /lever\.co\/([\w-]+)\/([0-9a-f-]{36})/i], ['smartrecruiters', /smartrecruiters\.com\/(\w+)\/(\d+)/i], ['personio', /\/\/([\w-]+)\.jobs\.personio\.\w+\/job\/(\d+)/i]];
  const source = (link) => { for (const [kind, re] of LINKS) { const m = String(link || '').match(re); if (m) return { kind, slug: m[1], id: m[2] }; } return null; };
  const key = (j) => E.cleanText(j.company).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 7) + '|' + E.cleanTitle(j.title).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 36);

  async function pool(list, n, work) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await work(list[i++]); })); }

  // jobs: what is saved already. Returns new jobs, best fit first, and the ids of saved ads that are gone.
  async function run(jobs, { pages = 8, progress = () => {} } = {}) {
    const saved = Object.entries(jobs).filter(([, j]) => j && j.title && j.company), known = new Set(saved.flatMap(([, j]) => [key(j), String(j.link || '').split('?')[0]]));
    const linked = saved.map(([id, j]) => ({ id, j, src: source(j.link) })).filter((x) => x.src);
    const tasks = new Map();
    for (const [kind, list] of Object.entries(BOARDS)) for (const slug of list.trim().split(/\s+/)) tasks.set(`${kind}/${slug.toLowerCase()}`, { kind, slug });
    for (const { src: { kind, slug } } of linked) if (!tasks.has(`${kind}/${slug.toLowerCase()}`)) tasks.set(`${kind}/${slug.toLowerCase()}`, { kind, slug });
    for (let p = 1; p <= pages; p++) tasks.set(`arbeitnow/${p}`, { kind: 'arbeitnow', slug: p });

    const online = new Map(), picked = []; let done = 0, seen = 0, failed = 0;
    await pool([...tasks.entries()], 8, async ([name, { kind, slug }]) => {
      try {
        const list = await READ[kind](slug); seen += list.length;
        online.set(name, new Set(list.map((j) => String(j.id).toLowerCase())));
        for (const j of list) {
          const loc = j.location || '', k = key(j), url = String(j.link).split('?')[0];
          if (!WANT.test(j.title) || ['', 'Outside Europe'].includes(E.country(loc, kind === 'arbeitnow' ? j.link : '')) || known.has(k) || (known.has(url) && !/gh_jid/.test(j.link))) continue;
          known.add(k); picked.push({ ...j, kind });
        }
      } catch (e) { failed++; }
      progress(`Searched ${++done} of ${tasks.size} career pages, ${seen.toLocaleString('en-GB')} jobs read…`);
    });

    const found = []; let read = 0;
    await pool(picked, 6, async ({ more, kind, id, ...j }) => {
      try {
        const job = { ...j, title: E.cleanText(j.title), company: E.cleanText(j.company), location: E.cleanText(j.location), jd: E.cleanText(more ? await more() : j.jd) };
        const fit = E.fitScore(job);
        if (fit.score >= MIN_FIT && fit.german !== 'required' && !fit.why.some((w) => /^Needs|Different|Student|Outside|Below/.test(w))) found.push({ job: { ...job, source: kind === 'arbeitnow' ? 'Arbeitnow' : 'Company career page' }, fit });
      } catch (e) { failed++; }
      progress(`Reading ${++read} of ${picked.length} ads that could fit…`);
    });
    const closed = linked.filter(({ src: { kind, slug, id } }) => { const o = online.get(`${kind}/${slug.toLowerCase()}`); return o && o.size && !o.has(id.toLowerCase()); }).map((x) => x.id);
    return { found: found.sort((a, b) => b.fit.score - a.fit.score), closed, seen, pages: tasks.size, failed };
  }

  return { BOARDS, READ, WANT, source, key, run };
});
