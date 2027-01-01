# career-ops-web

Job board and CV Studio. Jobs and CVs are stored in Firebase under `career-ops/`.

| File | What it does |
|---|---|
| `index.html` | Job board: find and add jobs, see how well they fit, track status, download the CV (Word, PDF) and cover letter |
| `cv-studio.html` | Shows, edits, saves, prints and exports the CV and cover letter for one job |
| `cv_engine.js` | Builds the CV and cover letter from the job description and scores the fit. Your facts are at the top of this file |
| `job_finder.js` | Searches company career pages in Europe for new jobs. Add more companies in BOARDS at the top of this file |
| `daily.js` | Helper for the daily task: finds and saves new jobs, picks the best ones and attaches their files. Never sends an application |
| `cv_browser.js` | Word and PDF export, and safe loading for the two pages |

A CV and a cover letter are built when you add a job. To change your details, edit the FACTS part of `cv_engine.js`, then rebuild:

```
npm i docx@9.5.1
node cv_engine.js              # jobs with status "new"
node cv_engine.js --all        # every job you have not applied to yet
node cv_engine.js --job <id>   # one job
```

Where it is stored: `jobs/{id}`, `cvs/{id}/docx` (CV), `cvs/{id}/letter` (cover letter) and `cvs/{id}/versions` (edits saved in CV Studio).
