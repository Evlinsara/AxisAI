
import React, { useState } from "react";
import axios from "axios";
import {
  X,
  FileText,
  Sparkles,
  Download,
  RefreshCw,
  BarChart3,
  Lightbulb,
  CheckCircle2
} from "lucide-react";
import { recordLocalTask } from "../../taskHistory";

function ReportGenerator({ data, onClose }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const generateReport = async () => {
    if (!data || data.length < 2) {
      setError("Please add spreadsheet data with headers and at least one data row.");
      return;
    }

    setLoading(true);
    setError("");
    setReport(null);

    try {
      const response = await axios.post(
        "/api/ai/generate-report",
        {
          data,
          report_title: "Spreadsheet Analysis Report"
        }
      );

      setReport(response.data.report);
      recordLocalTask({
        tool: "Spreadsheet",
        prompt: `Generated report: ${response.data.report?.title || "Spreadsheet Analysis Report"}`,
        output: response.data.report?.executive_summary || "Spreadsheet analysis report generated.",
        mode: "AXIS AI Report Generator",
        steps: ["Spreadsheet analyzed", "Report generated"],
      });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to generate the report. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

 const exportReport = async (format) => {
  if (!report) return;

  setExporting(true);
  setError("");

  try {
    const endpoint =
      format === "pdf"
        ? "/api/reports/export-pdf"
        : "/api/reports/export-docx";

    const response = await axios.post(
      endpoint,
      { report },
      { responseType: "blob" }
    );

    const mimeType =
      format === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    const blob = new Blob([response.data], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `AXIS_AI_Analysis_Report.${format === "pdf" ? "pdf" : "docx"}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  } catch (err) {
    let message = "Unable to export the report. Please try again.";

    if (err.response?.data instanceof Blob) {
      try {
        const errorText = await err.response.data.text();
        const errorData = JSON.parse(errorText);
        message = errorData.detail || message;
      } catch {
        // Keep the default error message.
      }
    } else {
      message = err.response?.data?.detail || message;
    }

    setError(message);
  } finally {
    setExporting(false);
  }
};

  return (
    <div className="report-overlay">
      <div className="report-modal">

        <div className="report-header">
          <div className="report-heading">
            <div className="report-icon">
              <FileText size={22} />
            </div>

            <div>
              <h2>Automatic Report Generation</h2>
              <p>Transform spreadsheet data into meaningful insights.</p>
            </div>
          </div>

          <button className="report-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="report-content">

          {!report && (
            <div className="report-empty">
              <div className="report-empty-icon">
                <Sparkles size={34} />
              </div>

              <h3>Generate an intelligent report</h3>

              <p>
                AXIS AI will analyse your spreadsheet and prepare
                an executive summary, key findings, statistics
                and recommendations.
              </p>

              <button
                className="report-generate-btn"
                onClick={generateReport}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <RefreshCw size={17} className="spin" />
                    Analysing spreadsheet...
                  </>
                ) : (
                  <>
                    <Sparkles size={17} />
                    Generate Report
                  </>
                )}
              </button>

              {loading && (
                <p className="report-loading-text">
                  This may take a few moments.
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="report-error">
              {error}
            </div>
          )}

          {report && (
            <div className="report-preview">

              <h1>{report.title}</h1>

              <section>
                <h3>
                  <FileText size={18} />
                  Executive Summary
                </h3>
                <p>{report.executive_summary}</p>
              </section>

              <section>
                <h3>Dataset Overview</h3>
                <p>{report.dataset_overview}</p>
              </section>

              <section>
                <h3>
                  <BarChart3 size={18} />
                  Key Findings
                </h3>

                <ul>
                  {report.key_findings.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h3>Statistics</h3>

                <div className="report-statistics">
                  {report.statistics.map((item, index) => (
                    <div className="report-stat-card" key={index}>
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                      <p>{item.explanation}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h3>
                  <Lightbulb size={18} />
                  Recommendations
                </h3>

                <ul>
                  {report.recommendations.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h3>
                  <CheckCircle2 size={18} />
                  Conclusion
                </h3>
                <p>{report.conclusion}</p>
              </section>

              <div className="report-actions">
                <button
                  className="report-generate-btn"
                  onClick={generateReport}
                  disabled={loading}
                >
                  <RefreshCw size={16} />
                  Regenerate
                </button>

                <button
  className="report-download-btn"
  onClick={() => exportReport("pdf")}
  disabled={exporting}
>
  <Download size={16} />
  {exporting ? "Exporting..." : "Download PDF"}
</button>

<button
  className="report-download-btn"
  onClick={() => exportReport("docx")}
  disabled={exporting}
>
  <FileText size={16} />
  {exporting ? "Exporting..." : "Download Word"}
</button>

              </div>

              <p className="report-disclaimer">
                Review AI-generated findings and statistics before
                using the report for important decisions.
              </p>

            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default ReportGenerator;
