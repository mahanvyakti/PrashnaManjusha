---
title: "Multi-Match Heats and Tournament Brackets"
layout: default
parent: "Building Quizzes & Brackets"
grand_parent: "English Manual (STE)"
nav_order: 2
---

# Multi-Match Heats and Tournament Brackets

[मराठीत वाचा (Read in Marathi)](../../../mr/03-building-a-quiz/matches-and-brackets/){: .btn .btn-outline .fs-3 }

Split 16 teams into 4 matches of 4 teams. Advance the top teams automatically to Semi-Finals and Finals.

```mermaid
flowchart LR
  R1["Round 1 · 16 Teams
4 Matches x 4 Teams"] -->|"Top 2 per Match"| R2["Round 2 · 8 Teams
2 Semi-Finals x 4 Teams"]
  R2 -->|"Top 2 per Match"| R3["Round 3 · 4 Teams
Grand Finale"]
```

## Procedure

1. In Quizzes & Builder -> tab 2 (Rounds & Matches), set Teams per Match (for example, 4) and Advance Count (for example, 2).
2. Choose Top X per Match or Top X Overall for advancement.
3. Click Auto-Generate Matches to create balanced heats with zero duplicate teams.
4. Open tab 3 (Round Questions & Mindmap) to distribute questions evenly across matches and verify subject balance.
