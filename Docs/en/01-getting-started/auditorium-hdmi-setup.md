---
title: "Auditorium HDMI and Audio Setup"
layout: default
parent: "Getting Started"
grand_parent: "English Manual (STE)"
nav_order: 2
---

# Auditorium HDMI and Audio Setup

[मराठीत वाचा (Read in Marathi)](../../../mr/01-getting-started/auditorium-hdmi-setup/){: .btn .btn-outline .fs-3 }

Show the Audience Projector on the hall screen while you control the quiz privately on your laptop.

![Audience Projector Stage with KBC theme, school emblem, and timer.](../../../assets/images/audience-projector.png)
*Audience Projector Stage with KBC theme, school emblem, and timer.*

```mermaid
flowchart LR
  L["Conductor Laptop
#LIVE_CONDUCTOR
(Private Answer Key)"] ==>|"HDMI · Extend Mode"| P["Hall Projector / TV
#FULL_PROJECTOR (F11)
(KBC Stage + Audio)"]
  L -.->|"Local Wi-Fi (Optional)"| B["Team Buzzer Phones
/#BUZZER"]
```

## Procedure

1. Connect the auditorium projector or TV to your laptop with an HDMI cable.
2. Set your display mode to Extend (Windows key + P, then select Extend).
3. In the left menu, click Audience Projector to open the audience screen.
4. Open a second Chrome tab at the same address ending with #FULL_PROJECTOR.
5. Drag that second Chrome tab to the projector monitor and press F11 for fullscreen.
6. Click once on the projector screen to unlock browser audio.

{: .warning }
> **Avoid Duplicate Audio**
>
> The app routes clock ticks and sound effects to the Audience Projector tab automatically so the two tabs do not echo.
