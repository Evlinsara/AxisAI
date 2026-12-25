
import React, { useMemo, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  RadialLinearScale,
  Tooltip,
  Legend,
  Title,
} from "chart.js";

import {
  Bar,
  Line,
  Pie,
  Doughnut,
  Radar,
} from "react-chartjs-2";

import { BarChart3, X } from "lucide-react";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  RadialLinearScale,
  Tooltip,
  Legend,
  Title
);

function ChartGenerator({ data, onClose }) {
  const [chartType, setChartType] = useState("bar");
  const [labelColumn, setLabelColumn] = useState(0);
  const [valueColumn, setValueColumn] = useState(1);
  const [chartTitle, setChartTitle] = useState("Spreadsheet Chart");

  const headers = useMemo(() => {
    if (!data?.length) return [];

    return data[0].map((value, index) =>
      String(value || `Column ${index + 1}`)
    );
  }, [data]);

  const chartData = useMemo(() => {
    if (!data?.length || data.length < 2) return null;

    const labels = data.slice(1).map((row, index) =>
      String(row[labelColumn] ?? `Row ${index + 1}`)
    );

    const values = data.slice(1).map((row) => {
      const value = row[valueColumn];

      if (typeof value === "number") return value;

      const parsed = Number(value);

      return value !== null && value !== "" && Number.isFinite(parsed)
        ? parsed
        : 0;
    });

    return {
      labels,
      datasets: [
        {
          label: headers[valueColumn] || "Values",
          data: values,
          backgroundColor: [
            "#087A4B",
            "#159A63",
            "#38B480",
            "#67C99E",
            "#075B3C",
            "#9ADBBF",
          ],
          borderColor: "#075B3C",
          borderWidth: 1.5,
          tension: 0.35,
        },
      ],
    };
  }, [data, labelColumn, valueColumn, headers]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: "bottom",
      },
      title: {
        display: true,
        text: chartTitle,
      },
    },
  };

  const renderChart = () => {
    if (!chartData) return null;

    switch (chartType) {
      case "line":
        return <Line data={chartData} options={chartOptions} />;
      case "pie":
        return <Pie data={chartData} options={chartOptions} />;
      case "doughnut":
        return <Doughnut data={chartData} options={chartOptions} />;
      case "radar":
        return <Radar data={chartData} options={chartOptions} />;
      default:
        return <Bar data={chartData} options={chartOptions} />;
    }
  };

  return (
    <div className="chart-generator-overlay">
      <div className="chart-generator-panel">
        <div className="chart-generator-header">
          <div>
            <h2>
              <BarChart3 size={21} />
              AI Data Visualization
            </h2>
            <p>Create charts using your spreadsheet data.</p>
          </div>

          <button onClick={onClose} className="chart-close-button">
            <X size={20} />
          </button>
        </div>

        {!chartData ? (
          <p className="chart-empty">
            Add a header row and at least one data row to generate a chart.
          </p>
        ) : (
          <>
            <div className="chart-controls">
              <div>
                <label>Chart title</label>
                <input
                  value={chartTitle}
                  onChange={(event) => setChartTitle(event.target.value)}
                />
              </div>

              <div>
                <label>Chart type</label>
                <select
                  value={chartType}
                  onChange={(event) => setChartType(event.target.value)}
                >
                  <option value="bar">Bar Chart</option>
                  <option value="line">Line Chart</option>
                  <option value="pie">Pie Chart</option>
                  <option value="doughnut">Doughnut Chart</option>
                  <option value="radar">Radar Chart</option>
                </select>
              </div>

              <div>
                <label>Category / Label column</label>
                <select
                  value={labelColumn}
                  onChange={(event) => setLabelColumn(Number(event.target.value))}
                >
                  {headers.map((header, index) => (
                    <option key={index} value={index}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Values column</label>
                <select
                  value={valueColumn}
                  onChange={(event) => setValueColumn(Number(event.target.value))}
                >
                  {headers.map((header, index) => (
                    <option key={index} value={index}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="chart-preview">
              {renderChart()}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ChartGenerator;
