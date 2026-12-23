
import React, { useState, useRef } from "react";
import {
  FileSpreadsheet,
  FileText,
  Plus,
  FolderOpen,
  Clock3,
  Star,
  Settings,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Mic,
  Send,
  Sparkles,
  Paperclip,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Table2,
  ChartNoAxesColumn,
  Database,
  FunctionSquare,
  FileUp,
  FileImage,
  Download,
  CircleHelp,
  MoreHorizontal,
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

const ribbonTabs = [
  "Home",
  "Insert",
  "Data",
  "Formulas",
  "Review",
  "View",
];

function App() {
  const [activeTab, setActiveTab] = useState("Home");
  const [chatOpen, setChatOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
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

const handleCellSelect = ({ address, value }) => {
  setSelectedCell(address);
  setFormulaValue(String(value ?? ""));
};

const handleImportData = (rows) => {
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

  const columnCount = Math.max(
    ...rows.map((row) => row.length)
  );

  const normalizedRows = rows.map((row) =>
    Array.from(
      { length: columnCount },
      (_, index) => row[index] ?? ""
    )
  );

  worksheet
    .getRange(0, 0, normalizedRows.length, columnCount)
    .setValues(normalizedRows);

  setShowImportExport(false);
};
const handleOCRImport = (rows) => {
  handleImportData(rows);
  setShowOCRImport(false);
};
const handleDocumentTableImport = (rows) => {
  handleImportData(rows);
  setShowDocumentTable(false);
};
const handleHandwritingImport = (rows) => {
  handleImportData(rows);
  setShowHandwritingImport(false);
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

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `spreadsheet_export.${format}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(url);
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
};

const applyFormula = () => {
  const api = univerApiRef.current;
  const worksheet = api?.getActiveWorkbook()?.getActiveSheet();

  if (!worksheet || !selectedCell) return;

  worksheet.getRange(selectedCell).setValue(formulaValue);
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


const sendMessage = async () => {
  const text = message.trim();

  if (!text || aiLoading) return;

  const lowerText = text.toLowerCase();

  // Detect explicit table-generation requests
  const tableTriggers = [
    /make (a )?table/,
    /create (a )?table/,
    /convert .* into (a )?table/,
    /turn .* into (a )?table/,
    /organize .* into (a )?table/,
    /structure .* as (a )?table/,
    /put .* into (a )?table/,
  ];

  const isTableRequest = tableTriggers.some((pattern) =>
    pattern.test(lowerText)
  );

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

  // Avoid treating every message containing "sum" or "count"
  // as a formula request.
  const isFormulaRequest =
    /\b(formula|excel function|spreadsheet function|vlookup|hlookup|sumif|countif)\b/i.test(text) ||
    /^(calculate|compute|sum|average|count)\b/i.test(text);

  setMessages((previous) => [
    ...previous,
    { role: "user", text },
  ]);

  setMessage("");
  setAiLoading(true);

  try {
    let resultText = "";
    let formula = "";

    // 1. TEXT TO TABLE
    if (isTableRequest) {
      const response = await axios.post(
        "/api/ai/text-to-table",
        {
          text,
          instruction: text,
        }
      );

      const tables = response.data.tables || [];

      if (tables.length === 0) {
        resultText =
          "I couldn't identify structured information to convert into a table. Please provide more details.";
      } else {
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: "I've organized your information into a table. Review and edit it before importing.",
            tables,
          },
        ]);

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
      const response = await axios.post(
        "/api/ai/formula",
        {
          prompt: text,
          selected_cell: selectedCell,
        }
      );

      resultText = response.data.result || "";

      const formulaMatch = resultText.match(
        /FORMULA:\s*(=.+)/i
      );

      if (formulaMatch) {
        formula = formulaMatch[1].trim();
      }
    }

    // 4. NORMAL SPREADSHEET QUESTIONS AND ANALYSIS
    else {
      const spreadsheetData = getSpreadsheetData();

      const response = await axios.post(
        "/api/ai/analyze",
        {
          prompt: text,
          data: spreadsheetData,
        }
      );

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

  } catch (error) {
    console.error("Gemini API Error:", error);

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
      { role: "user", text: `🎤 ${command}` },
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
      worksheet.scrollToCell(
        range.getRow(),
        range.getColumn()
      );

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

    const value =
      /^-?\d+(?:\.\d+)?$/.test(rawValue)
        ? Number(rawValue)
        : rawValue.replace(/^["']|["']$/g, "");

    try {
      worksheet.getRange(cell).setValue(value);
      worksheet.getRange(cell).activate();

      setSelectedCell(cell);
      setFormulaValue(String(value));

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
      columnIndex =
        columnIndex * 26 + char.charCodeAt(0) - 64;
    }

    columnIndex -= 1;

    const data = getSpreadsheetData();

    const numbers = data
      .map((row) => Number(row[columnIndex]))
      .filter((value) => Number.isFinite(value));

    const total = numbers.reduce(
      (sum, value) => sum + value,
      0
    );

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
      <div className="studio">

      {/* HEADER */}
      <header className="top-header">
        <div className="brand-area">
          <div className="brand-logo">
            <FileSpreadsheet size={23} />
          </div>

          <div className="brand-text">
            <h1>Spreadsheet Studio</h1>
            <span>Part of AXIS AI Workspace</span>
          </div>

          <div className="header-divider" />

          <div className="workbook-title">
            <span>Untitled Workbook</span>
            <ChevronDown size={15} />
          </div>
        </div>

        <div className="header-actions">
          <span className="save-indicator">
            <span className="green-dot" />
            All changes saved
          </span>

          <button className="icon-button" title="Help">
            <CircleHelp size={18} />
          </button>

          <button className="icon-button" title="Settings">
            <Settings size={18} />
          </button>

          <button className="export-button">
            <Download size={16} />
            Export
          </button>
        </div>
      </header>

      <div className="studio-body">

        {/* LEFT SIDEBAR */}
        {sidebarOpen && (
          <aside className="left-sidebar">
            <div className="sidebar-heading">
              <span>WORKSPACE</span>
              <button
                className="small-icon-button"
                onClick={() => setSidebarOpen(false)}
                title="Collapse sidebar"
              >
                <ChevronLeft size={17} />
              </button>
            </div>

            <button className="new-workbook-button">
              <Plus size={17} />
              New workbook
            </button>

            <div className="sidebar-menu">
              <button className="sidebar-item active">
                <Table2 size={17} />
                My workbooks
              </button>

              <button className="sidebar-item">
                <Clock3 size={17} />
                Recent files
              </button>

              <button className="sidebar-item">
                <Star size={17} />
                Starred
              </button>

              <button className="sidebar-item">
                <FolderOpen size={17} />
                Shared with me
              </button>
            </div>

            <div className="sidebar-divider" />

            <div className="sidebar-heading">
              <span>TOOLS</span>
            </div>

            <div className="sidebar-menu">
              <button
  className={`sidebar-item ${showFormulaLibrary ? "active" : ""}`}
  onClick={() => setShowFormulaLibrary(!showFormulaLibrary)}
>
  <FunctionSquare size={17} />
  Formula library
</button>

              <button
  className="sidebar-item"
  onClick={() => setShowChartGenerator(true)}
>
  <ChartNoAxesColumn size={17} />
  Data visualization
</button>

              <button className="sidebar-item">
                <Database size={17} />
                Data cleaning
              </button>

              <button
  className="sidebar-item"
  onClick={() => setShowImportExport(true)}
>
  <FileUp size={17} />
  Import data
</button>
<button
  className="sidebar-item"
  onClick={() => setShowOCRImport(true)}
>
  <FileImage size={17} />
  OCR to Spreadsheet
</button>

<button
  className="sidebar-item"
  onClick={() => setShowHandwritingImport(true)}
>
  <Sparkles size={17} />
  Handwriting to Spreadsheet
</button>
<button
  className="sidebar-item"
  onClick={() => setShowDocumentTable(true)}
>
  <FileText size={17} />
  Document to Table
</button>
<button
  className={`sidebar-item ${showVoiceControl ? "active" : ""}`}
  onClick={() => setShowVoiceControl(true)}
>
  <Mic size={17} />
  Voice Assistant
</button>
<button
  className={`sidebar-item ${showReportGenerator ? "active" : ""}`}
  onClick={() => setShowReportGenerator(true)}
>
  <FileText size={17} />
  Automatic Report Generation
</button>
            </div>

            <div className="sidebar-bottom">
              <div className="storage-card">
                <div className="storage-icon">
                  <Sparkles size={17} />
                </div>
                <div>
                  <strong>AXIS AI</strong>
                  <p>Intelligent productivity</p>
                </div>
              </div>
            </div>
          </aside>
        )}

        {/* MAIN WORKSPACE */}
        <main className="main-workspace">

          {!sidebarOpen && (
            <button
              className="reopen-sidebar"
              onClick={() => setSidebarOpen(true)}
              title="Open sidebar"
            >
              <ChevronRight size={18} />
            </button>
          )}

          {/* RIBBON TABS */}
          <div className="ribbon-tabs">
            {ribbonTabs.map((tab) => (
              <button
                key={tab}
                className={`ribbon-tab ${
                  activeTab === tab ? "selected" : ""
                }`}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}

            <div className="ribbon-spacer" />

            <button
              className={`ai-toggle ${
                chatOpen ? "ai-toggle-active" : ""
              }`}
              onClick={() => setChatOpen(!chatOpen)}
            >
              <Sparkles size={16} />
              AI Assistant
            </button>
          </div>

          {/* TOOLBAR */}
          <div className="toolbar">
            {activeTab === "Home" && (
              <>
                <select
  className="toolbar-control"
  defaultValue="Arial"
  title="Font family"
  onChange={(e) =>
    applyCellStyle({ fontFamily: e.target.value })
  }
>
  {["Arial", "Calibri", "Times New Roman", "Verdana", "Georgia", "Courier New"].map((font) => (
    <option key={font} value={font}>
      {font}
    </option>
  ))}
</select>

                <select
  className="toolbar-control size-control"
  defaultValue="11"
  title="Font size"
  onChange={(e) =>
    applyCellStyle({ fontSize: e.target.value })
  }
>
  {[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72].map((size) => (
    <option key={size} value={size}>
      {size}
    </option>
  ))}
</select>

                <div className="toolbar-divider" />

                <button
  className="toolbar-tool bold-tool"
  onClick={() => applyCellStyle({ bold: true })}
  title="Bold"
>
  B
</button>

<button
  className="toolbar-tool italic-tool"
  onClick={() => applyCellStyle({ italic: true })}
  title="Italic"
>
  I
</button>

<button
  className="toolbar-tool underline-tool"
  onClick={() => applyCellStyle({ underline: true })}
  title="Underline"
>
  U
</button>

                <div className="toolbar-divider" />

                <label className="toolbar-control color-picker-control">
  <span>Text color</span>
  <input
    type="color"
    title="Choose text color"
    defaultValue="#000000"
    onChange={(e) =>
      applyCellStyle({ fontColor: e.target.value })
    }
  />
</label>

                <label className="toolbar-control color-picker-control">
  <span>Fill color</span>
  <input
    type="color"
    title="Choose cell fill color"
    defaultValue="#ffffff"
    onChange={(e) =>
      applyCellStyle({ backgroundColor: e.target.value })
    }
  />
</label>

                <div className="toolbar-divider" />

                <select
  className="toolbar-control"
  defaultValue="left"
  title="Text alignment"
  onChange={(e) => {
    const worksheet = univerApiRef.current
      ?.getActiveWorkbook()
      ?.getActiveSheet();

    const range = worksheet
      ?.getSelection()
      ?.getActiveRange();

    if (range) {
      range.setHorizontalAlignment(e.target.value);
    }
  }}
>
  <option value="left">Align Left</option>
  <option value="center">Center</option>
  <option value="right">Align Right</option>
</select>

                <select
  className="toolbar-control"
  defaultValue="general"
  title="Number format"
  onChange={(e) => {
    const worksheet = univerApiRef.current
      ?.getActiveWorkbook()
      ?.getActiveSheet();

    const range = worksheet
      ?.getSelection()
      ?.getActiveRange();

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

    if (e.target.value === "general") {
      range.setNumberFormat("General");
    } else {
      range.setValueForCell({
        v: range.getValue(),
        s: {
          n: {
            pattern: formats[e.target.value],
          },
        },
      });
    }
  }}
>
  <option value="general">General</option>
  <option value="number">Number (2 decimals)</option>
  <option value="integer">Whole number</option>
  <option value="percentage">Percentage</option>
  <option value="currency">Currency (₹)</option>
  <option value="date">Date</option>
  <option value="decimal">3 decimal places</option>
</select>
              </>
            )}

            {activeTab === "Insert" && (
              <>
                <button className="toolbar-control">
                  <Table2 size={15} /> Table
                </button>
                <button className="toolbar-control">
                  <ChartNoAxesColumn size={15} /> Chart
                </button>
                <button className="toolbar-control">
                  PivotTable
                </button>
              </>
            )}

            {activeTab === "Data" && (
              <>
                <button className="toolbar-control">
                  <Database size={15} /> Sort & Filter
                </button>
                <button className="toolbar-control">
                  Remove duplicates
                </button>
                <button className="toolbar-control">
                  Data validation
                </button>
              </>
            )}

            {activeTab === "Formulas" && (
              <>
                <button className="toolbar-control">
                  <FunctionSquare size={15} /> Insert function
                </button>
                <button className="toolbar-control">
                  AutoSum
                </button>
                <button className="toolbar-control">
                  Formula help
                </button>
              </>
            )}

            {activeTab === "Review" && (
              <>
                <button className="toolbar-control">
                  Comments
                </button>
                <button className="toolbar-control">
                  Check errors
                </button>
              </>
            )}

            {activeTab === "View" && (
              <>
                <button className="toolbar-control">
                  Freeze panes
                </button>
                <button className="toolbar-control">
                  Gridlines
                </button>
                <button className="toolbar-control">
                  Zoom
                </button>
              </>
            )}
          </div>

          <div className="formula-toolbar">
  <div className="cell-reference">
    {selectedCell}
  </div>

  <div className="fx-symbol">fx</div>

  <input
    className="formula-input"
    value={formulaValue}
    onChange={(event) =>
      setFormulaValue(event.target.value)
    }
    onKeyDown={(event) => {
      if (event.key === "Enter") {
        applyFormula();
      }
    }}
    placeholder="Enter a value or formula..."
  />

  <button
    className="formula-apply"
    onClick={applyFormula}
    title="Apply formula"
  >
    Apply
  </button>
</div>

          {/* SPREADSHEET */}
          <section className="sheet-area">
  <SpreadsheetGrid
    onApiReady={(api) => {
      univerApiRef.current = api;
    }}
    onCellSelect={handleCellSelect}
  />

  {showFormulaLibrary && (
    <FormulaLibrary
      onInsert={(syntax) => {
        setFormulaValue(syntax);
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

          {/* SHEET FOOTER */}
          <div className="sheet-footer">
            <div className="sheet-tabs">
              <button className="sheet-add">
                <Plus size={17} />
              </button>

              <button className="sheet-tab selected-sheet">
                Sheet1
              </button>

              <button className="sheet-add">
                <MoreHorizontal size={17} />
              </button>
            </div>

            <span className="sheet-info">
              Spreadsheet workspace
            </span>
          </div>
        </main>

        {/* RIGHT CHAT PANEL */}
        {chatOpen && (
          <aside className="chat-panel">

            <div className="chat-header">
              <div className="chat-title">
                <div className="chat-avatar">
                  <Sparkles size={19} />
                </div>

                <div>
                  <h2>AI Assistant</h2>
                  <span>
                    <span className="green-dot" />
                    Spreadsheet copilot
                  </span>
                </div>
              </div>

              <button
                className="icon-button"
                onClick={() => setChatOpen(false)}
                title="Close AI Assistant"
              >
                <PanelRightClose size={18} />
              </button>
            </div>

            <div className="chat-context">
              <FileSpreadsheet size={15} />
              <span>Untitled Workbook</span>
              <ChevronDown size={14} />
            </div>

            <div className="chat-messages">
              {messages.map((item, index) => (
                <div
                  key={index}
                  className={`message-row ${
                    item.role === "user" ? "user-row" : ""
                  }`}
                >
                  {item.role === "assistant" && (
                    <div className="message-avatar">
                      <Sparkles size={14} />
                    </div>
                  )}

                  <div
                    className={`message-bubble ${
                      item.role === "user"
                        ? "user-bubble"
                        : "assistant-bubble"
                    }`}
                  >
                    {item.text}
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
                          if (msgIndex !== index) return msg;

                          const updatedTables = msg.tables.map(
                            (existingTable, existingIndex) => {
                              if (existingIndex !== tableIndex) {
                                return existingTable;
                              }

                              const updatedRows = existingTable.rows.map(
                                (existingRow, existingRowIndex) =>
                                  existingRowIndex === rowIndex
                                    ? existingRow.map(
                                        (value, valueIndex) =>
                                          valueIndex === colIndex
                                            ? event.target.value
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

    <button
      className="apply-cleaning-button"
      onClick={() => {
        if (!table.rows.length) return;

        handleImportData(table.rows);

        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: `"${table.title}" has been imported into your spreadsheet.`,
          },
        ]);
      }}
    >
      Import to Spreadsheet
    </button>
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
        {cleaningPreview.changes.map((change, changeIndex) => (
          <div className="cleaning-preview-row" key={changeIndex}>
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
        ))}
      </div>

      <div className="cleaning-preview-actions">
        <button
          className="apply-cleaning-button"
          onClick={() => {
            const worksheet = univerApiRef.current
              ?.getActiveWorkbook()
              ?.getActiveSheet();

            if (!worksheet || !cleaningPreview) return;

            cleaningPreview.range.setValues(cleaningPreview.cleaned);

            setCleaningPreview(null);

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
      onClick={() => {
        setFormulaValue(item.formula);

        const worksheet = univerApiRef.current
          ?.getActiveWorkbook()
          ?.getActiveSheet();

        if (worksheet && selectedCell) {
          worksheet.getRange(selectedCell).setValue(item.formula);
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

              {messages.length === 1 && (
                <div className="suggestions">
                  <span>TRY ASKING</span>

                  {[
                    "Explain my spreadsheet data",
                    "Generate a SUM formula",
                    "Find errors in my data",
                    "Suggest useful charts",
                  ].map((suggestion) => (
                    <button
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

            <div className="chat-input-area">
              <div className="chat-input-box">
                <textarea
                  value={message}
                  onChange={(event) =>
                    setMessage(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey
                    ) {
                      event.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Ask anything about your data..."
                  rows={3}
                />

                <div className="chat-input-actions">
                  <button className="attachment-button" title="Attach file">
                    <Paperclip size={17} />
                  </button>

                  <button
                    className="send-button"
                    onClick={sendMessage}
                    disabled={!message.trim()}
                    title="Send message"
                  >
                    <Send size={16} />
                  </button>
                </div>
              </div>

              <p className="chat-disclaimer">
                AI responses will be enabled when the assistant API is connected.
              </p>
            </div>

          </aside>
        )}

        {!chatOpen && (
          <button
            className="floating-chat-button"
            onClick={() => setChatOpen(true)}
          >
            <PanelRightOpen size={18} />
            AI Chat
          </button>
        )}

      </div>
    </div>
    </div>
  );
}

export default App;
