# career-ops-web

Job board and CV Studio. Jobs and CVs are stored in Firebase under `career-ops/`.

| File | What it does |
|---|---|
| `index.html` | Job board: add jobs, track status, download the CV for each job |
| `cv-studio.html` | Shows, edits, saves, prints and exports the CV for one job |
| `cv_engine.js` | Builds a CV from the job description. Your facts are at the top of this file |
| `cv_browser.js` | Word export and safe loading for the two pages |

A CV is built when you add a job. To change your details, edit the FACTS part of `cv_engine.js`, then rebuild:

```
npm i docx@9.5.1
node cv_engine.js              # jobs with status "new"
node cv_engine.js --all        # every job you have not applied to yet
node cv_engine.js --job <id>   # one job
```

Where it is stored: `jobs/{id}`, `cvs/{id}/docx` (Word file) and `cvs/{id}/versions` (edits saved in CV Studio).
