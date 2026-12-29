import React, { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  Clock3,
  Database,
  Download,
  Eraser,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  FileUp,
  FolderOpen,
  FunctionSquare,
  Grid2x2,
  Italic,
  Mic,
  PaintBucket,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  PenTool,
  Pencil,
  Plus,
  Redo2,
  ScanText,
  Send,
  Sparkles,
  Star,
  Table2,
  Type,
  Underline,
  Undo2,
} from "lucide-react";
import axios from "axios";
import SpreadsheetGrid from "./SpreadsheetGrid";
import "./spreadsheet.css";
import FormulaLibrary from "./FormulaLibrary";
import ChartGenerator from "./components/ChartGenerator";
import ImportExport from "./components/ImportExport";
import OCRImport from "./components/OCRImport";
import DocumentTable from "./components/DocumentTable";
import HandwritingImport from "./components/HandwritingImport";
import VoiceControl from "./components/VoiceControl";
import ReportGenerator from "./components/ReportGenerator";
import { recordLocalTask } from "../taskHistory";

const RIBBON_TABS = ["Home", "Insert", "Data", "Formulas", "Review", "View"];

const FONT_FAMILIES = [
  "Inter",
  "Arial",
  "Calibri",
  "Times New Roman",
  "Verdana",
  "Georgia",
  "Courier New",
];

const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36];

function SpreadsheetHeroIllustration() {
  return (
    <div className="ss-hero-illustration" aria-hidden="true">
      <div className="ss-illust-glow" />

      {/* Back-left mini analytics bar card */}
      <div className="ss-mini-card ss-mini-back-left">
        <div className="ss-mini-label-row">
          <span className="ss-mini-dot" />
          <span className="ss-mini-line is-w60" />
        </div>
        <div className="ss-mini-bars">
          <span style={{ height: "42%" }} />
          <span style={{ height: "72%" }} />
          <span className="is-accent" style={{ height: "94%" }} />
          <span style={{ height: "62%" }} />
        </div>
      </div>

      {/* Back-right formula card */}
      <div className="ss-mini-card ss-mini-back-right">
        <span className="ss-mini-fx">fx</span>
        <span className="ss-mini-code">=SUM(B2:B8)</span>
        <div className="ss-mini-line is-w80 is-soft" />
        <div className="ss-mini-line is-w55 is-em" />
      </div>

      {/* Front primary spreadsheet grid card */}
      <div className="ss-mini-card ss-mini-front">
        <div className="ss-mini-front-head">
          <span className="ss-mini-badge">XLS</span>
          <div className="ss-mini-head-lines">
            <span className="ss-mini-line is-w80 is-dark" />
            <span className="ss-mini-line is-w50 is-soft" />
          </div>
        </div>

        <div className="ss-mini-grid">
          <span className="ss-mini-cell is-head" />
          <span className="ss-mini-cell is-head" />
          <span className="ss-mini-cell is-head" />
          <span className="ss-mini-cell" />
          <span className="ss-mini-cell is-active" />
          <span className="ss-mini-cell" />
          <span className="ss-mini-cell" />
          <span className="ss-mini-cell is-tinted" />
          <span className="ss-mini-cell" />
        </div>
      </div>

      {/* Subtle emerald sparkles */}
      <svg className="ss-illust-spark ss-spark-1" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
          fill="#087A4B"
        />
      </svg>
      <svg className="ss-illust-spark ss-spark-2" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
          fill="#5CA880"
        />
      </svg>
    </div>
  );
}

