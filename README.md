# RoboWM68 Evaluation Atlas

A static research website for comparing generated robot-manipulation videos from **LVP**, **Cosmos 2.5**, and **Cosmos 3 seed101** on the common RoboWM68 task set.

The site combines, per video:

- standardized **human annotations** and failure descriptions
- **RoboWM** task-stage results
- **PAI** metrics
- **PDI** metrics and grades
- **RBench** metrics
- **VideoCon-Physics**

It is designed to work directly on **GitHub Pages** without npm, React, or a build step.

## 1. Put this folder in Downloads/Harvard

A convenient location is:

```bash
~/Downloads/Harvard/robowm68-evaluation-atlas
```

The website itself can live anywhere, but the video-copy helper assumes your current Harvard directory layout when you pass `~/Downloads/Harvard` to it.

## 2. Copy the videos into the website

Your current source directories are mapped as follows:

```text
~/Downloads/Harvard/
├── LVP/
│   └── robowm_lvp_records/
│       └── robowm_lvp_68_numbered/
│           └── videos/          -> videos/lvp/
├── Cosmos3/
│   └── seed101/                 -> videos/cosmos3-seed101/
└── Cosmos2.5/
    └── Videos/                  -> videos/cosmos2.5/
```

Run:

```bash
cd ~/Downloads/Harvard/robowm68-evaluation-atlas
bash scripts/copy_videos.sh "$HOME/Downloads/Harvard"
```

Expected counts:

- LVP: 68
- Cosmos 3 seed101: 68
- Cosmos 2.5: 61

Cosmos 2.5 is intentionally sparse: the current evaluation tables omit indices 19, 20, 48, 49, 50, 51, and 52.

## 3. Preview locally

Do **not** double-click `index.html`, because browsers block local JSON fetches from `file://` URLs.

Instead:

```bash
cd ~/Downloads/Harvard/robowm68-evaluation-atlas
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## 4. Create a new GitHub repository

Suggested repository name:

```text
robowm68-evaluation-atlas
```

From this folder:

```bash
git init
git add .
git commit -m "Initial RoboWM68 evaluation atlas"
git branch -M main
git remote add origin git@github.com:YOUR_GITHUB_USERNAME/robowm68-evaluation-atlas.git
git push -u origin main
```

Then on GitHub:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**.
4. Save.

Because all URLs are relative, the site works correctly under a project-style GitHub Pages URL.

## 5. Check video size before pushing

Run:

```bash
bash scripts/check_repo_size.sh
```

The script reports the total video size and largest individual files. GitHub rejects individual regular Git objects above 100 MB. If the overall video collection becomes too large for a normal repository, keep this website/data repo and move the videos to a dedicated static host or object store later.

## Website structure

```text
index.html              main page / application shell
styles.css              full responsive visual design
app.js                  filters, dashboard, detail modal, pagination
data/videos.json        consolidated per-video records
data/summary.json       model-level summary values
source_data/             original uploaded evaluator tables
videos/                  local/static video assets
scripts/copy_videos.sh   copies videos from Downloads/Harvard
scripts/check_repo_size.sh
```

## What is displayed per video

### Human annotation

Four standardized scores, where **1.00 means fewer/no observed errors**:

- Task
- Contact
- Geometry
- Penetration

The detail view also shows all binary error subtypes, task outcome, execution impact, generation prompt, and the written error description.

### RoboWM

- overall success
- contact
- pick
- in-trash
- above-drawer
- in-drawer
- close-drawer
- place

Only task-relevant fields are populated in the source evaluator output.

### PAI

- Background Consistency
- Imaging Quality
- Motion Smoothness
- Subject Consistency

### PDI

- Final PDI Score
- Grade / Overall Grade
- Scale Component
- Trajectory Component
- Rigidity ε
- View Consistency
- Rigidity audit fields

**Lower final PDI score is better.**

### RBench + VideoCon

- Physical Plausibility, raw 1–5
- Task Adherence, raw 1–5
- Robot Stability, raw 1–15
- Motion Amplitude, raw magnitude
- Motion Smoothness, raw 0–1
- VideoCon Physics, raw 0–1

The website intentionally keeps these native scales instead of creating an arbitrary all-in-one score.

## Current data caveats

- The website includes only the three requested datasets: LVP RoboWM68, Cosmos 2.5, and Cosmos 3 seed101. Extra Cosmos 3 seeds, Wan, and LVP100 rows found in some evaluator workbooks are excluded.
- One LVP row (`RoboWM_007`) and one Cosmos 3 row (`cosmos_RoboWM_007`) have incomplete standardized human scores in the uploaded annotation table. The website labels them as incomplete rather than inventing values.
- Cosmos 2.5 RoboWM stage results are loaded from the separately supplied `Cosmos2.5_RoboWM.csv` and aligned by task + episode to the 61 available generations.
- The supplied RBench table has no VideoCon-Physics values for Cosmos 3 seed101, so those fields remain blank.

## Updating data later

The current `data/*.json` files were generated from the uploaded tables. If you change the annotation or evaluator spreadsheets, regenerate the JSON before publishing the next site version. Keeping the site data in JSON makes the front-end fast and avoids requiring spreadsheet parsing in the browser.


## Benchmark subscore display

The Overview page now includes a dedicated **All Benchmark Subscores** section. It lists every supplied component separately for Human Annotation, RoboWM, PAI, PDI, RBench, and VideoCon-Physics. Per-video detail dialogs also show every available component; task-inapplicable RoboWM stages are marked `N/A` rather than silently omitted.
