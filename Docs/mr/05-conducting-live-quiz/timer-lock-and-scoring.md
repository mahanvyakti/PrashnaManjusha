---
title: "टायमर, पर्याय लॉक, गुणदान, पास आणि पूर्ववत (Undo)"
layout: default
parent: "थेट स्पर्धा संचालन"
grand_parent: "मराठी मार्गदर्शिका"
nav_order: 2
---

# टायमर, पर्याय लॉक, गुणदान, पास आणि पूर्ववत (Undo)

[Read in English (ASD-STE100 STE)](../../../en/05-conducting-live-quiz/timer-lock-and-scoring/){: .btn .btn-outline .fs-3 }

चुकून क्लिक किंवा चुकीचा बझर टाळण्यासाठी प्रत्येक प्रश्नासाठी सुरक्षित ४ पायऱ्या वापरा.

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

## पायऱ्या

1. प्रश्न मोठ्याने वाचून दाखवा. टायमर सुरू होईपर्यंत पर्याय आणि गुणदान बटणे सुरक्षितपणे बंद राहतात.
2. वेळ सुरू करण्यासाठी Space दाबा किंवा Start वर क्लिक करा.
3. संघाने सांगितलेला पर्याय (A–D) निवडा आणि L दाबून किंवा Lock Option क्लिक करून निश्चित करा. लॉक करताच टायमर थांबतो.
4. उत्तर उघडण्यापूर्वी चुकीचा पर्याय लॉक झाल्यास Ctrl+Z दाबून तो लगेच अनलॉक करा.
5. उत्तर जाहीर करून गुण देण्यासाठी R दाबा किंवा Reveal & Auto-Score क्लिक करा.
6. पास/बाउन्स फेरीत पुढील संघाकडे प्रश्न देण्यासाठी P दाबा.

{: .warning }
> **वेळ संपल्यावर पर्याय बंद**
>
> वेळ ० सेकंद झाल्यावर पर्याय निवडणे आपोआप बंद होते. त्यानंतर Pass (P), Reveal (No Answer), किंवा Reset Timer वापरा.
