# PrashnaManjusha — Exhaustive Quiz Admin & Conductor Walkthrough Storyboard

- **Output Video:** `demo-studio/output/exhaustive_admin_demo.mp4` (separate from existing `final_demo.mp4`)
- **Audience:** School Quiz Administrators, Teachers, Conductors, and Committee Evaluators
- **Scope:** Full 16-scene end-to-end lifecycle covering Quiz Creation & Lifecycle (`OPEN`/`LIVE`/`PAUSED`/`COMPLETED`), 16-Team Tournament & Mindmap Architecture, Question Lifecycle (Authoring, Versioning & Rollback, Grouping), Teams 360° Hub, Pre-Flight Diagnostics, Stage & Console Themes + Branding Sliders (BVM Emblem + **Late Dr. Pandurang Navandar** Portrait), Pre-Stage Ritual (Rules, Graphical Venue Seating Draw, Round Intro), Live Trilingual KBC Conducting, Pass/Bounce + Atomic Undo + Pause/Resume, Sound Cues + Simplified Mode + Synced Projector + LAN Buzzer, Import/Export/Vault, Multi-Year Analytics, Quiz Wrapped Studio + Live Projector Showcase, 4 SHA-256 Committee Reports, 4 Print Center Formats, and Bilingual User Manual + Final Podium.

| Scene | Title | Key UI Workflows Covered |
|---|---|---|
| `ex_01` | Opening Hook & Offline Architecture | `#FULL_PROJECTOR` KBC Welcome w/ BVM Emblem & Dr. Navandar Tribute -> Live Conductor workspace |
| `ex_02` | Quiz Lifecycle — Creation, Metadata & Rules | `#QUIZZES` -> `+ New Quiz` modal (dates, venue, officials, prizes, fixtures, template) -> `1. Overview, Theme & Audio` trilingual rules & sound toggles |
| `ex_03` | Tournament Architecture — Bracket, Mindmap & Fixtures | `2. Rounds & Bracket Canvas` -> `3. Round Questions & Mindmap` (`Mindmap Canvas` + Subject Fairness) -> `4. Fixtures & Team Mapping` |
| `ex_04` | Question Lifecycle — Authoring, Versioning & Grouping | `#QUESTION_STUDIO` -> `+ New Question` live authoring (trilingual prompt, options, clue, fun fact) -> Edit existing question -> `History` tab -> Group By Subject |
| `ex_05` | Teams 360° Hub & Pre-Flight Readiness | `#TEAMS` -> completed team 360° telemetry (`Team A — Red House`) + inline `Edit Team & POCs` -> `#PRE_FLIGHT` readiness sweep |
| `ex_06` | Stage Themes, Branding Sliders & UI Color Modes | `#STAGE_THEMES` -> live switching (`School Classic`, `Heritage Tribute`, `KBC Studio`), Top Ribbon portrait/emblem scale sliders & footer -> `Display & LAN` Light/Dark & Bronze/Mono UI theme switches |
| `ex_07` | Pre-Stage Ritual — Rules, Graphical Stage Seating & Round Intro | `#LIVE_CONDUCTOR` -> `Rules` screen -> `🪑 Tables (1–4)` modal (`Graphical Venue Layout` + `Swap Tables` + `Project Stage Seating`) -> `Round Intro` |
| `ex_08` | Live KBC Conducting — Trilingual Switch & 4-Step Rhythm | Begin Q1 -> `मराठी` -> `हिं` -> `En` live switch -> `Start Timer` -> Select Option A -> Lock (`L`) -> Reveal & Auto-Score (`R`) -> `Show Fact on Audience Screen` |
| `ex_09` | Pass/Bounce, Atomic Undo & Pause/Resume Lifecycle | Next Q2 -> `Start Timer` -> `Pass / Bounce (P)` -> Select & Lock -> Reveal (+5 steal) -> `Undo Score` atomic reversal -> re-score -> Quiz Lifecycle `PAUSED` -> `Resume Live` |
| `ex_10` | Sound Cues, Simplified Mode, Synced Projector & LAN Buzzer | `▸ Sounds` drawer (11 KBC cues + routing) -> `Simplified` vs `Standard` layout -> `Leaderboard` on `#FULL_PROJECTOR` -> `LAN Session & Role` modal -> `#BUZZER` live team buzzer |
| `ex_11` | Universal Import/Export, Excel Dedupe & SQLite Vault | `#IMPORT_BACKUP` -> `Export` (`.pmquiz.zip`, Excel, Question Paper) -> `Import & Dedupe` -> `Database Vault (SQLite)` |
| `ex_12` | Multi-Year Analytics Engine | `#ANALYTICS` -> Multi-year KPIs, Team standings, Subject/Speed diagnostics & Attempt Ledger |
| `ex_13` | PrashnaManjusha Wrapped Studio & Live Projector Showcase | `#WRAPPED` -> 2025 Completed Quiz -> `KBC Midnight Gold` palette -> cycle posters -> `Team & Student` + `16:9 Slide` -> `Project to Audience` (`QUIZ_WRAPPED_SHOWCASE` live on `#FULL_PROJECTOR`) |
| `ex_14` | School Committee Reports & Tamper-Evident SHA-256 Audit | `#REPORTS` -> `Executive Committee Summary` -> `Forensic Audit Report` (SHA-256 Event Inspector) -> `Question Item Analysis` -> `1-Page Fairness Clearance` |
| `ex_15` | Print & Certificate Studio — All Four Print Formats | `#PRINT_CENTER` -> `Certificates` -> `16:9 Slide Deck` -> `Conductor Booklet` -> `Score Sheet` |
| `ex_16` | Bilingual User Manual & Championship Final Podium | `#USER_MANUAL` English ↔ मराठी + Stage Checklist & Hotkeys -> Completed Quiz `Show Final Podium` -> `#FULL_PROJECTOR` closing frame |
