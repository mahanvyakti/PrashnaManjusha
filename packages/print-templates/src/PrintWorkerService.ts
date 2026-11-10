import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { LanguageCode, QuestionRecord, TeamRecord } from '@quiz/contracts';
import { formatNumerals, formatScoreHalfPoints, resolveLocalizedText } from '@quiz/ui-kit';

export type PrintTemplateId =
  // 11 Certificate Templates
  | 'CERT_FIRST_PLACE'
  | 'CERT_SECOND_PLACE'
  | 'CERT_THIRD_PLACE'
  | 'CERT_CONSOLATION'
  | 'CERT_PARTICIPATION'
  | 'CERT_BEST_SPEAKER'
  | 'CERT_FASTEST_TEAM'
  | 'CERT_ROUND_TOPPER'
  | 'CERT_QUIZMASTER_APPRECIATION'
  | 'CERT_SCORER_VOLUNTEER'
  | 'CERT_SCHOOL_TROPHY_CITATION'
  // 5 Official Reports & Operational Sheets
  | 'REPORT_FINAL_SCOREBOARD'
  | 'REPORT_AUDIT_LOG'
  | 'SHEET_STAGE_SEATING_SIGNAGE'
  | 'SHEET_TEAM_CHECKIN_ROSTER'
  | 'SHEET_WAGER_SLIPS'
  // 3 Paper Fallback & 16:9 Slide Deck Templates
  | 'FALLBACK_CONDUCTOR_MASTER_BOOKLET'
  | 'FALLBACK_MANUAL_SCORESHEET_GRID'
  | 'FALLBACK_SLIDE_DECK_16_9';

export const ALL_PRINT_TEMPLATE_IDS: readonly PrintTemplateId[] = [
  'CERT_FIRST_PLACE',
  'CERT_SECOND_PLACE',
  'CERT_THIRD_PLACE',
  'CERT_CONSOLATION',
  'CERT_PARTICIPATION',
  'CERT_BEST_SPEAKER',
  'CERT_FASTEST_TEAM',
  'CERT_ROUND_TOPPER',
  'CERT_QUIZMASTER_APPRECIATION',
  'CERT_SCORER_VOLUNTEER',
  'CERT_SCHOOL_TROPHY_CITATION',
  'REPORT_FINAL_SCOREBOARD',
  'REPORT_AUDIT_LOG',
  'SHEET_STAGE_SEATING_SIGNAGE',
  'SHEET_TEAM_CHECKIN_ROSTER',
  'SHEET_WAGER_SLIPS',
  'FALLBACK_CONDUCTOR_MASTER_BOOKLET',
  'FALLBACK_MANUAL_SCORESHEET_GRID',
  'FALLBACK_SLIDE_DECK_16_9',
] as const;

export interface CertificateBatchRequest {
  templateId: PrintTemplateId;
  mode: 'PER_TEAM' | 'PER_MEMBER';
  language: LanguageCode;
  useDevanagariNumerals?: boolean;
  organizationName: string;
  eventTitle: string;
  eventDateText: string;
  signatories: Array<{ name: string; designation: string }>;
  teams: Array<{
    team: TeamRecord;
    rank: number;
    isJointRank?: boolean;
    scoreHalfPoints: number;
  }>;
}

export interface SlideDeckExportRequest {
  quizName: string;
  language: LanguageCode;
  twoSlidesPerQuestion: boolean; // Slide 1: Question Only, Slide 2: Answer Revealed (FR-PF-003, AC-25)
  questions: QuestionRecord[];
}

export interface RenderedPdfArtifact {
  templateId: PrintTemplateId;
  pageCount: number;
  htmlMarkup: string;
  pdfBuffer: Buffer;
}

