
import React, { useRef, useState } from "react";
import {
  Upload,
  FileSpreadsheet,
  Download,
  X,
  FileText,
  LoaderCircle,
} from "lucide-react";
import axios from "axios";

function ImportExport({ onClose, onImport, onExport }) {
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState([]);
  const [allRows, setAllRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFile = async (selectedFile) => {
    if (!selectedFile) return;

    const extension = selectedFile.name.split(".").pop().toLowerCase();

    if (!["csv", "xlsx"].includes(extension)) {
      setError("Please select an Excel (.xlsx) or CSV (.csv) file.");
      return;
    }

    setFile(selectedFile);
    setPreview([]);
    setAllRows([]);
    setError("");
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await axios.post(
        "/api/spreadsheets/import",
        formData
      );

      const rows = response.data.rows || [];

      if (!rows.length) {
        setError("The selected file does not contain any data.");
        return;
      }

      setAllRows(rows);
      setPreview(rows.slice(0, 8));

    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to import this file. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const confirmImport = () => {
    if (!allRows.length) return;

    onImport(allRows);
  };

  return (
    <div className="import-export-overlay">
      <div className="import-export-panel">
        <div className="import-export-header">
          <div>
            <h2>
              <FileSpreadsheet size={22} />
              Import & Export Centre
            </h2>
            <p>
              Bring your data into Spreadsheet Studio or download your work.
            </p>
          </div>

          <button onClick={onClose} className="import-close-button">
            <X size={20} />
          </button>
        </div>

        <div className="import-export-content">
          <section className="import-section">
            <h3>
              <Upload size={18} /> Import spreadsheet
            </h3>

            <div
              className="file-drop-area"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={30} />
              <strong>Choose an Excel or CSV file</strong>
              <span>Supported formats: .xlsx and .csv</span>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv"
                hidden
                onChange={(event) => {
                  handleFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </div>

            {file && (
              <div className="selected-file">
                <FileText size={18} />
                <span>{file.name}</span>
              </div>
            )}

            {loading && (
              <p className="import-loading">
                <LoaderCircle size={17} />
                Reading spreadsheet...
              </p>
            )}

            {error && <p className="import-error">{error}</p>}

            {preview.length > 0 && (
              <div className="import-preview">
                <h4>Data preview</h4>

                <p>
                  Showing {preview.length} of {allRows.length} rows.
                </p>

                <div className="preview-table-wrapper">
                  <table>
                    <tbody>
                      {preview.map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.map((cell, cellIndex) => {
                            const Cell = rowIndex === 0 ? "th" : "td";

                            return (
                              <Cell key={cellIndex}>
                                {cell ?? ""}
                              </Cell>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button
                  className="import-confirm-button"
                  onClick={confirmImport}
                >
                  Import into spreadsheet
                </button>
              </div>
            )}
          </section>

          <section className="export-section">
            <h3>
              <Download size={18} /> Export spreadsheet
            </h3>

            <p>
              Download your current worksheet in your preferred format.
            </p>

            <div className="export-buttons">
              <button onClick={() => onExport("xlsx")}>
                <FileSpreadsheet size={19} />
                Export as Excel (.xlsx)
              </button>

              <button onClick={() => onExport("csv")}>
                <FileText size={19} />
                Export as CSV (.csv)
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default ImportExport;
