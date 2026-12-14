---
title: "सभागृह HDMI आणि ऑडिओ सेटअप"
layout: default
parent: "सुरुवात करा"
grand_parent: "मराठी मार्गदर्शिका"
nav_order: 2
---

# सभागृह HDMI आणि ऑडिओ सेटअप

[Read in English (ASD-STE100 STE)](../../../en/01-getting-started/auditorium-hdmi-setup/){: .btn .btn-outline .fs-3 }

लॅपटॉपवर स्पर्धा खाजगीरित्या नियंत्रित करा आणि सभागृहाच्या स्क्रीनवर प्रेक्षक दृश्य दाखवा.

![KBC थीम, शाळेचे बोधचिन्ह आणि टायमरसह प्रेक्षक प्रोजेक्टर स्क्रीन.](../../../assets/images/audience-projector.png)
*KBC थीम, शाळेचे बोधचिन्ह आणि टायमरसह प्रेक्षक प्रोजेक्टर स्क्रीन.*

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

## पायऱ्या

1. HDMI केबलने सभागृहाचा प्रोजेक्टर किंवा टीव्ही लॅपटॉपला जोडा.
2. डिस्प्ले मोड Extend वर ठेवा (Windows + P दाबून Extend निवडा).
3. डाव्या मेनूमधून Audience Projector उघडा किंवा दुसऱ्या Chrome टॅबमध्ये #FULL_PROJECTOR उघडा.
4. दुसरी Chrome टॅब प्रोजेक्टरच्या स्क्रीनवर ओढा आणि फुलस्क्रीनसाठी F11 दाबा.
5. ब्राउझरचा आवाज सुरू होण्यासाठी प्रोजेक्टर स्क्रीनवर एकदा क्लिक करा.

{: .warning }
> **दुहेरी आवाज टाळा**
>
> टायमरची टिक-टिक आणि ध्वनी फक्त प्रेक्षक टॅबवर वाजतात, त्यामुळे दोन्ही टॅबमधून दुहेरी आवाज येत नाही.
