# प्रश्नमंजुषा (PrashnaManjusha) — Organizer Quick-Start & Venue Rehearsal Checklist
*(मराठी • हिन्दी • English — Offline-First Quiz Presentation & Management System)*

---

## १. मराठी मार्गदर्शिका (Marathi Quick-Start Guide)

### स्पर्धेपूर्वीची तयारी (Pre-Event Checklist)
1. **सराव मोड (Practice / Demo Quiz):** पहिल्यांदा वापरताना **"सराव प्रश्नमंजुषा (Demo Quiz)"** उघडून सर्व १७ प्रश्न प्रकार आणि प्रोजेक्टर स्क्रीन तपासा.
2. **प्रोजेक्टर जोडणी (Dual-Screen Setup):** लॅपटॉपला HDMI/VGA केबलने प्रोजेक्टर जोडा. `Windows + P` दाबून **Extend** मोड निवडा (Duplicate नाही).
3. **उजेड आणि फॉन्ट तपासणी (Hall Contrast Check):** सभागृहात जास्त उजेड असल्यास **High-Contrast Daylight Theme** वापरा आणि **Washed-Out Projector Simulator** चालू करून शेवटच्या रांगेतील प्रेक्षकांना अक्षरे स्पष्ट दिसतात का ते तपासा.
4. **पेनड्राईव्ह बॅकअप आणि कागदी प्रत (USB & Paper Fallback):**
   - स्पर्धेपूर्वी एक USB पेनड्राईव्ह जोडून **Continuous USB Backup** फोल्डर निवडा.
   - वीज गेल्यास स्पर्धा अखंड चालू ठेवण्यासाठी **Paper Fallback Pack** (संचालक पुस्तिका + गुणपत्रिका) आधीच प्रिंट करून ठेवा.

### महत्त्वाच्या शॉर्टकट की (Live Conductor Keyboard Shortcuts)
- `Space`: पुढील कृती (प्रश्न दाखवा / पर्याय लॉक करा / उत्तर दाखवा)
- `1`, `2`, `3`, `4`: पर्याय A, B, C, D निवडा (किंवा जलद फेरीत बरोबर / चूक / पास)
- `L`: निवडलेला पर्याय लॉक करा (`🔒 LOCKED`)
- `R`: उत्तर उघडा आणि गुण द्या (`✔ CORRECT` / `✖ WRONG`)
- `P`: पुढील संघाकडे प्रश्न पास करा (Pass / Bounce)
- `B`: स्क्रीन तात्पुरती कोरी ठेवा (Hold / Blank Screen)
- `T`: गुणफलक दाखवा (Leaderboard)
- `M`: आवाज बंद/चालू करा (Master Mute)
- `Ctrl + Z`: मागील कृती रद्द करा (Compensating Undo — उत्तराची गोपनीयता राखून!)

---

## २. हिन्दी मार्गदर्शिका (Hindi Quick-Start Guide)

### प्रतियोगिता-पूर्व जाँच सूची (Pre-Event Checklist)
1. **अभ्यास मोड (Practice / Demo Quiz):** पहली बार उपयोग करते समय **"डेमो प्रश्नोत्तरी (17 प्रश्न प्रकार)"** चलाकर प्रोजेक्टर और ध्वनि की जाँच करें।
2. **प्रोजेक्टर डिस्प्ले (Extended Display):** अपने लैपटॉप को प्रोजेक्टर से जोड़ें और डिस्प्ले सेटिंग में **Extend** चुनें।
3. **USB बैकअप और पेपर फ़ॉलबैक (Crash & Power-Outage Readiness):**
   - लाइव सत्र शुरू करने से पहले **Pre-Flight Check** पूरा करें।
   - बिजली कटौती की स्थिति के लिए **Paper Fallback Pack** का PDF प्रिंट निकाल कर रखें।

---

## 3. English Quick-Start & Venue Rehearsal Checklist

### 10-Minute Venue Setup & Pre-Flight Protocol
1. **Display Topology:** Connect the hall projector via HDMI/VGA in **Extended Desktop** mode. PrashnaManjusha automatically opens the **Conductor Console** on your laptop and the **Audience Bento Stage** (with a 5% overscan safe margin and `3vh–8vh` font floors) on the projector.
2. **Pre-Flight Validation (`FR-F-060`):** Click **Pre-Flight Check** to verify:
   - At least 2 checked-in teams are seated.
   - Every round has valid questions and all local media assets (images, audio, video) pass SHA-256 disk verification.
   - External USB backup path is active and Paper Fallback booklets are exported.
3. **LAN Tablet / Scorer Sync (Optional):** Connect the Quizmaster tablet or Scorer laptop to the same local Wi-Fi/hotspot (no internet required) and scan the Host QR code (`http://<host-lan-ip>:4500`).
4. **Power-Cut Recovery:** If power fails mid-round, continue on the printed **Paper Fallback Sheet**. When power returns, PrashnaManjusha automatically restores your exact SQLite WAL state and pauses the active timer—use **Quick Round Score Carry-Over** or **Full Grid Backfill** to sync paper scores in seconds.