function SpreadsheetStudio() {
  const [activeTab, setActiveTab] = useState("Home");
  const [activeNav, setActiveNav] = useState("workbooks");
  const [chatOpen, setChatOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [workbookName, setWorkbookName] = useState("Untitled Workbook");
  const [editingTitle, setEditingTitle] = useState(false);
  const [workbookMenuOpen, setWorkbookMenuOpen] = useState(false);
  const [borderMenuOpen, setBorderMenuOpen] = useState(false);

  const [fontFamily, setFontFamily] = useState("Arial");
  const [fontSize, setFontSize] = useState("11");
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [textColor, setTextColor] = useState("#17231E");
  const [fillColor, setFillColor] = useState("#E7F5ED");
  const [alignment, setAlignment] = useState("left");
  const [numberFormat, setNumberFormat] = useState("general");
  const [saveStatus, setSaveStatus] = useState("All changes saved");

  const [message, setMessage] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [cleaningPreview, setCleaningPreview] = useState(null);
  const [showFormulaLibrary, setShowFormulaLibrary] = useState(false);
  const [showImportExport, setShowImportExport] = useState(false);
  const [showChartGenerator, setShowChartGenerator] = useState(false);
  const [showOCRImport, setShowOCRImport] = useState(false);
  const [showDocumentTable, setShowDocumentTable] = useState(false);
  const [showHandwritingImport, setShowHandwritingImport] = useState(false);
  const [showVoiceControl, setShowVoiceControl] = useState(false);
  const [showReportGenerator, setShowReportGenerator] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! I'm your Spreadsheet AI Assistant. I can help you understand data, create formulas, clean datasets and discover insights. What would you like to work on?",
    },
  ]);

  const [selectedCell, setSelectedCell] = useState("A1");
  const [formulaValue, setFormulaValue] = useState("");
  const univerApiRef = useRef(null);
  const chatInputRef = useRef(null);
  const workbookMenuRef = useRef(null);
  const borderMenuRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        workbookMenuRef.current &&
        !workbookMenuRef.current.contains(event.target)
      ) {
        setWorkbookMenuOpen(false);
      }
      if (
        borderMenuRef.current &&
        !borderMenuRef.current.contains(event.target)
      ) {
        setBorderMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const markSaved = () => {
    setSaveStatus("Saving...");
    setTimeout(() => setSaveStatus("All changes saved"), 450);
  };

  const handleCellSelect = ({ address, value }) => {
    setSelectedCell(address);
    setFormulaValue(String(value ?? ""));
  };

  const handleNewWorkbook = () => {
    const api = univerApiRef.current;
    const worksheet = api?.getActiveWorkbook()?.getActiveSheet();

    if (worksheet) {
      try {
        const range = worksheet.getDataRange();
        if (range) {
          range.clear();
        }
      } catch {
        // Fallback if sheet is already empty
      }
    }

    setWorkbookName("Untitled Workbook");
    setSelectedCell("A1");
    setFormulaValue("");
    setCleaningPreview(null);
    setWorkbookMenuOpen(false);
    setActiveNav("workbooks");
    markSaved();
  };

  const parseCellValue = (value) => {
    if (value === null || value === undefined) return "";
    if (typeof value === "number" || typeof value === "boolean") return value;
    const str = String(value);
    const trimmed = str.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("=")) return trimmed;
    if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isFinite(num)) return num;
    }
    return str;
  };

  const handleImportData = (rows, startCell = null) => {
    if (!Array.isArray(rows) || rows.length === 0) {
      alert("There is no table data to import.");
      return;
    }

    const api = univerApiRef.current;
    const worksheet = api?.getActiveWorkbook()?.getActiveSheet();

    if (!worksheet) {
      alert("Spreadsheet is not ready. Please try again.");
      return;
    }

    const columnCount = Math.max(...rows.map((row) => row.length));

    const normalizedRows = rows.map((row) =>
      Array.from({ length: columnCount }, (_, index) =>
        parseCellValue(row[index] ?? "")
      )
    );

    let startRow = 0;
    let startCol = 0;

    if (startCell) {
      try {
        const anchor = worksheet.getRange(startCell);
        startRow = anchor.getRow();
        startCol = anchor.getColumn();
      } catch {
        startRow = 0;
        startCol = 0;
      }
    }

    worksheet
      .getRange(startRow, startCol, normalizedRows.length, columnCount)
      .setValues(normalizedRows);

    setShowImportExport(false);
    markSaved();
  };

  const handleOCRImport = (rows) => {
    handleImportData(rows);
    setShowOCRImport(false);
    recordLocalTask({
      tool: "OCR",
      prompt: `OCR table imported into ${workbookName}`,
      output: `Extracted ${rows.length} row(s) via OCR and imported into ${workbookName}.`,
      mode: "AXIS AI OCR",
      steps: ["Image/PDF uploaded", "Table extracted", "Imported to spreadsheet"],
    });
  };

  const handleDocumentTableImport = (rows) => {
    handleImportData(rows);
    setShowDocumentTable(false);
    recordLocalTask({
      tool: "Spreadsheet",
      prompt: `Document table imported into ${workbookName}`,
      output: `Extracted ${rows.length} row(s) from document and imported into ${workbookName}.`,
      mode: "AXIS AI Document to Table",
      steps: ["Document uploaded", "Table extracted", "Imported to spreadsheet"],
    });
  };

  const handleHandwritingImport = (rows) => {
    handleImportData(rows);
    setShowHandwritingImport(false);
    recordLocalTask({
      tool: "Spreadsheet",
      prompt: `Handwriting table imported into ${workbookName}`,
      output: `Recognized ${rows.length} row(s) from handwritten content and imported into ${workbookName}.`,
      mode: "AXIS AI Handwriting Recognition",
      steps: ["Handwritten file uploaded", "Table recognized", "Imported to spreadsheet"],
    });
  };

  const handleExportData = async (format) => {
    try {
      const data = getSpreadsheetData();

      if (!data || data.length === 0) {
        alert("There is no spreadsheet data to export.");
        return;
      }

      const response = await axios.post(
        "/api/spreadsheets/export",
        {
          data,
          format,
        },
        {
          responseType: "blob",
        }
      );

      const blob = new Blob([response.data], {
        type:
          format === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "text/csv;charset=utf-8;",
      });

      const safeName =
        workbookName
          .trim()
          .replace(/[^a-zA-Z0-9_-]+/g, "_")
          .replace(/^_+|_+$/g, "") || "spreadsheet_export";

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `${safeName}.${format}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
      recordLocalTask({
        tool: "Spreadsheet",
        prompt: `Exported ${workbookName} as ${format.toUpperCase()}`,
        output: `Exported ${data.length} row(s) from ${workbookName} as .${format}.`,
        mode: "Local Export",
        steps: ["Worksheet read", `Exported .${format}`],
      });
    } catch (error) {
      console.error("Export failed:", error);
      alert("Unable to export spreadsheet. Please try again.");
    }
  };

  const applyCellStyle = (style) => {
    const worksheet = univerApiRef.current
      ?.getActiveWorkbook()
      ?.getActiveSheet();

    if (!worksheet) {
      alert("Spreadsheet is not ready.");
      return;
    }

    const selection = worksheet.getSelection();
    const range = selection?.getActiveRange();

    if (!range) {
      alert("Please select a cell or range first.");
      return;
    }

    if (style.bold !== undefined) {
      range.setFontWeight(style.bold ? "bold" : "normal");
    }

    if (style.italic !== undefined) {
      range.setFontStyle(style.italic ? "italic" : "normal");
    }

    if (style.underline !== undefined) {
      range.setFontLine(style.underline ? "underline" : "none");
    }

    if (style.fontColor) {
      range.setFontColor(style.fontColor);
    }

    if (style.backgroundColor) {
      range.setBackgroundColor(style.backgroundColor);
    }

    if (style.fontFamily) {
      range.setFontFamily(style.fontFamily);
    }

    if (style.fontSize) {
      range.setFontSize(Number(style.fontSize));
    }

    markSaved();
  };

  const applyAlignment = (value) => {
    setAlignment(value);
    const worksheet = univerApiRef.current
      ?.getActiveWorkbook()
      ?.getActiveSheet();

    const range = worksheet?.getSelection()?.getActiveRange();

    if (range) {
      range.setHorizontalAlignment(value);
      markSaved();
    }
  };

  const applyBorder = (mode) => {
    setBorderMenuOpen(false);
    const api = univerApiRef.current;
    const worksheet = api?.getActiveWorkbook()?.getActiveSheet();
    const range = worksheet?.getSelection()?.getActiveRange();

    if (!range) {
      alert("Please select a cell or range first.");
      return;
    }

    try {
      const BorderType = api?.Enum?.BorderType;
      const BorderStyleTypes = api?.Enum?.BorderStyleTypes;

      if (!BorderType || !BorderStyleTypes) return;

      if (mode === "none") {
        range.setBorder(BorderType.ALL, BorderStyleTypes.NONE);
      } else if (mode === "outside") {
        range.setBorder(BorderType.OUTSIDE, BorderStyleTypes.THIN, "#17231E");
      } else if (mode === "bottom") {
        range.setBorder(BorderType.BOTTOM, BorderStyleTypes.THIN, "#17231E");
      } else {
        range.setBorder(BorderType.ALL, BorderStyleTypes.THIN, "#17231E");
      }
      markSaved();
    } catch (error) {
      console.error("Border formatting error:", error);
    }
  };

  const applyNumberFormat = (value) => {
    setNumberFormat(value);
    const worksheet = univerApiRef.current
      ?.getActiveWorkbook()
      ?.getActiveSheet();

    const range = worksheet?.getSelection()?.getActiveRange();

    if (!range) {
      alert("Please select a cell or range first.");
      return;
    }

    const formats = {
      general: "General",
      number: "0.00",
      integer: "0",
      percentage: "0%",
      currency: "₹#,##0.00",
      date: "dd-mm-yyyy",
      decimal: "0.000",
    };

    const pattern = formats[value] || "General";

    if (typeof range.setNumberFormat === "function") {
      range.setNumberFormat(pattern);
    } else {
      range.setValueForCell({
        v: range.getValue(),
        s: {
          n: {
            pattern,
          },
        },
      });
    }
    markSaved();
  };

  const handleUndo = () => {
    try {
      univerApiRef.current?.undo?.();
      markSaved();
    } catch {
      // Ignore if undo stack is empty
    }
  };

  const handleRedo = () => {
    try {
      univerApiRef.current?.redo?.();
      markSaved();
    } catch {
      // Ignore if redo stack is empty
    }
  };

  const applyFormula = (overrideValue = null) => {
    const api = univerApiRef.current;
    const worksheet = api?.getActiveWorkbook()?.getActiveSheet();

    if (!worksheet || !selectedCell) return;

    const raw = overrideValue !== null ? overrideValue : formulaValue;
    const valueToSet = parseCellValue(raw);

    worksheet.getRange(selectedCell).setValue(valueToSet);
    if (overrideValue !== null) {
      setFormulaValue(String(raw ?? ""));
    }
    markSaved();
  };

  const handleAutoSum = () => {
    const match = String(selectedCell || "A1")
      .toUpperCase()
      .match(/^([A-Z]+)(\d+)$/);
    if (!match) {
      applyFormula("=SUM(B2:B10)");
      return;
    }
    const col = match[1];
    const rowNum = Number(match[2]);
    const formula =
      rowNum > 1
        ? `=SUM(${col}1:${col}${rowNum - 1})`
        : `=SUM(${col === "A" ? "B" : "A"}1:${col === "A" ? "B" : "A"}10)`;
    applyFormula(formula);
  };

  const getSpreadsheetData = () => {
    const worksheet = univerApiRef.current
      ?.getActiveWorkbook()
      ?.getActiveSheet();

    if (!worksheet) return [];

    const range = worksheet.getDataRange();

    if (!range) return [];

    const values = range.getValues();

    return values;
  };

  const cleanSpreadsheetData = () => {
    const worksheet = univerApiRef.current
      ?.getActiveWorkbook()
      ?.getActiveSheet();

    if (!worksheet) return null;

    const range = worksheet.getDataRange();

    if (!range) return null;

    const values = range.getValues();

    const cleanedValues = values.map((row) =>
      row.map((cell) => {
        if (typeof cell === "string") {
          return cell.replace(/^\s+|\s+$/g, "");
        }

        return cell;
      })
    );

    const changes = [];

    values.forEach((row, rowIndex) => {
      row.forEach((cell, colIndex) => {
        const cleanedCell = cleanedValues[rowIndex][colIndex];

        if (cell !== cleanedCell) {
          changes.push({
            row: rowIndex + 1,
            column: colIndex + 1,
            before: cell,
            after: cleanedCell,
          });
        }
      });
    });

    return {
      original: values,
      cleaned: cleanedValues,
      changes,
      range,
    };
  };

  const triggerDataCleaning = () => {
    setChatOpen(true);
    const cleaningResult = cleanSpreadsheetData();

    if (!cleaningResult) {
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: "No spreadsheet data is available to clean yet. Add or import data first.",
        },
      ]);
      return;
    }

    setCleaningPreview(cleaningResult);
    const changedCells = cleaningResult.changes.length;
    setMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        text:
          changedCells > 0
            ? `I found unnecessary whitespace in ${changedCells} cell(s). Review the proposed changes below.`
            : "Your spreadsheet looks clean. No extra leading or trailing whitespace was found.",
      },
    ]);
  };

  const sendMessage = async () => {
    const text = message.trim();

    if (!text || aiLoading) return;

    const lowerText = text.toLowerCase();

    // Detect spreadsheet / table creation or structured data-entry requests
    const isAnalysisQuestion =
      /^(explain|analyze|analyse|summarize|summarise|what|why|how|which|who|when|where|suggest|find|check|compare|show me insights|describe)\b/i.test(
        lowerText
      );

    const tableTriggers = [
      /\b(make|create|build|generate|prepare|draft|design|setup|set up|fill|populate|insert|add|enter|put)\b.{0,45}\b(spreadsheet|sheet|table|dataset|tracker|budget|schedule|timetable|inventory|invoice|marksheet|marks|grades|attendance|expenses|sales|plan|roster|ledger|catalog|records|rows|data|list)\b/,
      /\b(convert|turn|organize|organise|structure|format|extract)\b.{0,45}\b(into|as|to)\b.{0,25}\b(spreadsheet|sheet|table|rows|columns)\b/,
      /\b(spreadsheet|sheet|table)\b.{0,25}\b(with|for|of|containing|including|using)\b/,
    ];

    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const looksLikeStructuredData =
      lines.length >= 2 &&
      lines.filter((line) => /[:,|\t-]/.test(line)).length >= 2;

    const isTableRequest =
      !isAnalysisQuestion &&
      (tableTriggers.some((pattern) => pattern.test(lowerText)) ||
        looksLikeStructuredData);

    // Detect cleaning requests
    const cleaningKeywords = [
      "clean my spreadsheet",
      "clean my data",
      "remove spaces",
      "remove extra spaces",
      "trim whitespace",
      "remove tabs",
      "clean whitespace",
    ];

    const isCleaningRequest = cleaningKeywords.some((keyword) =>
      lowerText.includes(keyword)
    );

    // Avoid treating every message containing "sum" or "count" as a formula request
    const isFormulaRequest =
      /\b(formula|excel function|spreadsheet function|vlookup|hlookup|sumif|countif)\b/i.test(
        text
      ) || /^(calculate|compute|sum|average|count)\b/i.test(text);

    setMessages((previous) => [...previous, { role: "user", text }]);

    setMessage("");
    setAiLoading(true);

    try {
      let resultText = "";
      let formula = "";

      // 1. TEXT TO TABLE
      if (isTableRequest) {
        const response = await axios.post("/api/ai/text-to-table", {
          text,
          instruction: text,
        });

        const tables = response.data.tables || [];

        if (tables.length === 0) {
          resultText =
            "I couldn't identify structured information to convert into a spreadsheet table. Please provide more details (e.g., columns, items, or numbers).";
        } else {
          setMessages((previous) => [
            ...previous,
            {
              role: "assistant",
              text: "I've prepared your spreadsheet data below. Review or edit any cell, then click Insert into Spreadsheet.",
              tables,
            },
          ]);

          recordLocalTask({
            tool: "Spreadsheet",
            prompt: text,
            output: `Generated ${tables.length} spreadsheet table(s): ${tables
              .map((t) => t.title || "Untitled Table")
              .join(", ")}.`,
            mode: "AXIS AI Spreadsheet Builder",
            steps: ["Prompt received", "Structured table generated", "Ready to insert"],
          });

          return;
        }
      }

      // 2. DATA CLEANING
      else if (isCleaningRequest) {
        const cleaningResult = cleanSpreadsheetData();

        if (!cleaningResult) {
          throw new Error("No spreadsheet data available to clean.");
        }

        setCleaningPreview(cleaningResult);

        const changedCells = cleaningResult.changes.length;

        resultText =
          changedCells > 0
            ? `I found unnecessary whitespace in ${changedCells} cell(s). Please review the proposed changes below.`
            : "Your spreadsheet is already clean. No unnecessary spaces or tabs were found.";
      }

      // 3. FORMULA GENERATION
      else if (isFormulaRequest) {
        const response = await axios.post("/api/ai/formula", {
          prompt: text,
          selected_cell: selectedCell,
        });

        resultText = response.data.result || "";

        const formulaMatch = resultText.match(/FORMULA:\s*(=.+)/i);

        if (formulaMatch) {
          formula = formulaMatch[1].trim();
        }
      }

      // 4. NORMAL SPREADSHEET QUESTIONS AND ANALYSIS
      else {
        const spreadsheetData = getSpreadsheetData();

        const response = await axios.post("/api/ai/analyze", {
          prompt: text,
          data: spreadsheetData,
        });

        resultText = response.data.result || "I couldn't generate a response.";
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: resultText,
          formula: formula.startsWith("=") ? formula : "",
        },
      ]);

      recordLocalTask({
        tool: "Spreadsheet",
        prompt: text,
        output: resultText,
        mode: isFormulaRequest
          ? "AXIS AI Formula Assistant"
          : isCleaningRequest
          ? "Local Data Cleaning"
          : "AXIS AI Spreadsheet Analysis",
        steps: ["Prompt received", "Spreadsheet processed", "Response ready"],
      });
    } catch (error) {
      console.error("AXIS AI API Error:", error);

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text:
            error.response?.data?.detail ||
            error.message ||
            "Sorry, something went wrong. Please try again.",
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const handleVoiceCommand = (command) => {
    const worksheet = univerApiRef.current
      ?.getActiveWorkbook()
      ?.getActiveSheet();

    const normalized = command.trim().replace(/[.!?]$/, "");

    const showResult = (text) => {
      setMessages((previous) => [
        ...previous,
        { role: "user", text: `Voice: ${command}` },
        { role: "assistant", text },
      ]);
    };

    if (!worksheet) {
      showResult("The spreadsheet is not ready. Please try again.");
      return;
    }

    // 1. Navigate to a cell
    const goMatch = normalized.match(
      /^(?:go to|select|open|navigate to)\s+(?:cell\s+)?([A-Z]{1,3}\d+)$/i
    );

    if (goMatch) {
      const cell = goMatch[1].toUpperCase();

      try {
        const range = worksheet.getRange(cell);

        range.activate();
        worksheet.scrollToCell(range.getRow(), range.getColumn());

        setSelectedCell(cell);

        const value = range.getFormula() || range.getValue() || "";
        setFormulaValue(String(value));

        showResult(`Navigated to cell ${cell}.`);
      } catch {
        showResult(`I couldn't navigate to ${cell}.`);
      }

      return;
    }

    // 2. Enter a value into a cell
    const enterMatch = normalized.match(
      /^(?:enter|type|write|put)\s+(.+?)\s+(?:in|into)\s+(?:cell\s+)?([A-Z]{1,3}\d+)$/i
    );

    if (enterMatch) {
      const rawValue = enterMatch[1].trim();
      const cell = enterMatch[2].toUpperCase();

      const value = /^-?\d+(?:\.\d+)?$/.test(rawValue)
        ? Number(rawValue)
        : rawValue.replace(/^["']|["']$/g, "");

      try {
        worksheet.getRange(cell).setValue(value);
        worksheet.getRange(cell).activate();

        setSelectedCell(cell);
        setFormulaValue(String(value));
        markSaved();

        showResult(`Entered "${value}" in cell ${cell}.`);
      } catch {
        showResult(`I couldn't enter the value in ${cell}.`);
      }

      return;
    }

    // 3. Calculate the sum of a column without changing cells
    const sumMatch = normalized.match(
      /^(?:calculate|compute|find)\s+(?:the\s+)?sum\s+of\s+(?:column\s+)?([A-Z]{1,3})$/i
    );

    if (sumMatch) {
      const column = sumMatch[1].toUpperCase();

      let columnIndex = 0;

      for (const char of column) {
        columnIndex = columnIndex * 26 + char.charCodeAt(0) - 64;
      }

      columnIndex -= 1;

      const data = getSpreadsheetData();

      const numbers = data
        .map((row) => Number(row[columnIndex]))
        .filter((value) => Number.isFinite(value));

      const total = numbers.reduce((sum, value) => sum + value, 0);

      showResult(
        `The sum of column ${column} is ${total.toLocaleString("en-IN")}.`
      );

      return;
    }

    showResult(
      "I couldn't recognize that command yet. Try 'Go to cell D10', 'Enter 500 in cell C4', or 'Calculate sum of column B'."
    );
  };

  return (
    <div className="spreadsheet-studio-root">
      {/* Subtle organic mint waves behind hero — mirrors Document Studio */}
      <div className="ss-bg-waves" aria-hidden="true">
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="none"
          className="ss-bg-wave-svg"
        >
          <defs>
            <linearGradient id="ssBgSoft1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E7F5ED" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#D6EFE0" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F8FAF9" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="ssBgSoft2" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C8E6D6" stopOpacity="0.52" />
              <stop offset="65%" stopColor="#E7F5ED" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#F8FAF9" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 0 L1440 0 L1440 165 C1210 220, 960 125, 690 175 C440 218, 200 185, 0 145 Z"
            fill="url(#ssBgSoft1)"
          />
          <path
            d="M540 0 L1440 0 L1440 215 C1225 245, 1020 175, 825 202 C665 224, 575 120, 540 0 Z"
            fill="url(#ssBgSoft2)"
          />
        </svg>
      </div>

      {/* COMPACT HERO HEADER */}
      <header className="ss-hero">
        <div className="ss-hero-left">
          <div className="ss-workspace-pill">
            <svg
              className="ss-pill-spark"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M8 1L9.7 6.3L15 8L9.7 9.7L8 15L6.3 9.7L1 8L6.3 6.3L8 1Z"
                fill="currentColor"
              />
            </svg>
            <span>YOUR WORKSPACE</span>
          </div>

          <h1 className="ss-hero-title">
            <span className="ss-title-dark">Spreadsheet</span>{" "}
            <span className="ss-title-studio-wrap">
              <span className="ss-title-studio">Studio</span>
              <svg
                className="ss-studio-underline"
                viewBox="0 0 160 14"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 10.5C44 3.5 110 2.5 157 7.8"
                  stroke="#087A4B"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                className="ss-title-spark ss-title-spark-lg"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
                  fill="#087A4B"
                />
              </svg>
              <svg
                className="ss-title-spark ss-title-spark-sm"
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

          <p className="ss-hero-subtitle">
            Analyze, organize, visualize, and transform your data with AI.
          </p>
        </div>

        <div className="ss-hero-right">
          <SpreadsheetHeroIllustration />
        </div>
      </header>

      {/* MAIN SPACIOUS WORKSPACE SHELL */}
      <div className="ss-studio-shell">
        <div className="ss-studio-body">
          {/* LEFT WORKBOOK SIDEBAR */}
          {sidebarOpen && (
            <aside className="ss-left-sidebar" aria-label="Workbook navigation and tools">
              <div className="ss-sidebar-head">
                <span>WORKBOOKS</span>
                <button
                  type="button"
                  className="ss-icon-btn"
                  onClick={() => setSidebarOpen(false)}
                  title="Collapse workbook sidebar"
                  aria-label="Collapse workbook sidebar"
                >
                  <PanelLeftClose size={16} />
                </button>
              </div>

              <button
                type="button"
                className="ss-new-workbook-btn"
                onClick={handleNewWorkbook}
              >
                <Plus size={16} strokeWidth={2.2} />
                New Workbook
              </button>

              <nav className="ss-sidebar-menu" aria-label="Workbook views">
                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    activeNav === "workbooks" ? "active" : ""
                  }`}
                  onClick={() => setActiveNav("workbooks")}
                >
                  <Table2 size={16} strokeWidth={1.85} />
                  <span>My Workbooks</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    activeNav === "recent" ? "active" : ""
                  }`}
                  onClick={() => setActiveNav("recent")}
                >
                  <Clock3 size={16} strokeWidth={1.85} />
                  <span>Recent Files</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    activeNav === "starred" ? "active" : ""
                  }`}
                  onClick={() => setActiveNav("starred")}
                >
                  <Star size={16} strokeWidth={1.85} />
                  <span>Starred</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    activeNav === "shared" ? "active" : ""
                  }`}
                  onClick={() => setActiveNav("shared")}
                >
                  <FolderOpen size={16} strokeWidth={1.85} />
                  <span>Shared with Me</span>
                </button>
              </nav>

              <div className="ss-sidebar-divider" />

              <div className="ss-sidebar-head">
                <span>TOOLS</span>
              </div>

              <div className="ss-sidebar-menu">
                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    showFormulaLibrary ? "active" : ""
                  }`}
                  onClick={() => setShowFormulaLibrary(!showFormulaLibrary)}
                >
                  <FunctionSquare size={16} strokeWidth={1.85} />
                  <span>Formula Library</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    showChartGenerator ? "active" : ""
                  }`}
                  onClick={() => setShowChartGenerator(true)}
                >
                  <ChartNoAxesColumn size={16} strokeWidth={1.85} />
                  <span>Data Visualization</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    cleaningPreview ? "active" : ""
                  }`}
                  onClick={triggerDataCleaning}
                >
                  <Database size={16} strokeWidth={1.85} />
                  <span>Data Cleaning</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    showImportExport ? "active" : ""
                  }`}
                  onClick={() => setShowImportExport(true)}
                >
                  <FileUp size={16} strokeWidth={1.85} />
                  <span>Import Data</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${showOCRImport ? "active" : ""}`}
                  onClick={() => setShowOCRImport(true)}
                >
                  <ScanText size={16} strokeWidth={1.85} />
                  <span>OCR to Spreadsheet</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    showHandwritingImport ? "active" : ""
                  }`}
                  onClick={() => setShowHandwritingImport(true)}
                >
                  <PenTool size={16} strokeWidth={1.85} />
                  <span>Handwriting to Spreadsheet</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    showDocumentTable ? "active" : ""
                  }`}
                  onClick={() => setShowDocumentTable(true)}
                >
                  <FileText size={16} strokeWidth={1.85} />
                  <span>Document to Table</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    showVoiceControl ? "active" : ""
                  }`}
                  onClick={() => setShowVoiceControl(true)}
                >
                  <Mic size={16} strokeWidth={1.85} />
                  <span>Voice Assistant</span>
                </button>

                <button
                  type="button"
                  className={`ss-sidebar-item ${
                    showReportGenerator ? "active" : ""
                  }`}
                  onClick={() => setShowReportGenerator(true)}
                >
                  <FileBarChart2 size={16} strokeWidth={1.85} />
                  <span>Automatic Report Generation</span>
                </button>
              </div>

              <div className="ss-sidebar-bottom">
                <div className="ss-storage-card">
                  <div className="ss-storage-icon">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <strong>AXIS AI Sheets</strong>
                    <p>AI-powered data workspace</p>
                  </div>
                </div>
              </div>
            </aside>
          )}

          {/* CENTER: MAIN SPREADSHEET EDITOR */}
          <main className="ss-main-workspace">
            {/* WORKBOOK TOP BAR */}
            <div className="ss-workbook-bar">
              <div className="ss-workbook-left">
                {!sidebarOpen && (
                  <button
                    type="button"
                    className="ss-icon-btn ss-reopen-btn"
                    onClick={() => setSidebarOpen(true)}
                    title="Expand workbook sidebar"
                    aria-label="Expand workbook sidebar"
                  >
                    <PanelLeftOpen size={17} />
                  </button>
                )}

                <div className="ss-workbook-badge" aria-hidden="true">
                  <FileSpreadsheet size={16} strokeWidth={2} />
                </div>

                <div className="ss-workbook-selector" ref={workbookMenuRef}>
                  {editingTitle ? (
                    <input
                      className="ss-workbook-title-input"
                      value={workbookName}
                      autoFocus
                      onChange={(e) => setWorkbookName(e.target.value)}
                      onBlur={() => {
                        if (!workbookName.trim()) {
                          setWorkbookName("Untitled Workbook");
                        }
                        setEditingTitle(false);
                        markSaved();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "Escape") {
                          if (!workbookName.trim()) {
                            setWorkbookName("Untitled Workbook");
                          }
                          setEditingTitle(false);
                          markSaved();
                        }
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="ss-workbook-dropdown-trigger"
                      onClick={() => setWorkbookMenuOpen((prev) => !prev)}
                      aria-expanded={workbookMenuOpen}
                    >
                      <span>{workbookName}</span>
                      <ChevronDown size={14} />
                    </button>
                  )}

                  {workbookMenuOpen && (
                    <div className="ss-dropdown-menu" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setWorkbookMenuOpen(false);
                          setEditingTitle(true);
                        }}
                      >
                        <Pencil size={14} />
                        Rename workbook
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleNewWorkbook}
                      >
                        <Plus size={14} />
                        New blank workbook
                      </button>
                      <div className="ss-dropdown-sep" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setWorkbookMenuOpen(false);
                          handleExportData("xlsx");
                        }}
                      >
                        <Download size={14} />
                        Download as Excel (.xlsx)
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setWorkbookMenuOpen(false);
                          handleExportData("csv");
                        }}
                      >
                        <FileText size={14} />
                        Download as CSV (.csv)
                      </button>
                    </div>
                  )}
                </div>

                <span className="ss-save-indicator">
                  <span className="ss-green-dot" />
                  {saveStatus}
                </span>

                <div className="ss-bar-divider" />

                <div className="ss-undo-group">
                  <button
                    type="button"
                    className="ss-icon-btn"
                    onClick={handleUndo}
                    title="Undo (Ctrl+Z)"
                    aria-label="Undo"
                  >
                    <Undo2 size={15} />
                  </button>
                  <button
                    type="button"
                    className="ss-icon-btn"
                    onClick={handleRedo}
                    title="Redo (Ctrl+Y)"
                    aria-label="Redo"
                  >
                    <Redo2 size={15} />
                  </button>
                </div>
              </div>

              <div className="ss-workbook-right">
                <button
                  type="button"
                  className={`ss-ai-toggle ${chatOpen ? "is-active" : ""}`}
                  onClick={() => setChatOpen(!chatOpen)}
                >
                  <Sparkles size={14} />
                  <span>AI Assistant</span>
                </button>

                <button
                  type="button"
                  className="ss-export-btn"
                  onClick={() => setShowImportExport(true)}
                >
                  <Download size={14} />
                  <span>Export</span>
                </button>
              </div>
            </div>

            {/* RIBBON TABS */}
            <div className="ss-ribbon-tabs" role="tablist" aria-label="Spreadsheet toolbar tabs">
              {RIBBON_TABS.map((tab) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  key={tab}
                  className={`ss-ribbon-tab ${
                    activeTab === tab ? "selected" : ""
                  }`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* FORMATTING TOOLBAR */}
            <div className="ss-toolbar">
              {activeTab === "Home" && (
                <>
                  {/* Font Family */}
                  <div className="ss-select-wrap ss-font-select">
                    <select
                      aria-label="Font family"
                      title="Font family"
                      value={fontFamily}
                      onChange={(e) => {
                        setFontFamily(e.target.value);
                        applyCellStyle({ fontFamily: e.target.value });
                      }}
                    >
                      {FONT_FAMILIES.map((font) => (
                        <option key={font} value={font}>
                          {font}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={13} className="ss-select-chevron" />
                  </div>

                  {/* Font Size */}
                  <div className="ss-select-wrap ss-size-select">
                    <select
                      aria-label="Font size"
                      title="Font size"
                      value={fontSize}
                      onChange={(e) => {
                        setFontSize(e.target.value);
                        applyCellStyle({ fontSize: e.target.value });
                      }}
                    >
                      {FONT_SIZES.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={13} className="ss-select-chevron" />
                  </div>

                  <div className="ss-toolbar-divider" />

                  {/* Bold / Italic / Underline */}
                  <div className="ss-btn-group" role="group" aria-label="Text style">
                    <button
                      type="button"
                      className={`ss-tool-btn ${isBold ? "is-active" : ""}`}
                      onClick={() => {
                        const next = !isBold;
                        setIsBold(next);
                        applyCellStyle({ bold: next });
                      }}
                      title="Bold"
                      aria-pressed={isBold}
                    >
                      <Bold size={14} strokeWidth={2.3} />
                    </button>

                    <button
                      type="button"
                      className={`ss-tool-btn ${isItalic ? "is-active" : ""}`}
                      onClick={() => {
                        const next = !isItalic;
                        setIsItalic(next);
                        applyCellStyle({ italic: next });
                      }}
                      title="Italic"
                      aria-pressed={isItalic}
                    >
                      <Italic size={14} strokeWidth={2.1} />
                    </button>

                    <button
                      type="button"
                      className={`ss-tool-btn ${
                        isUnderline ? "is-active" : ""
                      }`}
                      onClick={() => {
                        const next = !isUnderline;
                        setIsUnderline(next);
                        applyCellStyle({ underline: next });
                      }}
                      title="Underline"
                      aria-pressed={isUnderline}
                    >
                      <Underline size={14} strokeWidth={2.1} />
                    </button>
                  </div>

                  <div className="ss-toolbar-divider" />

                  {/* Text Color & Fill Color */}
                  <div className="ss-btn-group" role="group" aria-label="Colors">
                    <label
                      className="ss-color-btn"
                      title="Text color"
                    >
                      <Type size={14} strokeWidth={2.1} />
                      <span
                        className="ss-color-bar"
                        style={{ backgroundColor: textColor }}
                      />
                      <input
                        type="color"
                        value={textColor}
                        aria-label="Text color"
                        onChange={(e) => {
                          setTextColor(e.target.value);
                          applyCellStyle({ fontColor: e.target.value });
                        }}
                      />
                    </label>

                    <label
                      className="ss-color-btn"
                      title="Background color"
                    >
                      <PaintBucket size={14} strokeWidth={2} />
                      <span
                        className="ss-color-bar"
                        style={{ backgroundColor: fillColor }}
                      />
                      <input
                        type="color"
                        value={fillColor}
                        aria-label="Background color"
                        onChange={(e) => {
                          setFillColor(e.target.value);
                          applyCellStyle({ backgroundColor: e.target.value });
                        }}
                      />
                    </label>
                  </div>

                  <div className="ss-toolbar-divider" />

                  {/* Alignment Controls */}
                  <div className="ss-btn-group" role="group" aria-label="Text alignment">
                    <button
                      type="button"
                      className={`ss-tool-btn ${
                        alignment === "left" ? "is-active" : ""
                      }`}
                      onClick={() => applyAlignment("left")}
                      title="Align left"
                      aria-pressed={alignment === "left"}
                    >
                      <AlignLeft size={14} />
                    </button>
                    <button
                      type="button"
                      className={`ss-tool-btn ${
                        alignment === "center" ? "is-active" : ""
                      }`}
                      onClick={() => applyAlignment("center")}
                      title="Align center"
                      aria-pressed={alignment === "center"}
                    >
                      <AlignCenter size={14} />
                    </button>
                    <button
                      type="button"
                      className={`ss-tool-btn ${
                        alignment === "right" ? "is-active" : ""
                      }`}
                      onClick={() => applyAlignment("right")}
                      title="Align right"
                      aria-pressed={alignment === "right"}
                    >
                      <AlignRight size={14} />
                    </button>
                  </div>

                  <div className="ss-toolbar-divider" />

                  {/* Borders Control */}
                  <div className="ss-border-menu-wrap" ref={borderMenuRef}>
                    <button
                      type="button"
                      className={`ss-toolbar-control ${
                        borderMenuOpen ? "is-active" : ""
                      }`}
                      onClick={() => setBorderMenuOpen((prev) => !prev)}
                      title="Cell borders"
                      aria-expanded={borderMenuOpen}
                    >
                      <Grid2x2 size={14} />
                      <span>Borders</span>
                      <ChevronDown size={12} />
                    </button>

                    {borderMenuOpen && (
                      <div className="ss-dropdown-menu ss-border-dropdown">
                        <button
                          type="button"
                          onClick={() => applyBorder("all")}
                        >
                          <Grid2x2 size={14} />
                          All borders
                        </button>
                        <button
                          type="button"
                          onClick={() => applyBorder("outside")}
                        >
                          <Table2 size={14} />
                          Outside borders
                        </button>
                        <button
                          type="button"
                          onClick={() => applyBorder("bottom")}
                        >
                          <Underline size={14} />
                          Bottom border
                        </button>
                        <div className="ss-dropdown-sep" />
                        <button
                          type="button"
                          onClick={() => applyBorder("none")}
                        >
                          <Eraser size={14} />
                          Clear borders
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="ss-toolbar-divider" />

                  {/* Number Formatting */}
                  <div className="ss-select-wrap ss-format-select">
                    <select
                      aria-label="Number format"
                      title="Number format"
                      value={numberFormat}
                      onChange={(e) => applyNumberFormat(e.target.value)}
                    >
                      <option value="general">General</option>
                      <option value="number">Number (0.00)</option>
                      <option value="integer">Whole number</option>
                      <option value="percentage">Percentage (%)</option>
                      <option value="currency">Currency (₹)</option>
                      <option value="date">Date</option>
                      <option value="decimal">3 decimals</option>
                    </select>
                    <ChevronDown size={13} className="ss-select-chevron" />
                  </div>
                </>
              )}

              {activeTab === "Insert" && (
                <>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setShowChartGenerator(true)}
                  >
                    <ChartNoAxesColumn size={14} />
                    Chart
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setShowDocumentTable(true)}
                  >
                    <Table2 size={14} />
                    Table from Document
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setShowOCRImport(true)}
                  >
                    <ScanText size={14} />
                    OCR Table
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setShowHandwritingImport(true)}
                  >
                    <PenTool size={14} />
                    Handwriting Table
                  </button>
                </>
              )}

              {activeTab === "Data" && (
                <>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setShowImportExport(true)}
                  >
                    <FileUp size={14} />
                    Import CSV / Excel
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={triggerDataCleaning}
                  >
                    <Database size={14} />
                    Clean Whitespace
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => handleExportData("xlsx")}
                  >
                    <Download size={14} />
                    Export Excel
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => handleExportData("csv")}
                  >
                    <FileText size={14} />
                    Export CSV
                  </button>
                </>
              )}

              {activeTab === "Formulas" && (
                <>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setShowFormulaLibrary(true)}
                  >
                    <FunctionSquare size={14} />
                    Formula Library
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={handleAutoSum}
                  >
                    AutoSum
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => {
                      setChatOpen(true);
                      setMessage("Generate a formula for ");
                      setTimeout(() => chatInputRef.current?.focus(), 60);
                    }}
                  >
                    <Sparkles size={14} />
                    AI Formula Help
                  </button>
                </>
              )}

              {activeTab === "Review" && (
                <>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setShowReportGenerator(true)}
                  >
                    <FileBarChart2 size={14} />
                    Generate Report
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setShowVoiceControl(true)}
                  >
                    <Mic size={14} />
                    Voice Assistant
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => {
                      setChatOpen(true);
                      setMessage("Find errors or anomalies in my data");
                    }}
                  >
                    <Sparkles size={14} />
                    Check Errors with AI
                  </button>
                </>
              )}

              {activeTab === "View" && (
                <>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setSidebarOpen((prev) => !prev)}
                  >
                    {sidebarOpen ? (
                      <PanelLeftClose size={14} />
                    ) : (
                      <PanelLeftOpen size={14} />
                    )}
                    {sidebarOpen ? "Hide Workbook Panel" : "Show Workbook Panel"}
                  </button>
                  <button
                    type="button"
                    className="ss-toolbar-control"
                    onClick={() => setChatOpen((prev) => !prev)}
                  >
                    {chatOpen ? (
                      <PanelRightClose size={14} />
                    ) : (
                      <PanelRightOpen size={14} />
                    )}
                    {chatOpen ? "Hide AI Assistant" : "Show AI Assistant"}
                  </button>
                </>
              )}
            </div>

            {/* FORMULA BAR */}
            <div className="ss-formula-bar">
              <div
                className="ss-cell-reference"
                title="Active cell"
                aria-label={`Selected cell ${selectedCell}`}
              >
                {selectedCell}
              </div>

              <button
                type="button"
                className="ss-fx-button"
                onClick={() => setShowFormulaLibrary((prev) => !prev)}
                title="Open Formula Library"
                aria-label="Open Formula Library"
              >
                fx
              </button>

              <input
                className="ss-formula-input"
                value={formulaValue}
                onChange={(event) => setFormulaValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    applyFormula();
                  }
                }}
                placeholder="Enter a value or formula (e.g. =SUM(A1:A10))..."
                aria-label="Formula input"
              />

              <button
                type="button"
                className="ss-formula-apply"
                onClick={() => applyFormula()}
                title="Apply formula"
              >
                <Check size={14} strokeWidth={2.4} />
                Apply
              </button>
            </div>

            {/* SPREADSHEET CANVAS & OVERLAYS */}
            <section className="sheet-area">
              <SpreadsheetGrid
                onApiReady={(api) => {
                  univerApiRef.current = api;
                }}
                onCellSelect={handleCellSelect}
              />

              {showFormulaLibrary && (
                <FormulaLibrary
                  selectedCell={selectedCell}
                  data={getSpreadsheetData()}
                  onInsert={(formulaText) => {
                    applyFormula(formulaText);
                    setShowFormulaLibrary(false);
                  }}
                  onClose={() => setShowFormulaLibrary(false)}
                />
              )}

              {showChartGenerator && (
                <ChartGenerator
                  data={getSpreadsheetData()}
                  onClose={() => setShowChartGenerator(false)}
                />
              )}

              {showImportExport && (
                <ImportExport
                  onClose={() => setShowImportExport(false)}
                  onImport={handleImportData}
                  onExport={handleExportData}
                />
              )}

              {showOCRImport && (
                <OCRImport
                  onClose={() => setShowOCRImport(false)}
                  onImport={handleOCRImport}
                />
              )}

              {showDocumentTable && (
                <DocumentTable
                  onClose={() => setShowDocumentTable(false)}
                  onImport={handleDocumentTableImport}
                />
              )}

              {showHandwritingImport && (
                <HandwritingImport
                  onClose={() => setShowHandwritingImport(false)}
                  onImport={handleHandwritingImport}
                />
              )}

              {showVoiceControl && (
                <VoiceControl
                  onClose={() => setShowVoiceControl(false)}
                  onCommand={handleVoiceCommand}
                />
              )}

              {showReportGenerator && (
                <ReportGenerator
                  data={getSpreadsheetData()}
                  onClose={() => setShowReportGenerator(false)}
                />
              )}
            </section>
          </main>

          {/* RIGHT AI ASSISTANT PANEL */}
          {chatOpen && (
            <aside className="ss-chat-panel" aria-label="AI Assistant">
              <div className="ss-chat-header">
                <div className="ss-chat-title">
                  <div className="ss-chat-avatar">
                    <Sparkles size={17} />
                  </div>

                  <div>
                    <h2>AI Assistant</h2>
                    <span>
                      <span className="ss-green-dot" />
                      Spreadsheet copilot
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="ss-icon-btn"
                  onClick={() => setChatOpen(false)}
                  title="Close AI Assistant"
                  aria-label="Close AI Assistant"
                >
                  <PanelRightClose size={17} />
                </button>
              </div>

              <div className="ss-chat-context">
                <FileSpreadsheet size={14} />
                <span className="ss-context-name">{workbookName}</span>
                <span className="ss-context-cell">{selectedCell}</span>
              </div>

              <div className="ss-chat-messages">
                {messages.map((item, index) => (
                  <div
                    key={index}
                    className={`ss-message-row ${
                      item.role === "user" ? "ss-user-row" : ""
                    }`}
                  >
                    {item.role === "assistant" && (
                      <div className="ss-message-avatar">
                        <Sparkles size={13} />
                      </div>
                    )}

                    <div
                      className={`ss-message-bubble ${
                        item.role === "user"
                          ? "ss-user-bubble"
                          : "ss-assistant-bubble"
                      }`}
                    >
                      <div className="ss-message-text">{item.text}</div>

                      {item.tables?.map((table, tableIndex) => (
                        <div className="chat-table-preview" key={tableIndex}>
                          <h4>{table.title}</h4>

                          <div className="chat-table-scroll">
                            <table>
                              <tbody>
                                {table.rows.map((row, rowIndex) => (
                                  <tr key={rowIndex}>
                                    {row.map((cell, colIndex) => (
                                      <td key={colIndex}>
                                        <input
                                          value={String(cell ?? "")}
                                          onChange={(event) => {
                                            setMessages((previous) =>
                                              previous.map((msg, msgIndex) => {
                                                if (msgIndex !== index)
                                                  return msg;

                                                const updatedTables =
                                                  msg.tables.map(
                                                    (
                                                      existingTable,
                                                      existingIndex
                                                    ) => {
                                                      if (
                                                        existingIndex !==
                                                        tableIndex
                                                      ) {
                                                        return existingTable;
                                                      }

                                                      const updatedRows =
                                                        existingTable.rows.map(
                                                          (
                                                            existingRow,
                                                            existingRowIndex
                                                          ) =>
                                                            existingRowIndex ===
                                                            rowIndex
                                                              ? existingRow.map(
                                                                  (
                                                                    value,
                                                                    valueIndex
                                                                  ) =>
                                                                    valueIndex ===
                                                                    colIndex
                                                                      ? event
                                                                          .target
                                                                          .value
                                                                      : value
                                                                )
                                                              : existingRow
                                                        );

                                                      return {
                                                        ...existingTable,
                                                        rows: updatedRows,
                                                      };
                                                    }
                                                  );

                                                return {
                                                  ...msg,
                                                  tables: updatedTables,
                                                };
                                              })
                                            );
                                          }}
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="chat-table-actions">
                            <button
                              type="button"
                              className="apply-cleaning-button"
                              onClick={() => {
                                if (!table.rows.length) return;

                                handleImportData(table.rows, "A1");

                                setMessages((previous) => [
                                  ...previous,
                                  {
                                    role: "assistant",
                                    text: `"${table.title || "Table"}" has been inserted into your spreadsheet starting at A1.`,
                                  },
                                ]);
                              }}
                            >
                              Insert into Spreadsheet
                            </button>

                            {selectedCell && selectedCell !== "A1" && (
                              <button
                                type="button"
                                className="chat-table-secondary-btn"
                                onClick={() => {
                                  if (!table.rows.length) return;

                                  handleImportData(table.rows, selectedCell);

                                  setMessages((previous) => [
                                    ...previous,
                                    {
                                      role: "assistant",
                                      text: `"${table.title || "Table"}" has been inserted starting at ${selectedCell}.`,
                                    },
                                  ]);
                                }}
                              >
                                Insert at {selectedCell}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      {item.role === "assistant" &&
                        cleaningPreview?.changes?.length > 0 &&
                        index === messages.length - 1 && (
                          <div className="cleaning-preview">
                            <div className="cleaning-preview-header">
                              <strong>Proposed Changes</strong>
                              <span>
                                {cleaningPreview.changes.length} cells affected
                              </span>
                            </div>

                            <div className="cleaning-preview-list">
                              {cleaningPreview.changes.map(
                                (change, changeIndex) => (
                                  <div
                                    className="cleaning-preview-row"
                                    key={changeIndex}
                                  >
                                    <strong>
                                      Row {change.row}, Column {change.column}
                                    </strong>

                                    <div className="cleaning-preview-values">
                                      <span className="before-value">
                                        {JSON.stringify(change.before)}
                                      </span>

                                      <span>→</span>

                                      <span className="after-value">
                                        {JSON.stringify(change.after)}
                                      </span>
                                    </div>
                                  </div>
                                )
                              )}
                            </div>

                            <div className="cleaning-preview-actions">
                              <button
                                type="button"
                                className="apply-cleaning-button"
                                onClick={() => {
                                  const worksheet = univerApiRef.current
                                    ?.getActiveWorkbook()
                                    ?.getActiveSheet();

                                  if (!worksheet || !cleaningPreview) return;

                                  cleaningPreview.range.setValues(
                                    cleaningPreview.cleaned
                                  );

                                  setCleaningPreview(null);
                                  markSaved();

                                  setMessages((previous) => [
                                    ...previous,
                                    {
                                      role: "assistant",
                                      text: "Successfully applied the cleaning changes to your spreadsheet!",
                                    },
                                  ]);
                                }}
                              >
                                Apply Changes
                              </button>

                              <button
                                type="button"
                                className="cancel-cleaning-button"
                                onClick={() => setCleaningPreview(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                      {item.formula && (
                        <div className="ai-formula-result">
                          <code>{item.formula}</code>

                          <button
                            type="button"
                            onClick={() => {
                              setFormulaValue(item.formula);

                              const worksheet = univerApiRef.current
                                ?.getActiveWorkbook()
                                ?.getActiveSheet();

                              if (worksheet && selectedCell) {
                                worksheet
                                  .getRange(selectedCell)
                                  .setValue(item.formula);
                                markSaved();
                              }
                            }}
                          >
                            Insert Formula
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {aiLoading && (
                  <div className="ss-message-row">
                    <div className="ss-message-avatar">
                      <Sparkles size={13} />
                    </div>
                    <div className="ss-message-bubble ss-assistant-bubble ss-typing-bubble">
                      Thinking...
                    </div>
                  </div>
                )}

                {messages.length === 1 && (
                  <div className="ss-suggestions">
                    <span>TRY ASKING</span>

                    {[
                      "Create a monthly budget spreadsheet",
                      "Explain my spreadsheet data",
                      "Generate a SUM formula",
                      "Clean my spreadsheet",
                    ].map((suggestion) => (
                      <button
                        type="button"
                        key={suggestion}
                        onClick={() => setMessage(suggestion)}
                      >
                        <Sparkles size={13} />
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="ss-chat-input-area">
                <div className="ss-chat-input-box">
                  <textarea
                    ref={chatInputRef}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="Ask anything about your data..."
                    rows={3}
                  />

                  <div className="ss-chat-input-actions">
                    <button
                      type="button"
                      className="ss-attach-btn"
                      onClick={() => setShowImportExport(true)}
                      title="Import data file"
                      aria-label="Import data file"
                    >
                      <Paperclip size={16} />
                    </button>

                    <button
                      type="button"
                      className="ss-send-btn"
                      onClick={sendMessage}
                      disabled={!message.trim() || aiLoading}
                      title="Send message"
                      aria-label="Send message"
                    >
                      <Send size={15} />
                    </button>
                  </div>
                </div>

                <p className="ss-chat-disclaimer">
                  AI insights are generated from your active sheet data.
                </p>
              </div>
            </aside>
          )}

          {!chatOpen && (
            <button
              type="button"
              className="ss-floating-chat-btn"
              onClick={() => setChatOpen(true)}
            >
              <PanelRightOpen size={16} />
              AI Assistant
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default SpreadsheetStudio;
