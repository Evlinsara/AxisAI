import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Copy,
  Download,
  FileDown,
  FilePenLine,
  FileText,
  FileUp,
  Languages,
  LoaderCircle,
  Mail,
  Mic,
  Paperclip,
  RotateCcw,
  Settings2,
  Sparkles,
  Undo2,
  Upload,
  UserRound,
  WandSparkles,
  X,
} from "lucide-react";
import "./studio.css";

const TEMPLATES = [
  { name: "Project Proposal", desc: "Create a structured project proposal.", icon: ClipboardList },
  { name: "Research Report", desc: "Generate an academic research report.", icon: BookOpen },
  { name: "Business Letter", desc: "Write professional business correspondence.", icon: Mail },
  { name: "Meeting Minutes", desc: "Organize meeting discussions and decisions.", icon: FilePenLine },
  { name: "Resume / CV", desc: "Create a professional resume.", icon: UserRound },
  { name: "General Document", desc: "Start with a blank document.", icon: FileText },
];

function DocumentHeroIllustration() {
  return (
    <div className="ds-hero-illustration" aria-hidden="true">
      <div className="ds-illust-glow" />

      {/* Back-left angled document card */}
      <div className="ds-doc-card ds-doc-back-left">
        <div className="ds-doc-mini-bar" />
        <div className="ds-doc-line is-w75 is-em" />
        <div className="ds-doc-line is-w90" />
        <div className="ds-doc-line is-w65" />
        <div className="ds-doc-line is-w85" />
        <div className="ds-doc-mini-block" />
      </div>

      {/* Back-right angled document card */}
      <div className="ds-doc-card ds-doc-back-right">
        <div className="ds-doc-mini-pill" />
        <div className="ds-doc-line is-w80 is-em" />
        <div className="ds-doc-line is-w95" />
        <div className="ds-doc-line is-w70" />
        <div className="ds-doc-line is-w85" />
        <div className="ds-doc-line is-w55" />
      </div>

      {/* Prominent central floating white document card */}
      <div className="ds-doc-card ds-doc-front">
        <div className="ds-doc-front-head">
          <span className="ds-doc-badge">DOC</span>
          <div className="ds-doc-head-lines">
            <span className="ds-doc-line is-w85 is-dark" />
            <span className="ds-doc-line is-w55 is-soft" />
          </div>
        </div>

        <div className="ds-doc-front-body">
          <div className="ds-doc-line is-w95" />
          <div className="ds-doc-line is-w85" />
          <div className="ds-doc-line is-w70" />
        </div>

        <div className="ds-doc-front-callout">
          <span className="ds-doc-callout-bar" />
          <div className="ds-doc-callout-lines">
            <span className="ds-doc-line is-w80 is-em" />
            <span className="ds-doc-line is-w60" />
          </div>
        </div>

        <div className="ds-doc-front-footer">
          <span className="ds-doc-line is-w55 is-soft" />
          <span className="ds-doc-check-dot" />
        </div>
      </div>

      {/* Decorative emerald sparkles */}
      <svg className="ds-illust-spark ds-spark-1" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
          fill="#08783E"
        />
      </svg>
      <svg className="ds-illust-spark ds-spark-2" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
          fill="#5CA880"
        />
      </svg>
      <svg className="ds-illust-spark ds-spark-3" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 3L13.8 10.2L21 12L13.8 13.8L12 21L10.2 13.8L3 12L10.2 10.2L12 3Z"
          fill="#064B35"
          opacity="0.7"
        />
      </svg>
    </div>
  );
}

const LANGUAGES = ["English", "Malayalam", "Hindi", "French", "German", "Spanish"];

const TONES = [
  "Professional and engaging",
  "Formal and academic",
  "Friendly and conversational",
  "Persuasive and compelling",
  "Technical and informative",
  "Simple and easy to understand",
  "Creative and expressive",
];

const INITIAL_SETTINGS = {
  language: "English",
  tone: "Professional and engaging",
  audience: "General audience",
  structure: "",
  keywords: "",
  examples: "",
  context: "",
};

const INITIAL_ENABLED = {
  language: false,
  tone: true,
  audience: true,
  structure: true,
  keywords: true,
  examples: false,
  context: true,
};

const STORAGE_KEY = "axis-document";

function isSupportedDocumentFile(file) {
  const name = (file?.name || "").toLowerCase();
  return name.endsWith(".pdf") || name.endsWith(".docx");
}

async function apiRequest(endpoint, body) {
  const isFormData = body instanceof FormData;
  const response = await fetch(`/api/documents/${endpoint}`, {
    method: "POST",
    headers: isFormData ? undefined : { "Content-Type": "application/json" },
    body: isFormData ? body : JSON.stringify(body),
  });

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Cannot reach the document backend. Start the backend server and try again.");
  }

  if (!response.ok) {
    throw new Error(data.detail || "Document processing failed. Please check the backend.");
  }

  return data;
}

function buildDocxChildren(markdown, markedLib, docxLib) {
  const {
    BorderStyle,
    HeadingLevel,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docxLib;
  const tokens = markedLib.lexer(markdown || "");
  const children = [];

  const convertInline = (items = [], formatting = {}) => {
    const runs = [];

    items.forEach((item) => {
      if (item.type === "strong" || item.type === "em" || item.type === "del") {
        runs.push(
          ...convertInline(item.tokens || [], {
            ...formatting,
            bold: item.type === "strong" ? true : formatting.bold,
            italics: item.type === "em" ? true : formatting.italics,
            strike: item.type === "del" ? true : formatting.strike,
          })
        );
      } else if (item.type === "codespan") {
        runs.push(
          new TextRun({
            text: item.text,
            font: "Consolas",
            ...formatting,
          })
        );
      } else if (item.type === "br") {
        runs.push(new TextRun({ break: 1 }));
      } else if (item.type === "link") {
        runs.push(
          ...convertInline(item.tokens || [{ type: "text", text: item.text }], formatting)
        );
      } else if ((item.type === "text" || item.type === "paragraph") && item.tokens) {
        runs.push(...convertInline(item.tokens, formatting));
      } else {
        const text = item.text ?? item.raw ?? "";
        if (text) {
          runs.push(
            new TextRun({
              text,
              ...formatting,
            })
          );
        }
      }
    });

    return runs;
  };

  tokens.forEach((token) => {
    if (token.type === "heading") {
      const level = Math.min(Math.max(token.depth, 1), 3);
      children.push(
        new Paragraph({
          heading: [
            HeadingLevel.HEADING_1,
            HeadingLevel.HEADING_2,
            HeadingLevel.HEADING_3,
          ][level - 1],
          children: convertInline(token.tokens),
          spacing: { before: 240, after: 120 },
        })
      );
    } else if (token.type === "paragraph") {
      children.push(
        new Paragraph({
          children: convertInline(token.tokens),
          spacing: { after: 180 },
        })
      );
    } else if (token.type === "list") {
      token.items.forEach((item, index) => {
        children.push(
          new Paragraph({
            bullet: token.ordered ? undefined : { level: 0 },
            children: [
              ...(token.ordered ? [new TextRun(`${index + 1}. `)] : []),
              ...convertInline(item.tokens),
            ],
            spacing: { after: 100 },
          })
        );
      });
    } else if (token.type === "blockquote") {
      (token.tokens || []).forEach((item) => {
        children.push(
          new Paragraph({
            indent: { left: 500 },
            children: convertInline(item.tokens || [{ type: "text", text: item.text || "" }]),
            spacing: { after: 120 },
          })
        );
      });
    } else if (token.type === "code") {
      (token.text || "").split("\n").forEach((line) => {
        children.push(
          new Paragraph({
            indent: { left: 360 },
            children: [
              new TextRun({
                text: line || " ",
                font: "Consolas",
                size: 20,
              }),
            ],
            spacing: { after: 60 },
          })
        );
      });
    } else if (token.type === "table") {
      const headerRow = new TableRow({
        children: (token.header || []).map(
          (cell) =>
            new TableCell({
              children: [
                new Paragraph({
                  children: convertInline(cell.tokens || [{ type: "text", text: cell.text || "" }], {
                    bold: true,
                  }),
                }),
              ],
            })
        ),
      });
      const bodyRows = (token.rows || []).map(
        (row) =>
          new TableRow({
            children: row.map(
              (cell) =>
                new TableCell({
                  children: [
                    new Paragraph({
                      children: convertInline(cell.tokens || [{ type: "text", text: cell.text || "" }]),
                    }),
                  ],
                })
            ),
          })
      );
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...bodyRows],
        })
      );
      children.push(new Paragraph({ text: "", spacing: { after: 120 } }));
    } else if (token.type === "hr") {
      children.push(
        new Paragraph({
          text: "",
          border: {
            bottom: {
              style: BorderStyle.SINGLE,
              size: 1,
              color: "AAAAAA",
              space: 1,
            },
          },
          spacing: { before: 120, after: 120 },
        })
      );
    }
  });

  if (children.length === 0) {
    children.push(new Paragraph({ text: markdown || "" }));
  }

  return children;
}

