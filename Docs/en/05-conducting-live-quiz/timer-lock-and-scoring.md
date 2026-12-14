---
title: "Timer, Lock, Reveal, Pass, and Undo"
layout: default
parent: "Conducting a Live Quiz"
grand_parent: "English Manual (STE)"
nav_order: 2
---

# Timer, Lock, Reveal, Pass, and Undo

[मराठीत वाचा (Read in Marathi)](../../../mr/05-conducting-live-quiz/timer-lock-and-scoring/){: .btn .btn-outline .fs-3 }

Follow a safe 4-step rhythm for every question so no accidental clicks or wrong buzzers happen.

```mermaid
flowchart LR
  S1["1. Read Question
(Timer Idle · Safe)"] -->|"Press Space"| S2["2. Timer Running
(Select Option A-D)"]
  S2 -->|"Press L"| S3["3. Option Locked
(Timer Paused)"]
  S3 -->|"Press R"| S4["4. Revealed & Scored
(Audio + Points)"]
  S3 -.->|"Ctrl+Z"| S2
```

## Procedure

1. Read the question aloud. Answering buttons stay safely locked until you start the timer.
2. Press Space or click Start to begin the countdown timer.
3. Click the team’s chosen option (A–D), then press L or click Lock Option. Locking pauses the timer immediately.
4. If you locked the wrong option before Reveal, press Ctrl+Z to unlock it cleanly.
5. Press R or click Reveal & Auto-Score to reveal the answer, play audio, and update scores.
6. If the team passes (in Pass/Bounce rounds), press P to bounce the question to the next table.

{: .warning }
> **Time-Up Freeze Guard**
>
> When the timer reaches 0s, option buttons freeze automatically. Click Pass (P), Reveal (No Answer), or Reset Timer to grant extra time.