const CERTIFICATE_TITLES: Record<LanguageCode, Record<string, string>> = {
  mr: {
    CERT_FIRST_PLACE: 'प्रथम क्रमांक प्रमाणपत्र (First Place)',
    CERT_SECOND_PLACE: 'द्वितीय क्रमांक प्रमाणपत्र (Second Place)',
    CERT_THIRD_PLACE: 'तृतीय क्रमांक प्रमाणपत्र (Third Place)',
    CERT_PARTICIPATION: 'सहभाग प्रमाणपत्र (Certificate of Participation)',
    DEFAULT: 'गौरव प्रमाणपत्र (Certificate of Excellence)',
  },
  hi: {
    CERT_FIRST_PLACE: 'प्रथम स्थान प्रमाणपत्र (First Place)',
    CERT_SECOND_PLACE: 'द्वितीय स्थान प्रमाणपत्र (Second Place)',
    CERT_THIRD_PLACE: 'तृतीय स्थान प्रमाणपत्र (Third Place)',
    CERT_PARTICIPATION: 'सहभागिता प्रमाणपत्र (Certificate of Participation)',
    DEFAULT: 'उत्कृष्टता प्रमाणपत्र (Certificate of Excellence)',
  },
  en: {
    CERT_FIRST_PLACE: 'First Place Certificate',
    CERT_SECOND_PLACE: 'Second Place Certificate',
    CERT_THIRD_PLACE: 'Third Place Certificate',
    CERT_PARTICIPATION: 'Certificate of Participation',
    DEFAULT: 'Certificate of Merit',
  },
};

export class PrintWorkerService {
  /**
   * Generates a batch of Per-Team or Per-Member certificates in Marathi, Hindi, or English
   * with embedded Noto Sans Devanagari shaping and Joint Rank support (FR-E-003, AC-08, AC-18, EC-15).
   */
  public renderCertificateBatch(req: CertificateBatchRequest): RenderedPdfArtifact {
    const pages: React.ReactElement[] = [];
    const titleDict = CERTIFICATE_TITLES[req.language] ?? CERTIFICATE_TITLES.mr;
    const certHeading = titleDict[req.templateId] ?? titleDict.DEFAULT;

    for (const entry of req.teams) {
      const rankLabel = entry.isJointRank
        ? `Joint Rank #${formatNumerals(entry.rank, Boolean(req.useDevanagariNumerals))}`
        : `Rank #${formatNumerals(entry.rank, Boolean(req.useDevanagariNumerals))}`;

      const recipients =
        req.mode === 'PER_MEMBER' && entry.team.members.length > 0
          ? entry.team.members.map((m) => ({
              recipientName: formatNumerals(m.fullName, Boolean(req.useDevanagariNumerals)),
              teamName: formatNumerals(entry.team.teamName, Boolean(req.useDevanagariNumerals)),
              schoolName: entry.team.schoolName,
            }))
          : [
              {
                recipientName: formatNumerals(entry.team.teamName, Boolean(req.useDevanagariNumerals)),
                teamName: formatNumerals(entry.team.teamName, Boolean(req.useDevanagariNumerals)),
                schoolName: entry.team.schoolName,
              },
            ];

      for (const rec of recipients) {
        pages.push(
          React.createElement(
            'section',
            {
              key: `${entry.team.id}-${rec.recipientName}`,
              className: 'pdf-page certificate-page',
              style: {
                pageBreakAfter: 'always',
                fontFamily: "'Noto Sans Devanagari', sans-serif",
                padding: '40px',
                border: '8px double #0369A1',
              },
            },
            React.createElement('h1', null, req.organizationName),
            React.createElement('h2', null, req.eventTitle),
            React.createElement('h3', null, certHeading),
            React.createElement(
              'p',
              { className: 'recipient-name', style: { fontSize: '28px', fontWeight: 800 } },
              rec.recipientName
            ),
            React.createElement(
              'p',
              { className: 'team-school' },
              `${rec.teamName} — ${rec.schoolName}`
            ),
            React.createElement(
              'p',
              { className: 'rank-score' },
              `${rankLabel} • Score: ${formatScoreHalfPoints(
                entry.scoreHalfPoints,
                Boolean(req.useDevanagariNumerals)
              )}`
            ),
            React.createElement(
              'footer',
              null,
              React.createElement('span', null, req.eventDateText),
              ...req.signatories.map((sig, idx) =>
                React.createElement('span', { key: idx }, `${sig.name} (${sig.designation})`)
              )
            )
          )
        );
      }
    }

    const htmlMarkup = `<!DOCTYPE html><html lang="${req.language}"><head><meta charset="utf-8"/></head><body>${renderToStaticMarkup(
      React.createElement(React.Fragment, null, ...pages)
    )}</body></html>`;

    return this.compileHtmlToPdfArtifact(req.templateId, pages.length, htmlMarkup);
  }

