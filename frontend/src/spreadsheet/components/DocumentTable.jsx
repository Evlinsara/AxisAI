
import React, { useState } from "react";
import {
  Upload,
  FileText,
  File,
  X,
  LoaderCircle,
  Sparkles,
  Table2,
} from "lucide-react";
import axios from "axios";

function DocumentTable({ onClose, onImport }) {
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
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await axios.post(
        "/api/documents/table-extract",
        formData
      );

      const extractedTables = response.data.tables || [];

      if (!extractedTables.length) {
        setError("No structured tables were found.");
        return;
      }

      setTables(extractedTables);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Document extraction failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const updateCell = (rowIndex, cellIndex, value) => {
    setTables((previous) =>
      previous.map((table, tableIndex) => {
        if (tableIndex !== selectedTable) return table;

        return {
          ...table,
          rows: table.rows.map((row, index) =>
            index === rowIndex
              ? row.map((cell, columnIndex) =>
                  columnIndex === cellIndex ? value : cell
                )
              : row
          ),
        };
      })
    );
  };

  const importTable = () => {
    const rows = tables[selectedTable]?.rows;
    if (!rows?.length) return;
    onImport(rows);
  };

  const currentTable = tables[selectedTable];

  return (
    <div className="ocr-overlay">
      <div className="ocr-panel">
        <div className="ocr-header">
          <div>
            <h2>
              <Sparkles size={22} />
              Document to Table
            </h2>
            <p>Convert PDF, Word and text documents into spreadsheet data.</p>
          </div>

          <button onClick={onClose} className="ocr-close">
            <X size={20} />
          </button>
        </div>

        <div className="ocr-content">
          <label className="ocr-upload">
            <Upload size={30} />
            <strong>Upload your document</strong>
            <span>PDF, DOCX and TXT supported</span>

            <input
              type="file"
              accept=".pdf,.docx,.txt"
              hidden
              onChange={(event) => {
                handleUpload(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>

          {file && (
            <div className="ocr-file">
              <FileText size={19} />
              {file.name}
            </div>
          )}

          {loading && (
            <p className="ocr-loading">
              <LoaderCircle size={18} />
              AXIS AI is analyzing your document...
            </p>
          )}

          {error && <p className="ocr-error">{error}</p>}

          {tables.length > 0 && (
            <section className="ocr-preview">
              <h3>
                <Table2 size={19} />
                Extracted data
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

              <p>Edit extracted values before importing.</p>

              <div className="ocr-table-wrapper">
                <table>
                  <tbody>
                    {currentTable?.rows?.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex}>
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
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                className="ocr-import-button"
                onClick={importTable}
              >
                Import table into spreadsheet
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default DocumentTable;
