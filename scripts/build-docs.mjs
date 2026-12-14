import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const docsDir = path.join(repoRoot, 'docs');
const srcTsPath = path.join(repoRoot, 'packages', 'app-desktop', 'src', 'domain', 'UserManualContent.ts');
const versionJson = JSON.parse(fs.readFileSync(path.join(repoRoot, 'version.json'), 'utf8'));

// Transpile UserManualContent.ts in-memory so docs/ and in-app manual stay 100% single-source-of-truth!
const tsCode = fs.readFileSync(srcTsPath, 'utf8');
const jsCode = ts.transpileModule(tsCode, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const dataUrl = `data:text/javascript;base64,${Buffer.from(jsCode, 'utf8').toString('base64')}`;
const { USER_MANUAL_SECTIONS } = await import(dataUrl);

fs.mkdirSync(path.join(docsDir, '_sass', 'color_schemes'), { recursive: true });
fs.mkdirSync(path.join(docsDir, 'assets', 'images'), { recursive: true });

// 1. Jekyll _config.yml for just-the-docs
const configYml = `title: PrashnaManjusha User Manual
description: Bilingual (STE English & Marathi) Teacher & Conductor Manual for PrashnaManjusha (प्रश्नमंजुषा) v${versionJson.appVersion}
remote_theme: just-the-docs/just-the-docs@v0.10.0

url: https://mahanvyakti.github.io
baseurl: /PrashnaManjusha

color_scheme: prashna
search_enabled: true
search:
  heading_level: 3
  previews: 2
  rel_url: true

heading_anchors: true
back_to_top: true
back_to_top_text: "Back to top"

mermaid:
  version: "10.9.1"

callouts_level: quiet
callouts:
  tip:
    title: Stage Tip
    color: green
  warning:
    title: Important Guard
    color: yellow
  note:
    title: Note
    color: blue

aux_links:
  "English Manual (STE)":
    - "/en/"
  "मराठी मार्गदर्शिका":
    - "/mr/"

footer_content: "PrashnaManjusha (प्रश्नमंजुषा) v${versionJson.appVersion} — Offline-First Trilingual Quiz Presentation & Management System"
`;
fs.writeFileSync(path.join(docsDir, '_config.yml'), configYml, 'utf8');

// 2. Custom Warm Academic + Royal Brass color scheme matching the app
const scss = `$body-background-color: #faf9f6;
$sidebar-color: #f2f0ea;
$body-text-color: #1c1917;
$body-heading-color: #111318;
$link-color: #8b5a1e;
$btn-primary-color: #8b5a1e;
$border-color: #dfd9cc;
$code-background-color: #f3efe6;
$search-background-color: #ffffff;
`;
fs.writeFileSync(path.join(docsDir, '_sass', 'color_schemes', 'prashna.scss'), scss, 'utf8');

// 3. Root landing page (docs/index.md)
const rootIndexMd = `---
title: Home
layout: home
nav_order: 1
---

# PrashnaManjusha (प्रश्नमंजुषा) — Teacher & Conductor Manual
{: .fs-9 }

Offline-first trilingual quiz presentation and management system for schools (v${versionJson.appVersion}).
{: .fs-6 .fw-300 }

[English User Manual (STE)](./en/){: .btn .btn-primary .fs-5 .mb-4 .mb-md-0 .mr-2 }
[मराठी वापरकर्ता मार्गदर्शिका](./mr/){: .btn .fs-5 .mb-4 .mb-md-0 }

---

## Quick Overview / झटपट ओळख

- **English Manual**: Written in **ASD-STE100 Simplified Technical English (STE)** — short, direct sentences and clear step-by-step actions.
- **मराठी मार्गदर्शिका**: शाळेतील शिक्षक, प्रश्नसंचालक आणि तांत्रिक सहाय्यकांसाठी सोप्या, सुटसुटीत मराठी भाषेत.
- **Offline Ready**: This exact same manual is also built right inside the **PrashnaManjusha** application under **User Manual** in the left menu.
`;
fs.writeFileSync(path.join(docsDir, 'index.md'), rootIndexMd, 'utf8');

function escapeYaml(str) {
  return `"${String(str).replace(/"/g, '\\"')}"`;
}

function renderArticleMarkdown(section, article, lang, articleOrder) {
  const isEn = lang === 'en';
  const otherLang = isEn ? 'mr' : 'en';
  const langRootTitle = isEn ? 'English Manual (STE)' : 'मराठी मार्गदर्शिका';
  const switchLabel = isEn ? 'मराठीत वाचा (Read in Marathi)' : 'Read in English (ASD-STE100 STE)';
  const switchHref = `../../../${otherLang}/${section.slug}/${article.slug}/`;

  const lines = [
    '---',
    `title: ${escapeYaml(article.title[lang])}`,
    'layout: default',
    `parent: ${escapeYaml(section.title[lang])}`,
    `grand_parent: ${escapeYaml(langRootTitle)}`,
    `nav_order: ${articleOrder}`,
    '---',
    '',
    `# ${article.title[lang]}`,
    '',
    `[${switchLabel}](${switchHref}){: .btn .btn-outline .fs-3 }`,
    '',
    `${article.summary[lang]}`,
    '',
  ];

  if (article.screenshot) {
    lines.push(
      `![${article.screenshot.caption[lang]}](../../../assets/images/${article.screenshot.filename})`,
      `*${article.screenshot.caption[lang]}*`,
      ''
    );
  }

  if (article.mermaid) {
    lines.push('```mermaid', article.mermaid, '```', '');
  }

  if (article.steps?.[lang]?.length) {
    lines.push(isEn ? '## Procedure' : '## पायऱ्या', '');
    article.steps[lang].forEach((step, idx) => {
      lines.push(`${idx + 1}. ${step}`);
    });
    lines.push('');
  }

  if (article.table) {
    const hdr = article.table.headers[lang];
    lines.push(`| ${hdr.join(' | ')} |`);
    lines.push(`| ${hdr.map(() => '---').join(' | ')} |`);
    for (const row of article.table.rows) {
      lines.push(`| ${row[lang].join(' | ')} |`);
    }
    lines.push('');
  }

  if (article.callout) {
    lines.push(
      `{: .${article.callout.kind} }`,
      `> **${article.callout.title[lang]}**`,
      `>`,
      `> ${article.callout.text[lang]}`,
      ''
    );
  }

  return lines.join('\n');
}

for (const lang of ['en', 'mr']) {
  const isEn = lang === 'en';
  const langDir = path.join(docsDir, lang);
  fs.mkdirSync(langDir, { recursive: true });
  const langTitle = isEn ? 'English Manual (STE)' : 'मराठी मार्गदर्शिका';
  const navOrder = isEn ? 2 : 3;

  const langIndex = [
    '---',
    `title: ${escapeYaml(langTitle)}`,
    'layout: default',
    `nav_order: ${navOrder}`,
    'has_children: true',
    '---',
    '',
    `# ${langTitle}`,
    '',
    isEn
      ? 'Select a topic below. All procedures follow **ASD-STE100 Simplified Technical English (STE)**.'
      : 'खालीलपैकी योग्य विभाग निवडा. प्रत्येक कृती सोप्या व स्पष्ट मराठीत दिली आहे.',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(langDir, 'index.md'), langIndex, 'utf8');

  for (const section of USER_MANUAL_SECTIONS) {
    const secDir = path.join(langDir, section.slug);
    fs.mkdirSync(secDir, { recursive: true });

    const secIndex = [
      '---',
      `title: ${escapeYaml(section.title[lang])}`,
      'layout: default',
      `parent: ${escapeYaml(langTitle)}`,
      `nav_order: ${section.order}`,
      'has_children: true',
      '---',
      '',
      `# ${section.title[lang]}`,
      '',
      `${section.subtitle[lang]}`,
      '',
    ].join('\n');
    fs.writeFileSync(path.join(secDir, 'index.md'), secIndex, 'utf8');

    section.articles.forEach((article, aIdx) => {
      const md = renderArticleMarkdown(section, article, lang, aIdx + 1);
      fs.writeFileSync(path.join(secDir, `${article.slug}.md`), md, 'utf8');
    });
  }
}

console.log(`[docs] Generated bilingual Jekyll just-the-docs site in ${docsDir} (${USER_MANUAL_SECTIONS.length} sections x 2 languages).`);