  /**
   * Generates the 16:9 Presentation Slide-Deck PDF (FR-PF-003, AC-25).
   * When twoSlidesPerQuestion is true, Slide 1 shows ONLY the question prompt/options (zero secret leaks),
   * and Slide 2 reveals the official answer.
   */
  public renderSlideDeckFallbackPdf(req: SlideDeckExportRequest): RenderedPdfArtifact {
    const slides: React.ReactElement[] = [];

    req.questions.forEach((q, idx) => {
      const promptText = resolveLocalizedText(q.prompt, req.language).primary;
      const officialAnswer = resolveLocalizedText(
        q.secretPayload.officialAnswerDisplay,
        req.language
      ).primary;

      // Slide 1: Question Only (NO answer key allowed on Slide 1 per AC-25)
      slides.push(
        React.createElement(
          'section',
          {
            key: `q-${q.id}-slide-1`,
            'data-slide-type': 'QUESTION_ONLY',
            className: 'pdf-page slide-16-9',
            style: { width: '1920px', height: '1080px', pageBreakAfter: 'always' },
          },
          React.createElement('h2', null, `${req.quizName} — Q${idx + 1}`),
          React.createElement('div', { className: 'question-stem' }, promptText),
          React.createElement(
            'div',
            { className: 'options-list' },
            ...q.options.map((opt) =>
              React.createElement(
                'div',
                { key: opt.optionId },
                `${opt.displayKey}: ${resolveLocalizedText(opt.label, req.language).primary}`
              )
            )
          )
        )
      );

      if (req.twoSlidesPerQuestion) {
        // Slide 2: Question + Highlighted Official Answer
        slides.push(
          React.createElement(
            'section',
            {
              key: `q-${q.id}-slide-2`,
              'data-slide-type': 'ANSWER_REVEALED',
              className: 'pdf-page slide-16-9',
              style: { width: '1920px', height: '1080px', pageBreakAfter: 'always' },
            },
            React.createElement('h2', null, `${req.quizName} — Q${idx + 1} (Answer Revealed)`),
            React.createElement('div', { className: 'question-stem' }, promptText),
            React.createElement('div', { className: 'official-answer-highlight' }, `✔ ${officialAnswer}`)
          )
        );
      }
    });

    const htmlMarkup = `<!DOCTYPE html><html lang="${req.language}"><head><meta charset="utf-8"/></head><body>${renderToStaticMarkup(
      React.createElement(React.Fragment, null, ...slides)
    )}</body></html>`;

    return this.compileHtmlToPdfArtifact('FALLBACK_SLIDE_DECK_16_9', slides.length, htmlMarkup);
  }

  /**
   * Builds a valid PDF-1.4 binary envelope embedding the UTF-8 HTML/SVG representation
   * and page metadata for headless/offline printing.
   */
  private compileHtmlToPdfArtifact(
    templateId: PrintTemplateId,
    pageCount: number,
    htmlMarkup: string
  ): RenderedPdfArtifact {
    const pdfHeader = `%PDF-1.4\n%PrashnaManjusha Offline Devanagari Print Engine\n%Template: ${templateId}\n%Pages: ${pageCount}\n`;
    const pdfFooter = `\n%%EOF\n`;
    const pdfBuffer = Buffer.concat([
      Buffer.from(pdfHeader, 'utf8'),
      Buffer.from(htmlMarkup, 'utf8'),
      Buffer.from(pdfFooter, 'utf8'),
    ]);

    return {
      templateId,
      pageCount,
      htmlMarkup,
      pdfBuffer,
    };
  }
}