const PDF_ENTITY_MAP = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "–",
  "&mdash;": "—",
  "&hellip;": "…",
  "&copy;": "©",
  "&reg;": "®",
  "&trade;": "™",
};

function decodePdfEntities(text) {
  if (!text) return "";
  return String(text)
    .replace(/&(?:amp|lt|gt|quot|#39|#x27|apos|nbsp|ndash|mdash|hellip|copy|reg|trade);/g, (m) => PDF_ENTITY_MAP[m] ?? m)
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function normalizePdfText(text) {
  return decodePdfEntities(text)
    .replace(/\u00A0/g, " ")
    .replace(/\u200B|\u200C|\u200D|\uFEFF/g, "")
    .replace(/[→➔➜]/g, "->")
    .replace(/[←]/g, "<-")
    .replace(/[⇒]/g, "=>")
    .replace(/[✓✔]/g, "[x]")
    .replace(/[✗✘]/g, "[ ]")
    .replace(/[▪▫◦●]/g, "•");
}

function hasUnsupportedPdfScript(text) {
  // Built-in PDF standard Helvetica supports WinAnsi/Latin-1 + common punctuation.
  // Detect non-Latin scripts (e.g. Malayalam, Hindi/Devanagari, Arabic, CJK) for fallback.
  return /[\u0370-\u1FFF\u2C00-\uFFFF]/.test(
    normalizePdfText(text).replace(/[–—‘’“”•…€™]/g, "")
  );
}

function buildSelectablePdf(markdown, markedLib, JsPDF) {
  const doc = new JsPDF({
    unit: "mm",
    format: "a4",
    orientation: "portrait",
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 20;
  const marginRight = 20;
  const marginTop = 20;
  const marginBottom = 22;
  const contentWidth = pageWidth - marginLeft - marginRight;
  const maxY = pageHeight - marginBottom;

  const COLORS = {
    heading: [17, 24, 39],
    subheading: [31, 41, 55],
    body: [38, 46, 58],
    muted: [100, 116, 139],
    quoteText: [71, 85, 105],
    quoteBar: [148, 163, 184],
    rule: [203, 213, 225],
    titleRule: [51, 65, 85],
    codeBg: [244, 246, 248],
    codeBorder: [226, 232, 240],
    codeText: [30, 41, 59],
    tableHeaderBg: [241, 245, 249],
    tableStripeBg: [250, 251, 252],
    tableBorder: [203, 213, 225],
  };

  let cursorY = marginTop;
  let isFirstBlock = true;

  const addNewPage = () => {
    doc.addPage();
    cursorY = marginTop;
  };

  const ensureSpace = (neededMm) => {
    if (cursorY > marginTop && cursorY + neededMm > maxY) {
      addNewPage();
    }
  };

  const resolveFont = (run) => {
    if (run.code) {
      return { font: "courier", style: "normal" };
    }
    if (run.bold && run.italic) return { font: "helvetica", style: "bolditalic" };
    if (run.bold) return { font: "helvetica", style: "bold" };
    if (run.italic) return { font: "helvetica", style: "italic" };
    return { font: "helvetica", style: "normal" };
  };

  const collectInlineRuns = (items = [], style = {}) => {
    const runs = [];
    items.forEach((item) => {
      if (!item) return;
      if (item.type === "strong" || item.type === "em" || item.type === "del") {
        runs.push(
          ...collectInlineRuns(item.tokens || [], {
            ...style,
            bold: item.type === "strong" ? true : style.bold,
            italic: item.type === "em" ? true : style.italic,
            strike: item.type === "del" ? true : style.strike,
          })
        );
      } else if (item.type === "codespan") {
        runs.push({
          text: normalizePdfText(item.text || ""),
          ...style,
          code: true,
        });
      } else if (item.type === "br") {
        runs.push({ text: "\n", ...style, isBreak: true });
      } else if (item.type === "link") {
        runs.push(
          ...collectInlineRuns(
            item.tokens && item.tokens.length
              ? item.tokens
              : [{ type: "text", text: item.text || item.href || "" }],
            style
          )
        );
      } else if (item.type === "escape") {
        runs.push({ text: normalizePdfText(item.text || ""), ...style });
      } else if (item.type === "html") {
        const stripped = normalizePdfText((item.text || item.raw || "").replace(/<[^>]+>/g, ""));
        if (stripped) runs.push({ text: stripped, ...style });
      } else if ((item.type === "text" || item.type === "paragraph") && item.tokens && item.tokens.length) {
        runs.push(...collectInlineRuns(item.tokens, style));
      } else {
        const text = normalizePdfText(item.text ?? item.raw ?? "");
        if (text) {
          runs.push({ text, ...style });
        }
      }
    });
    return runs;
  };

  const wrapRichRuns = (runs, maxWidth, fontSize) => {
    const logicalParagraphs = [[]];
    runs.forEach((run) => {
      if (run.isBreak) {
        logicalParagraphs.push([]);
        return;
      }
      const parts = String(run.text || "").split("\n");
      parts.forEach((part, idx) => {
        if (idx > 0) logicalParagraphs.push([]);
        if (part) {
          logicalParagraphs[logicalParagraphs.length - 1].push({ ...run, text: part });
        }
      });
    });

    const allLines = [];
    const measure = (text, font, style, size) => {
      doc.setFont(font, style);
      doc.setFontSize(size);
      return doc.getTextWidth(text);
    };

    logicalParagraphs.forEach((paraRuns) => {
      if (!paraRuns.length) {
        allLines.push([]);
        return;
      }

      const pieces = [];
      paraRuns.forEach((run) => {
        const { font, style } = resolveFont(run);
        const size = run.code ? Math.max(fontSize - 0.8, 8) : fontSize;
        const segments = run.text.match(/\S+|\s+/g) || [];
        segments.forEach((seg) => {
          const isSpace = /^\s+$/.test(seg);
          const text = isSpace ? " " : seg;
          const width = measure(text, font, style, size);

          if (!isSpace && width > maxWidth) {
            // Break overlong token (e.g. URL) cleanly across lines
            let chunk = "";
            for (const ch of text) {
              const next = chunk + ch;
              if (chunk && measure(next, font, style, size) > maxWidth) {
                pieces.push({
                  text: chunk,
                  font,
                  style,
                  size,
                  code: !!run.code,
                  strike: !!run.strike,
                  isSpace: false,
                  width: measure(chunk, font, style, size),
                });
                chunk = ch;
              } else {
                chunk = next;
              }
            }
            if (chunk) {
              pieces.push({
                text: chunk,
                font,
                style,
                size,
                code: !!run.code,
                strike: !!run.strike,
                isSpace: false,
                width: measure(chunk, font, style, size),
              });
            }
          } else {
            pieces.push({
              text,
              font,
              style,
              size,
              code: !!run.code,
              strike: !!run.strike,
              isSpace,
              width,
            });
          }
        });
      });

      let currentLine = [];
      let currentWidth = 0;

      const flushLine = () => {
        while (currentLine.length && currentLine[currentLine.length - 1].isSpace) {
          currentLine.pop();
        }
        // Merge adjacent spans with identical styling for smooth text selection
        const merged = [];
        currentLine.forEach((seg) => {
          const prev = merged[merged.length - 1];
          if (
            prev &&
            prev.font === seg.font &&
            prev.style === seg.style &&
            prev.size === seg.size &&
            prev.code === seg.code &&
            prev.strike === seg.strike
          ) {
            prev.text += seg.text;
            prev.width = measure(prev.text, prev.font, prev.style, prev.size);
          } else {
            merged.push({ ...seg });
          }
        });
        allLines.push(merged);
        currentLine = [];
        currentWidth = 0;
      };

      pieces.forEach((piece) => {
        if (piece.isSpace && currentLine.length === 0) {
          return;
        }
        if (currentLine.length > 0 && currentWidth + piece.width > maxWidth) {
          flushLine();
          if (piece.isSpace) return;
        }
        currentLine.push(piece);
        currentWidth += piece.width;
      });

      if (currentLine.length > 0) {
        flushLine();
      }
    });

    return allLines;
  };

  const drawWrappedLines = (lines, x, maxWidth, options) => {
    const {
      fontSize = 10.5,
      lineHeight = 5.4,
      color = COLORS.body,
      align = "left",
      onLineDrawn,
    } = options;

    const baselineOffset = fontSize * 0.352778 * 0.84;

    lines.forEach((lineSpans) => {
      if (cursorY + lineHeight > maxY) {
        addNewPage();
      }

      const lineTopY = cursorY;
      const lineWidth = lineSpans.reduce((sum, s) => sum + s.width, 0);

      let curX = x;
      if (align === "center") {
        curX = x + Math.max(0, (maxWidth - lineWidth) / 2);
      } else if (align === "right") {
        curX = x + Math.max(0, maxWidth - lineWidth);
      }

      const baselineY = lineTopY + baselineOffset;

      lineSpans.forEach((span) => {
        if (span.code) {
          doc.setFillColor(...COLORS.codeBg);
          doc.roundedRect(curX - 0.6, lineTopY + 0.4, span.width + 1.2, lineHeight - 0.9, 0.8, 0.8, "F");
          doc.setTextColor(...COLORS.codeText);
        } else {
          doc.setTextColor(...color);
        }

        doc.setFont(span.font, span.style);
        doc.setFontSize(span.size);
        doc.text(span.text, curX, baselineY);

        if (span.strike) {
          const strikeY = baselineY - span.size * 0.352778 * 0.3;
          doc.setDrawColor(...color);
          doc.setLineWidth(0.25);
          doc.line(curX, strikeY, curX + span.width, strikeY);
        }

        curX += span.width;
      });

      if (onLineDrawn) {
        onLineDrawn(lineTopY, lineHeight);
      }

      cursorY += lineHeight;
    });
  };

  const renderHeading = (token) => {
    const depth = Math.min(Math.max(token.depth || 1, 1), 6);
    const isMainTitle = depth === 1 && isFirstBlock;

    const specs = {
      1: isMainTitle
        ? { fontSize: 19, lineHeight: 8.2, spaceBefore: 0, spaceAfter: 5.5, align: "center", color: COLORS.heading, keepWithNext: 22 }
        : { fontSize: 16, lineHeight: 7.2, spaceBefore: 7.5, spaceAfter: 3, align: "left", color: COLORS.heading, keepWithNext: 20 },
      2: { fontSize: 13.5, lineHeight: 6.2, spaceBefore: 6.5, spaceAfter: 2.4, align: "left", color: COLORS.heading, keepWithNext: 18 },
      3: { fontSize: 11.5, lineHeight: 5.5, spaceBefore: 5, spaceAfter: 2, align: "left", color: COLORS.subheading, keepWithNext: 16 },
      4: { fontSize: 10.5, lineHeight: 5.2, spaceBefore: 4, spaceAfter: 1.6, align: "left", color: COLORS.subheading, keepWithNext: 14 },
      5: { fontSize: 10, lineHeight: 5, spaceBefore: 3.5, spaceAfter: 1.4, align: "left", color: COLORS.subheading, keepWithNext: 14 },
      6: { fontSize: 9.5, lineHeight: 4.8, spaceBefore: 3, spaceAfter: 1.2, align: "left", color: COLORS.muted, keepWithNext: 14 },
    };

    const spec = specs[depth];
    const runs = collectInlineRuns(token.tokens || [{ type: "text", text: token.text || "" }], {
      bold: true,
    });
    const lines = wrapRichRuns(runs, contentWidth, spec.fontSize);
    const headingHeight = lines.length * spec.lineHeight;

    if (cursorY > marginTop && spec.spaceBefore > 0) {
      cursorY += spec.spaceBefore;
    }

    ensureSpace(headingHeight + spec.keepWithNext);

    drawWrappedLines(lines, marginLeft, contentWidth, {
      fontSize: spec.fontSize,
      lineHeight: spec.lineHeight,
      color: spec.color,
      align: spec.align,
    });

    if (isMainTitle) {
      cursorY += 1.5;
      doc.setDrawColor(...COLORS.titleRule);
      doc.setLineWidth(0.4);
      doc.line(marginLeft, cursorY, marginLeft + contentWidth, cursorY);
      cursorY += spec.spaceAfter;
    } else if (depth === 1) {
      cursorY += 0.8;
      doc.setDrawColor(...COLORS.rule);
      doc.setLineWidth(0.25);
      doc.line(marginLeft, cursorY, marginLeft + contentWidth, cursorY);
      cursorY += spec.spaceAfter;
    } else {
      cursorY += spec.spaceAfter;
    }
  };

  const renderParagraph = (tokens, x = marginLeft, maxWidth = contentWidth, extraOpts = {}) => {
    const runs = collectInlineRuns(tokens, {
      bold: !!extraOpts.bold,
      italic: !!extraOpts.italic,
    });
    if (!runs.length) return;
    const fontSize = extraOpts.fontSize || 10.5;
    const lineHeight = extraOpts.lineHeight || 5.4;
    const lines = wrapRichRuns(runs, maxWidth, fontSize);
    drawWrappedLines(lines, x, maxWidth, {
      fontSize,
      lineHeight,
      color: extraOpts.color || COLORS.body,
      align: extraOpts.align || "left",
      onLineDrawn: extraOpts.onLineDrawn,
    });
    cursorY += extraOpts.spaceAfter ?? 3.2;
  };

  const renderList = (token, level = 0) => {
    const startNumber = Number.isFinite(token.start) ? token.start : 1;
    const indentMm = level * 6;
    const markerX = marginLeft + indentMm;

    (token.items || []).forEach((item, idx) => {
      const marker = token.ordered ? `${startNumber + idx}.` : "•";
      doc.setFont("helvetica", token.ordered ? "bold" : "normal");
      doc.setFontSize(10.5);
      const markerWidth = token.ordered
        ? Math.max(6.5, doc.getTextWidth(marker) + 2.2)
        : 5;
      const textX = markerX + markerWidth;
      const itemWidth = Math.max(40, contentWidth - indentMm - markerWidth);

      const inlineTokens = [];
      const nestedBlocks = [];

      (item.tokens || []).forEach((child) => {
        if (child.type === "list" || child.type === "blockquote" || child.type === "code") {
          nestedBlocks.push(child);
        } else if (child.type === "text" || child.type === "paragraph") {
          if (child.tokens && child.tokens.length) {
            inlineTokens.push(...child.tokens);
          } else if (child.text) {
            inlineTokens.push({ type: "text", text: child.text });
          }
        } else {
          inlineTokens.push(child);
        }
      });

      const runs = collectInlineRuns(
        inlineTokens.length ? inlineTokens : [{ type: "text", text: item.text || "" }]
      );
      const lines = wrapRichRuns(runs, itemWidth, 10.5);

      ensureSpace(5.4);

      let drewMarker = false;
      drawWrappedLines(lines.length ? lines : [[]], textX, itemWidth, {
        fontSize: 10.5,
        lineHeight: 5.4,
        color: COLORS.body,
        align: "left",
        onLineDrawn: (lineTopY) => {
          if (!drewMarker) {
            drewMarker = true;
            doc.setFont("helvetica", token.ordered ? "bold" : "normal");
            doc.setFontSize(10.5);
            doc.setTextColor(...COLORS.heading);
            doc.text(marker, markerX, lineTopY + 10.5 * 0.352778 * 0.84);
          }
        },
      });

      cursorY += 1.6;

      nestedBlocks.forEach((nested) => {
        if (nested.type === "list") {
          renderList(nested, level + 1);
        } else if (nested.type === "blockquote") {
          renderBlockquote(nested);
        } else if (nested.type === "code") {
          renderCodeBlock(nested);
        }
      });
    });

    if (level === 0) {
      cursorY += 2;
    }
  };

  const renderBlockquote = (token) => {
    const barX = marginLeft + 1.5;
    const textX = marginLeft + 6;
    const quoteWidth = contentWidth - 6;

    const drawQuoteBar = (lineTopY, lineHeight) => {
      doc.setFillColor(...COLORS.quoteBar);
      doc.rect(barX, lineTopY, 0.9, lineHeight, "F");
    };

    const innerTokens = token.tokens || [{ type: "paragraph", text: token.text || "" }];
    innerTokens.forEach((child) => {
      if (child.type === "paragraph" || child.type === "text") {
        renderParagraph(
          child.tokens || [{ type: "text", text: child.text || "" }],
          textX,
          quoteWidth,
          {
            fontSize: 10.2,
            lineHeight: 5.2,
            color: COLORS.quoteText,
            italic: true,
            spaceAfter: 2.2,
            onLineDrawn: drawQuoteBar,
          }
        );
      } else if (child.type === "list") {
        renderList(child, 1);
      }
    });

    cursorY += 1.5;
  };

  const renderCodeBlock = (token) => {
    const rawLines = normalizePdfText(token.text || "").split("\n");
    const fontSize = 8.8;
    const lineHeight = 4.4;
    const padX = 3.5;
    const padY = 2.8;
    const innerWidth = contentWidth - padX * 2;

    doc.setFont("courier", "normal");
    doc.setFontSize(fontSize);

    const wrappedLines = [];
    rawLines.forEach((rawLine) => {
      if (!rawLine) {
        wrappedLines.push("");
        return;
      }
      const split = doc.splitTextToSize(rawLine, innerWidth);
      wrappedLines.push(...split);
    });

    let idx = 0;
    while (idx < wrappedLines.length) {
      const available = maxY - cursorY - padY * 2;
      let maxLinesHere = Math.floor(available / lineHeight);
      if (maxLinesHere < 1) {
        addNewPage();
        maxLinesHere = Math.floor((maxY - cursorY - padY * 2) / lineHeight);
      }
      const chunk = wrappedLines.slice(idx, idx + Math.max(1, maxLinesHere));
      const boxHeight = chunk.length * lineHeight + padY * 2;

      doc.setFillColor(...COLORS.codeBg);
      doc.setDrawColor(...COLORS.codeBorder);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginLeft, cursorY, contentWidth, boxHeight, 1.5, 1.5, "FD");

      doc.setFont("courier", "normal");
      doc.setFontSize(fontSize);
      doc.setTextColor(...COLORS.codeText);

      let lineY = cursorY + padY + fontSize * 0.352778 * 0.84;
      chunk.forEach((line) => {
        if (line) {
          doc.text(line, marginLeft + padX, lineY);
        }
        lineY += lineHeight;
      });

      cursorY += boxHeight + 3.2;
      idx += chunk.length;
    }
  };

  const renderTable = (token) => {
    const headers = token.header || [];
    const rows = token.rows || [];
    const colCount = headers.length;
    if (!colCount) return;

    const fontSize = 9.2;
    const lineHeight = 4.5;
    const padX = 2.5;
    const padY = 2.2;

    // Proportional column widths based on max text length per column
    const colWeights = headers.map((cell, colIdx) => {
      const headerLen = normalizePdfText(cell.text || "").length;
      const bodyMax = rows.reduce((max, row) => {
        const cellText = normalizePdfText(row[colIdx]?.text || "");
        return Math.max(max, cellText.length);
      }, 0);
      return Math.min(Math.max(Math.max(headerLen, bodyMax), 6), 45);
    });
    const totalWeight = colWeights.reduce((sum, w) => sum + w, 0) || colCount;
    const minColWidth = Math.min(18, contentWidth / colCount);
    let colWidths = colWeights.map((w) => Math.max(minColWidth, (w / totalWeight) * contentWidth));
    const widthSum = colWidths.reduce((sum, w) => sum + w, 0);
    colWidths = colWidths.map((w) => (w / widthSum) * contentWidth);

    const alignments = (token.align || []).map((a) => a || "left");

    const prepareRow = (cells, isHeader) => {
      const preparedCells = cells.map((cell, colIdx) => {
        const innerWidth = Math.max(8, colWidths[colIdx] - padX * 2);
        const runs = collectInlineRuns(
          cell?.tokens && cell.tokens.length
            ? cell.tokens
            : [{ type: "text", text: cell?.text || "" }],
          { bold: isHeader }
        );
        const lines = wrapRichRuns(runs, innerWidth, fontSize);
        return {
          lines: lines.length ? lines : [[]],
          align: alignments[colIdx] || "left",
        };
      });
      const maxLines = Math.max(1, ...preparedCells.map((c) => c.lines.length));
      const rowHeight = maxLines * lineHeight + padY * 2;
      return { preparedCells, rowHeight };
    };

    const drawRow = (rowData, isHeader, isStriped) => {
      const { preparedCells, rowHeight } = rowData;
      const rowTopY = cursorY;

      if (isHeader) {
        doc.setFillColor(...COLORS.tableHeaderBg);
        doc.rect(marginLeft, rowTopY, contentWidth, rowHeight, "F");
      } else if (isStriped) {
        doc.setFillColor(...COLORS.tableStripeBg);
        doc.rect(marginLeft, rowTopY, contentWidth, rowHeight, "F");
      }

      doc.setDrawColor(...COLORS.tableBorder);
      doc.setLineWidth(0.25);

      let cellX = marginLeft;
      preparedCells.forEach((cell, colIdx) => {
        const colW = colWidths[colIdx];
        doc.rect(cellX, rowTopY, colW, rowHeight, "S");

        const savedY = cursorY;
        cursorY = rowTopY + padY;
        drawWrappedLines(cell.lines, cellX + padX, colW - padX * 2, {
          fontSize,
          lineHeight,
          color: isHeader ? COLORS.heading : COLORS.body,
          align: cell.align,
        });
        cursorY = savedY;
        cellX += colW;
      });

      cursorY = rowTopY + rowHeight;
    };

    const headerRow = prepareRow(headers, true);
    const bodyRows = rows.map((row) => prepareRow(row, false));

    const firstBodyHeight = bodyRows[0]?.rowHeight || 0;
    ensureSpace(headerRow.rowHeight + firstBodyHeight);
    drawRow(headerRow, true, false);

    bodyRows.forEach((rowData, rowIdx) => {
      if (cursorY + rowData.rowHeight > maxY) {
        addNewPage();
        drawRow(headerRow, true, false);
      }
      drawRow(rowData, false, rowIdx % 2 === 1);
    });

    cursorY += 4;
  };

  const tokens = markedLib.lexer(markdown || "");
  if (!tokens.length && markdown) {
    renderParagraph([{ type: "text", text: markdown }]);
  } else {
    tokens.forEach((token) => {
      if (token.type === "space") return;

      if (token.type === "heading") {
        renderHeading(token);
      } else if (token.type === "paragraph") {
        renderParagraph(token.tokens || [{ type: "text", text: token.text || "" }]);
      } else if (token.type === "list") {
        renderList(token, 0);
      } else if (token.type === "blockquote") {
        renderBlockquote(token);
      } else if (token.type === "code") {
        renderCodeBlock(token);
      } else if (token.type === "table") {
        renderTable(token);
      } else if (token.type === "hr") {
        ensureSpace(7);
        cursorY += 2.5;
        doc.setDrawColor(...COLORS.rule);
        doc.setLineWidth(0.3);
        doc.line(marginLeft, cursorY, marginLeft + contentWidth, cursorY);
        cursorY += 4.5;
      } else if (token.type === "text") {
        renderParagraph(token.tokens || [{ type: "text", text: token.text || "" }]);
      }

      isFirstBlock = false;
    });
  }

  // Add subtle centered page numbers at the bottom of every page
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(`Page ${page} of ${totalPages}`, pageWidth / 2, pageHeight - 10, {
      align: "center",
    });
  }

  return doc;
}

export default function DocumentStudio({ initial = "", files: initialFiles = [] }) {
  const [activeTab, setActiveTab] = useState("Generate");
  const [prompt, setPrompt] = useState(initial || "");
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [selectedTemplate, setSelectedTemplate] = useState("Project Proposal");
  const [files, setFiles] = useState(() =>
    Array.isArray(initialFiles) ? initialFiles.filter(isSupportedDocumentFile) : []
  );
  const [enabled, setEnabled] = useState(INITIAL_ENABLED);
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState(() => {
    const skipped = Array.isArray(initialFiles)
      ? initialFiles.filter((file) => !isSupportedDocumentFile(file))
      : [];
    return skipped.length > 0
      ? {
          text: `Skipped ${skipped.length} unsupported file(s). Document Studio supports PDF and DOCX files.`,
          isError: false,
        }
      : { text: "", isError: false };
  });
  const [loading, setLoading] = useState(false);
  const [generatedContent, setGeneratedContent] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [previousContent, setPreviousContent] = useState(null);
  const [extractedText, setExtractedText] = useState("");
  const [copied, setCopied] = useState(false);
  const [promptKeyboardFocus, setPromptKeyboardFocus] = useState(false);

  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const pointerFocusRef = useRef(false);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore speech cleanup errors
      }
    };
  }, []);

  const showMessage = (text, isError = false) => {
    setStatus({ text, isError });
  };

  const persistGeneratedContent = (value) => {
    setGeneratedContent(value);
    setCopied(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Ignore storage quota errors
    }
  };

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const toggleSetting = (key) => {
    setEnabled((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleTabChange = (tabName) => {
    setActiveTab(tabName);
    if (tabName === "Translate") {
      setEnabled((prev) => ({ ...prev, language: true }));
    }
  };

  const handleFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    const supported = selected.filter(isSupportedDocumentFile);
    const rejected = selected.length - supported.length;

    if (supported.length > 0) {
      setFiles((prev) => [...prev, ...supported]);
    }
    if (rejected > 0) {
      showMessage("Only PDF and DOCX files are supported in Document Studio.", true);
    }
    event.target.value = "";
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const startVoiceInput = () => {
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      showMessage("Voice input stopped.");
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showMessage("Speech recognition is not supported in this browser. Please use Chrome or Edge.", true);
      return;
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;

    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
      showMessage("Listening... Speak clearly.");
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setPrompt((prev) =>
          prev.trim() ? `${prev.trim()} ${transcript}` : transcript
        );
        showMessage("Voice input captured successfully!");
      }
    };

    recognition.onerror = (event) => {
      showMessage(`Voice input error: ${event.error}`, true);
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    try {
      recognition.start();
    } catch {
      showMessage("Could not start voice recognition. Please try again.", true);
      setListening(false);
      recognitionRef.current = null;
    }
  };

  const handleGenerate = async () => {
    const isGenerate = activeTab === "Generate";
    const isRefine = activeTab === "Refine";
    const isTranslate = activeTab === "Translate";

    if (isGenerate && !prompt.trim() && files.length === 0) {
      showMessage("Please enter a prompt or upload a document.", true);
      return;
    }

    if (isRefine && !generatedContent.trim() && !extractedText.trim() && files.length === 0) {
      showMessage("Please generate or upload a document first.", true);
      return;
    }

    if (isRefine && !prompt.trim()) {
      showMessage("Please describe how you want to improve the document.", true);
      return;
    }

    if (
      isTranslate &&
      !generatedContent.trim() &&
      !extractedText.trim() &&
      files.length === 0 &&
      !prompt.trim()
    ) {
      showMessage("Please generate, upload, or enter text to translate.", true);
      return;
    }

    try {
      setLoading(true);
      let documentText = "";

      if (files.length > 0) {
        showMessage("Extracting text from uploaded documents...");

        const extractionResults = await Promise.all(
          files.map(async (file) => {
            const formData = new FormData();
            formData.append("file", file);
            return apiRequest("extract", formData);
          })
        );

        const readableResults = extractionResults.filter((result) =>
          result.extracted_text?.trim()
        );

        if (readableResults.length === 0) {
          showMessage("No readable text was found. Scanned PDFs may require OCR.", true);
          return;
        }

        documentText = readableResults
          .map((result) => `Document: ${result.filename}\n${result.extracted_text}`)
          .join("\n\n");

        setExtractedText(documentText);
      }

      const preferences = Object.fromEntries(
        Object.entries(settings).filter(([key]) => enabled[key])
      );

      let response;

      if (isGenerate) {
        if (files.length === 0) {
          setExtractedText("");
        }

        const effectivePrompt = `
User Instructions:
${prompt.trim() || "Analyze the uploaded document and provide a useful summary."}
${
  documentText
    ? `
Extracted Document Content:
${documentText}

Use the extracted document content as the source for your response.`
    : ""
}
`.trim();

        showMessage("Sending request to AXIS AI...");

        response = await apiRequest("generate", {
          task: "generate",
          template: selectedTemplate,
          prompt: effectivePrompt,
          files: files.map((file) => file.name),
          preferences,
        });
      } else {
        const existingSource =
          generatedContent.trim() || documentText.trim() || extractedText.trim();
        const sourceContent = existingSource || prompt.trim();
        const endpoint = isRefine ? "refine" : "translate";
        const instruction = isRefine
          ? prompt.trim()
          : existingSource
          ? prompt.trim() || "Translate the document naturally."
          : "Translate the document naturally.";

        showMessage(
          isRefine
            ? "Refining your document with AXIS AI..."
            : `Translating your document into ${settings.language}...`
        );

        response = await apiRequest(endpoint, {
          content: sourceContent,
          instruction,
          language: settings.language,
          preferences,
        });
      }

      if (generatedContent) {
        setPreviousContent(generatedContent);
      }
      persistGeneratedContent(response.generated_content || "");
      showMessage(response.message || "Document ready!");
    } catch (error) {
      showMessage(
        error instanceof TypeError
          ? "Cannot reach the document backend. Start the backend server and try again."
          : error.message || "Document processing failed. Please check the backend.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUndo = () => {
    if (previousContent === null) return;
    persistGeneratedContent(previousContent);
    setPreviousContent(null);
    showMessage("Restored previous document version.");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedContent);
      setCopied(true);
      showMessage("Document copied to clipboard!");
    } catch {
      showMessage("Unable to copy document. Please copy it manually.", true);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([generatedContent], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "AXIS_AI_Generated_Document.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showMessage("TXT document downloaded successfully!");
  };

  const handleWordDownload = async () => {
    try {
      const [{ marked }, docxLib, fileSaverMod] = await Promise.all([
        import("marked"),
        import("docx"),
        import("file-saver"),
      ]);
      const saveAs = fileSaverMod.saveAs || fileSaverMod.default?.saveAs || fileSaverMod.default;
      const paragraphs = buildDocxChildren(generatedContent, marked, docxLib);
      const doc = new docxLib.Document({
        sections: [{ children: paragraphs }],
      });
      const blob = await docxLib.Packer.toBlob(doc);
      saveAs(blob, "AXIS_AI_Generated_Document.docx");
      showMessage("Formatted Word document downloaded successfully!");
    } catch (error) {
      console.error("Word export error:", error);
      showMessage("Unable to export Word document.", true);
    }
  };

  const handlePDFDownload = async () => {
    let container;

    try {
      const [{ marked }, jspdfMod] = await Promise.all([
        import("marked"),
        import("jspdf"),
      ]);
      const JsPDF = jspdfMod.jsPDF || jspdfMod.default;

      if (!hasUnsupportedPdfScript(generatedContent)) {
        const doc = buildSelectablePdf(generatedContent, marked, JsPDF);
        doc.save("AXIS_AI_Generated_Document.pdf");
        showMessage("PDF downloaded successfully!");
        return;
      }

      // Fallback for non-Latin scripts (e.g. Malayalam, Hindi) so glyphs render accurately
      const [dompurifyMod, html2pdfMod] = await Promise.all([
        import("dompurify"),
        import("html2pdf.js"),
      ]);
      const DOMPurify = dompurifyMod.default || dompurifyMod;
      const html2pdf = html2pdfMod.default || html2pdfMod;
      const html = await marked.parse(generatedContent);
      const cleanHTML = DOMPurify.sanitize(html);

      container = document.createElement("div");
      container.innerHTML = cleanHTML;

      container.style.width = "170mm";
      container.style.margin = "0 auto";
      container.style.padding = "0";
      container.style.background = "#ffffff";
      container.style.color = "#262e3a";
      container.style.fontFamily = "Arial, sans-serif";
      container.style.fontSize = "10.5pt";
      container.style.lineHeight = "1.6";
      container.style.boxSizing = "border-box";
      container.style.textAlign = "left";

      container.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((heading) => {
        heading.style.setProperty("color", "#111827", "important");
        heading.style.setProperty("background-color", "transparent", "important");
        heading.style.pageBreakAfter = "avoid";
      });

      container.querySelectorAll("h1").forEach((heading, idx) => {
        heading.style.fontSize = idx === 0 ? "19pt" : "16pt";
        heading.style.textAlign = idx === 0 ? "center" : "left";
        heading.style.paddingBottom = "8px";
        heading.style.borderBottom = idx === 0 ? "1.5px solid #334155" : "1px solid #cbd5e1";
        heading.style.marginTop = idx === 0 ? "0" : "20px";
        heading.style.marginBottom = "16px";
      });

      container.querySelectorAll("h2").forEach((heading) => {
        heading.style.fontSize = "13.5pt";
        heading.style.marginTop = "18px";
        heading.style.marginBottom = "8px";
      });

      container.querySelectorAll("h3").forEach((heading) => {
        heading.style.fontSize = "11.5pt";
        heading.style.marginTop = "14px";
        heading.style.marginBottom = "6px";
      });

      container.querySelectorAll("p, li").forEach((element) => {
        element.style.marginBottom = "8px";
        element.style.color = "#262e3a";
      });

      container.querySelectorAll("pre, code").forEach((element) => {
        element.style.fontFamily = "Consolas, monospace";
        element.style.background = "#f4f6f8";
        element.style.color = "#1e293b";
      });

      container.querySelectorAll("pre").forEach((element) => {
        element.style.padding = "10px";
        element.style.borderRadius = "6px";
        element.style.whiteSpace = "pre-wrap";
      });

      container.querySelectorAll("table").forEach((table) => {
        table.style.width = "100%";
        table.style.borderCollapse = "collapse";
        table.style.margin = "12px 0";
      });

      container.querySelectorAll("th, td").forEach((cell) => {
        cell.style.border = "1px solid #cbd5e1";
        cell.style.padding = "6px 8px";
        cell.style.color = "#262e3a";
      });

      document.body.appendChild(container);

      await html2pdf()
        .set({
          margin: [20, 20, 22, 20],
          filename: "AXIS_AI_Generated_Document.pdf",
          image: {
            type: "jpeg",
            quality: 0.98,
          },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
          },
          jsPDF: {
            unit: "mm",
            format: "a4",
            orientation: "portrait",
          },
          pagebreak: {
            mode: ["css", "legacy"],
          },
        })
        .from(container)
        .save();

      showMessage("PDF downloaded successfully!");
    } catch (error) {
      console.error("PDF export error:", error);
      showMessage("Unable to export PDF document.", true);
    } finally {
      if (container && container.parentNode) {
        container.parentNode.removeChild(container);
      }
    }
  };

  const renderPreference = (key, label, content) => (
    <div className="ds-preference-item">
      <div className="ds-preference-heading">
        <label>{label}</label>
        <button
          type="button"
          className={`ds-toggle ${enabled[key] ? "active" : ""}`}
          onClick={() => toggleSetting(key)}
          aria-pressed={enabled[key]}
          aria-label={`Toggle ${label}`}
        >
          <span />
        </button>
      </div>
      {enabled[key] && <div className="ds-preference-control">{content}</div>}
    </div>
  );

  const wordCount = generatedContent.match(/\S+/g)?.length || 0;

  return (
    <div className="document-studio">
      {/* Subtle flowing mint-green organic waves behind hero */}
      <div className="ds-bg-waves" aria-hidden="true">
        <svg viewBox="0 0 1440 340" preserveAspectRatio="none" className="ds-bg-wave-svg">
          <defs>
            <linearGradient id="dsBgSoft1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E6F5EC" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#D7EFE0" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FAFBFA" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="dsBgSoft2" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C8E5D4" stopOpacity="0.54" />
              <stop offset="65%" stopColor="#E6F5EC" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#FAFBFA" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 0 L1440 0 L1440 215 C1210 280, 960 160, 690 220 C440 276, 200 236, 0 185 Z"
            fill="url(#dsBgSoft1)"
          />
          <path
            d="M540 0 L1440 0 L1440 285 C1225 320, 1020 230, 825 262 C665 288, 575 155, 540 0 Z"
            fill="url(#dsBgSoft2)"
          />
        </svg>
      </div>

      {/* Compact Two-Column Premium Hero */}
      <header className="ds-hero">
        <div className="ds-hero-left">
          <div className="ds-workspace-pill">
            <svg className="ds-pill-spark" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 1L9.7 6.3L15 8L9.7 9.7L8 15L6.3 9.7L1 8L6.3 6.3L8 1Z"
                fill="currentColor"
              />
            </svg>
            <span>YOUR WORKSPACE</span>
          </div>

          <h1 className="ds-hero-title">
            <span className="ds-title-dark">Document</span>{" "}
            <span className="ds-title-studio-wrap">
              <span className="ds-title-studio">Studio</span>
              <svg
                className="ds-studio-underline"
                viewBox="0 0 160 14"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 10.5C44 3.5 110 2.5 157 7.8"
                  stroke="#08783E"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                className="ds-title-spark ds-title-spark-lg"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
                  fill="#08783E"
                />
              </svg>
              <svg
                className="ds-title-spark ds-title-spark-sm"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
                  fill="#5CA880"
                />
              </svg>
            </span>
          </h1>

          <p className="ds-hero-subtitle">Draft, summarize, and refine your documents.</p>
        </div>

        <div className="ds-hero-right">
          <DocumentHeroIllustration />
        </div>
      </header>

      <div className="studio-layout">
        {/* LEFT: Document templates */}
        <aside className="ds-panel template-panel">
          <div className="panel-heading">
            <h3>Document templates</h3>
            <span>Choose a starting point</span>
          </div>

          <div className="template-list">
            {TEMPLATES.map((template) => {
              const IconComp = template.icon;
              return (
                <button
                  type="button"
                  key={template.name}
                  className={`template-card ${
                    selectedTemplate === template.name ? "selected" : ""
                  }`}
                  onClick={() => setSelectedTemplate(template.name)}
                >
                  <span className="template-icon" aria-hidden="true">
                    <IconComp size={17} strokeWidth={1.9} />
                  </span>
                  <span className="template-info">
                    <strong>{template.name}</strong>
                    <small>{template.desc}</small>
                  </span>
                  {selectedTemplate === template.name && (
                    <CheckCircle2 size={17} className="selected-check" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="template-tip">
            <span className="template-tip-icon" aria-hidden="true">
              <Sparkles size={15} />
            </span>
            <div>
              <strong>AI writing assistance</strong>
              <p>Select a template or describe your own document.</p>
            </div>
          </div>
        </aside>

        {/* CENTER: Tabs, Prompt, Files, Extracted Text, Generated Output */}
        <section className="ds-panel studio-main">
          <div className="studio-tabs" role="tablist" aria-label="Document actions">
            {[
              { name: "Generate", icon: <Sparkles size={15} /> },
              { name: "Refine", icon: <WandSparkles size={15} /> },
              { name: "Translate", icon: <Languages size={15} /> },
            ].map((tab) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === tab.name}
                key={tab.name}
                className={activeTab === tab.name ? "tab active" : "tab"}
                onClick={() => handleTabChange(tab.name)}
              >
                {tab.icon}
                {tab.name}
              </button>
            ))}
          </div>

          <div className="prompt-card">
            <div className="section-title">
              <div>
                <h2>
                  What would you like to{" "}
                  <span className="ds-heading-accent">
                    {activeTab === "Generate"
                      ? "create?"
                      : activeTab === "Refine"
                      ? "improve?"
                      : "translate?"}
                    <svg
                      className="ds-heading-underline"
                      viewBox="0 0 96 10"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M2 7.5C28 2.5 68 2 94 6.2"
                        stroke="#08783E"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </h2>
                <p>Give AXIS AI your instructions. Add files or use voice input.</p>
              </div>
              <span className="section-title-badge" aria-hidden="true">
                <Sparkles size={17} className="section-title-icon" />
              </span>
            </div>

            {activeTab === "Translate" && (
              <div className="translate-bar">
                <label htmlFor="ds-translate-language">Target language</label>
                <select
                  id="ds-translate-language"
                  value={settings.language}
                  onChange={(e) => updateSetting("language", e.target.value)}
                >
                  {LANGUAGES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <textarea
              className={`ds-prompt-textarea ${
                promptKeyboardFocus ? "is-keyboard-focus" : ""
              }`}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onPointerDown={() => {
                pointerFocusRef.current = true;
                setPromptKeyboardFocus(false);
              }}
              onFocus={() => {
                if (pointerFocusRef.current) {
                  pointerFocusRef.current = false;
                  setPromptKeyboardFocus(false);
                } else {
                  setPromptKeyboardFocus(true);
                }
              }}
              onBlur={() => {
                pointerFocusRef.current = false;
                setPromptKeyboardFocus(false);
              }}
              placeholder={
                activeTab === "Generate"
                  ? "Example: Create a detailed project proposal for an AI-powered office automation platform. Include the objectives, methodology, timeline and expected outcomes..."
                  : activeTab === "Refine"
                  ? "Describe how you want the generated or uploaded document to be improved..."
                  : "Optional instructions (e.g. keep formal tone), or paste text directly if no document is loaded..."
              }
            />

            <div className="prompt-toolbar">
              <div className="prompt-actions">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                >
                  <Paperclip size={15} /> Attach files
                </button>
                <button
                  type="button"
                  className={listening ? "recording" : ""}
                  onClick={startVoiceInput}
                  disabled={loading}
                >
                  <Mic size={15} />
                  {listening ? "Listening..." : "Voice input"}
                </button>
              </div>

              <span className="character-count">{prompt.length} characters</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              hidden
              multiple
              accept=".pdf,.docx"
              onChange={handleFiles}
            />
          </div>

          {files.length > 0 && (
            <div className="uploaded-files">
              <div className="uploaded-title">
                <span>Uploaded files ({files.length})</span>
                <FileUp size={16} />
              </div>
              {files.map((file, index) => (
                <div className="file-row" key={`${file.name}-${index}`}>
                  <FileText size={17} />
                  <div>
                    <strong>{file.name}</strong>
                    <small>{(file.size / 1024).toFixed(1)} KB</small>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => removeFile(index)}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {extractedText && (
            <div className="uploaded-files">
              <div className="uploaded-title">
                <span>Extracted Document Content</span>
                <button
                  type="button"
                  className="clear-link"
                  onClick={() => setExtractedText("")}
                >
                  Clear
                </button>
              </div>
              <textarea
                className="extracted-editor"
                value={extractedText}
                readOnly
              />
            </div>
          )}

          <div className="input-hint">
            <span className="input-hint-icon" aria-hidden="true">
              <Upload size={17} />
            </span>
            <div>
              <strong>Bring your documents to AXIS AI</strong>
              <p>
                Upload PDF or Word (.docx) files (up to 10 MB each). Extracted text
                can be summarized, expanded, refined, or translated directly.
              </p>
            </div>
          </div>

          {status.text && (
            <div
              className={`studio-message ${status.isError ? "is-error" : ""}`}
              role={status.isError ? "alert" : "status"}
            >
              {status.text}
            </div>
          )}

          <button
            type="button"
            className="generate-button"
            onClick={handleGenerate}
            disabled={loading}
          >
            {loading ? (
              <LoaderCircle className="ds-spin" size={18} />
            ) : (
              <Sparkles size={18} />
            )}
            {loading ? "Preparing..." : `${activeTab} document`}
          </button>

          <p className="privacy-note">
            Your instructions and files will be processed securely by AXIS AI.
          </p>

          {generatedContent && (
            <div className="generated-document">
              <div className="generated-header">
                <div>
                  <h2>
                    <FileText size={18} />
                    Generated Document
                  </h2>
                  <p>Your document is ready. You can edit it below or export it.</p>
                </div>

                <div className="generated-actions">
                  {previousContent !== null && (
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={loading}
                      title="Restore previous version"
                    >
                      <Undo2 size={15} />
                      Undo
                    </button>
                  )}

                  <button type="button" onClick={handleCopy}>
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? "Copied" : "Copy"}
                  </button>

                  <button type="button" onClick={handleDownload}>
                    <Download size={15} />
                    Download TXT
                  </button>

                  <button type="button" onClick={handleWordDownload}>
                    <FileText size={15} />
                    Download Word
                  </button>

                  <button type="button" onClick={handlePDFDownload}>
                    <FileDown size={15} />
                    Download PDF
                  </button>
                </div>
              </div>

              <textarea
                className="generated-editor"
                aria-label="Generated document editor"
                value={generatedContent}
                onChange={(e) => persistGeneratedContent(e.target.value)}
                spellCheck="true"
              />

              <div className="generated-footer">
                <span>
                  {wordCount} words · {generatedContent.length} characters
                </span>

                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={loading}
                >
                  <RotateCcw size={15} />
                  Regenerate
                </button>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: AI preferences */}
        <aside className="ds-panel ds-preferences-panel">
          <div className="ds-preferences-heading">
            <div>
              <h3>AI preferences</h3>
              <p>Customize your document output.</p>
            </div>
            <span className="ds-pref-icon" aria-hidden="true">
              <Settings2 size={17} />
            </span>
          </div>

          {renderPreference(
            "language",
            "Output language",
            <select
              value={settings.language}
              onChange={(e) => updateSetting("language", e.target.value)}
            >
              {LANGUAGES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}

          {renderPreference(
            "tone",
            "Tone & style",
            <select
              value={settings.tone}
              onChange={(e) => updateSetting("tone", e.target.value)}
            >
              {TONES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}

          {renderPreference(
            "audience",
            "Target audience",
            <input
              value={settings.audience}
              onChange={(e) => updateSetting("audience", e.target.value)}
              placeholder="e.g. College students, managers..."
            />
          )}

          {renderPreference(
            "structure",
            "Structure / outline",
            <textarea
              className="small-textarea"
              value={settings.structure}
              onChange={(e) => updateSetting("structure", e.target.value)}
              placeholder={"Introduction\nMain sections\nConclusion"}
            />
          )}

          {renderPreference(
            "keywords",
            "Keywords",
            <textarea
              className="small-textarea"
              value={settings.keywords}
              onChange={(e) => updateSetting("keywords", e.target.value)}
              placeholder="Add important words or phrases..."
            />
          )}

          {renderPreference(
            "examples",
            "Examples / references",
            <textarea
              className="small-textarea"
              value={settings.examples}
              onChange={(e) => updateSetting("examples", e.target.value)}
              placeholder="Provide sample text or references..."
            />
          )}

          {renderPreference(
            "context",
            "Additional context",
            <textarea
              className="small-textarea"
              value={settings.context}
              onChange={(e) => updateSetting("context", e.target.value)}
              placeholder="Add background information or special instructions..."
            />
          )}

          <div className="ds-preferences-footer">
            <ChevronDown size={14} />
            Enable or disable individual preferences.
          </div>
        </aside>
      </div>
    </div>
  );
}
