
import React, { useState } from "react";
import {
  Upload,
  FileImage,
  FileText,
  X,
  LoaderCircle,
  Sparkles,
  Table2,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import axios from "axios";

function HandwritingImport({ onClose, onImport }) {
  const [file, setFile] = useState(null);
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleUpload = async (selectedFile) => {
    if (!selectedFile) return;

    setFile(selectedFile);
    setTables([]);
    setSelectedTable(0);
    setError("");

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "application/pdf",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setError("Please upload a PNG, JPG, JPEG or PDF file.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await axios.post(
        "/api/ocr/handwriting-extract",
        formData
      );

      const extractedTables = response.data.tables || [];

      if (!extractedTables.length) {
        setError(
          "No structured handwritten information was detected."
        );
        return;
      }

      setTables(extractedTables);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Handwriting recognition failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const updateCell = (rowIndex, cellIndex, value) => {
    setTables((previous) =>
      previous.map((table, tableIndex) => {
        if (tableIndex !== selectedTable) return table;

        const updatedRows = table.rows.map((row, index) =>
          index === rowIndex
            ? row.map((cell, columnIndex) =>
                columnIndex === cellIndex ? value : cell
              )
            : row
        );

        return { ...table, rows: updatedRows };
      })
    );
  };

  const importTable = () => {
    const rows = tables[selectedTable]?.rows;

    if (!rows?.length) return;

    onImport(rows);
  };

  const currentTable = tables[selectedTable];

  const getConfidence = (rowIndex, cellIndex) => {
    return currentTable?.confidence?.[rowIndex]?.[cellIndex] ?? 0.5;
  };

  const getConfidenceLabel = (value) => {
    if (value >= 0.85) return "High confidence";
    if (value >= 0.6) return "Medium confidence";
    return "Review carefully";
  };

  const getConfidenceColor = (value) => {
    if (value >= 0.85) return "#16a34a";
    if (value >= 0.6) return "#d97706";
    return "#dc2626";
  };

  const warnings = currentTable?.warnings || [];

  return (
    <div className="ocr-overlay">
      <div className="ocr-panel">
        <div className="ocr-header">
          <div>
            <h2>
              <Sparkles size={22} />
              Handwriting to Spreadsheet
            </h2>
            <p>
              Convert handwritten notes, lists and tables into editable
              spreadsheet data.
            </p>
          </div>

          <button onClick={onClose} className="ocr-close">
            <X size={20} />
          </button>
        </div>

        <div className="ocr-content">
          <label className="ocr-upload">
            <Upload size={30} />
            <strong>Upload handwritten content</strong>
            <span>PNG, JPG, JPEG and PDF supported · Maximum 15 MB</span>

            <input
              type="file"
              accept=".png,.jpg,.jpeg,.pdf"
              hidden
              onChange={(event) => {
                handleUpload(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>

          {file && (
            <div className="ocr-file">
              {file.type === "application/pdf" ? (
                <FileText size={19} />
              ) : (
                <FileImage size={19} />
              )}
              {file.name}
            </div>
          )}

          {loading && (
            <p className="ocr-loading">
              <LoaderCircle size={18} />
              AXIS AI is recognizing your handwriting...
            </p>
          )}

          {error && <p className="ocr-error">{error}</p>}

          {tables.length > 0 && (
            <section className="ocr-preview">
              <h3>
                <Table2 size={19} />
                Recognized handwritten data
              </h3>

              {tables.length > 1 && (
                <select
                  value={selectedTable}
                  onChange={(event) =>
                    setSelectedTable(Number(event.target.value))
                  }
                >
                  {tables.map((table, index) => (
                    <option key={index} value={index}>
                      {table.title || `Table ${index + 1}`}
                    </option>
                  ))}
                </select>
              )}

              <p>
                Review and correct the extracted values before importing.
              </p>

              <div className="ocr-confidence-legend">
                <span>
                  <i style={{ background: "#16a34a" }} />
                  High
                </span>
                <span>
                  <i style={{ background: "#d97706" }} />
                  Medium
                </span>
                <span>
                  <i style={{ background: "#dc2626" }} />
                  Needs review
                </span>
              </div>

              {warnings.length > 0 && (
                <div className="handwriting-warnings">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>Handwriting review required</strong>
                    {warnings.map((warning, index) => (
                      <p key={index}>
                        {typeof warning === "string"
                          ? warning
                          : JSON.stringify(warning)}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              <div className="ocr-table-wrapper">
                <table>
                  <tbody>
                    {currentTable?.rows?.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => {
                          const confidence = getConfidence(
                            rowIndex,
                            cellIndex
                          );

                          return (
                            <td key={cellIndex}>
                              <div
                                className="handwriting-cell"
                                title={getConfidenceLabel(confidence)}
                              >
                                <input
                                  value={cell ?? ""}
                                  onChange={(event) =>
                                    updateCell(
                                      rowIndex,
                                      cellIndex,
                                      event.target.value
                                    )
                                  }
                                  aria-label={`Row ${rowIndex + 1}, column ${cellIndex + 1}`}
                                />

                                <span
                                  className="handwriting-confidence"
                                  style={{
                                    backgroundColor:
                                      getConfidenceColor(confidence),
                                  }}
                                />
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="handwriting-confidence-note">
                <CheckCircle2 size={15} />
                Confidence values are AI estimates. Please verify important
                numbers and names manually.
              </p>

              <button
                className="ocr-import-button"
                onClick={importTable}
              >
                Import verified data into spreadsheet
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default HandwritingImport;
