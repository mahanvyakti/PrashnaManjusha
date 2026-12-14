---
title: "अनेक सामने आणि स्पर्धा ब्रॅकेट"
layout: default
parent: "स्पर्धा, फेऱ्या आणि सामने"
grand_parent: "मराठी मार्गदर्शिका"
nav_order: 2
---

# अनेक सामने आणि स्पर्धा ब्रॅकेट

[Read in English (ASD-STE100 STE)](../../../en/03-building-a-quiz/matches-and-brackets/){: .btn .btn-outline .fs-3 }

१६ संघांचे ४-४ चे चार सामने तयार करा आणि विजेत्यांना आपोआप उपांत्य व अंतिम फेरीत पाठवा.

```mermaid
flowchart LR
  R1["Round 1 · 16 Teams
4 Matches x 4 Teams"] -->|"Top 2 per Match"| R2["Round 2 · 8 Teams
2 Semi-Finals x 4 Teams"]
  R2 -->|"Top 2 per Match"| R3["Round 3 · 4 Teams
Grand Finale"]
```

## पायऱ्या

1. Quizzes & Builder मधील टॅब २ मध्ये एका सामन्यातील संघ (उदा. ४) आणि पुढे जाणारे विजेते (उदा. २) ठरवा.
2. विजेते निवडण्याची पद्धत निवडा: प्रत्येक सामन्यातील टॉप X किंवा एकूण गुणांतील टॉप X.
3. संतुलित सामने तयार करण्यासाठी Auto-Generate Matches वर क्लिक करा.
4. टॅब ३ मध्ये प्रत्येक सामन्यासाठी प्रश्न वाटप करा आणि विषय समतोल तपासा.
