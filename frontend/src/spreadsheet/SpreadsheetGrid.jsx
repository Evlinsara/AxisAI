import React, { useEffect, useRef } from "react";

import {
  UniverSheetsCorePreset,
} from "@univerjs/preset-sheets-core";

import UniverPresetSheetsCoreEnUS from
  "@univerjs/preset-sheets-core/locales/en-US";

import {
  createUniver,
  greenTheme,
  LocaleType,
  mergeLocales,
} from "@univerjs/presets";

import "@univerjs/preset-sheets-core/lib/index.css";

const axisGreenTheme = {
  ...greenTheme,
  primary: {
    ...greenTheme.primary,
    50: "#E7F5ED",
    100: "#D2EDE0",
    200: "#A8DFC3",
    300: "#6CC99C",
    400: "#2BA870",
    500: "#087A4B",
    600: "#075B3C",
    700: "#064C32",
    800: "#053C27",
    900: "#032B1C",
  },
  gray: {
    ...greenTheme.gray,
    0: "#FFFFFF",
    50: "#F8FAF9",
    100: "#EFF4F1",
    200: "#E5EBE7",
    300: "#CFDAD3",
    400: "#98A69E",
    500: "#75817A",
    600: "#54635B",
    700: "#3B4A42",
    800: "#24322B",
    900: "#17231E",
    1000: "#0F1714",
  },
};

function SpreadsheetGrid({ onApiReady, onCellSelect }) {
  const containerRef = useRef(null);
  const apiReadyRef = useRef(onApiReady);
  const cellSelectRef = useRef(onCellSelect);

  apiReadyRef.current = onApiReady;
  cellSelectRef.current = onCellSelect;

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    const container = document.createElement("div");
    container.style.width = "100%";
    container.style.height = "100%";
    host.appendChild(container);

    const { univer, univerAPI } = createUniver({
      locale: LocaleType.EN_US,
      locales: {
        [LocaleType.EN_US]: mergeLocales(
          UniverPresetSheetsCoreEnUS
        ),
      },
      theme: axisGreenTheme,
      presets: [
        UniverSheetsCorePreset({
          container,
          header: false,
          toolbar: false,
          formulaBar: false,
          footer: {
            sheetBar: true,
            statisticBar: true,
            menus: false,
            zoomSlider: true,
          },
        }),
      ],
    });

    univerAPI.createWorkbook({
      name: "Untitled Workbook",
      sheets: {
        "sheet-01": {
          id: "sheet-01",
          name: "Sheet1",
          rowCount: 200,
          columnCount: 26,
          defaultColumnWidth: 108,
          defaultRowHeight: 28,
        },
      },
    });

    const readSelectedCell = () => {
      const activeWorkbook = univerAPI.getActiveWorkbook();
      const activeSheet = activeWorkbook?.getActiveSheet();

      if (!activeSheet) return;

      const selection = activeSheet.getSelection();
      const currentCell = selection?.getCurrentCell();

      if (!currentCell) return;

      const { actualRow, actualColumn } = currentCell;
      const range = activeSheet.getRange(
        actualRow,
        actualColumn
      );

      let value = range.getValue();

      if (
        value &&
        typeof value === "object" &&
        typeof value.toPlainText === "function"
      ) {
        value = value.toPlainText();
      }

      const formula = range.getFormula();

      cellSelectRef.current?.({
        address: range.getA1Notation(),
        value: formula || (value ?? ""),
      });
    };

    const selectionSubscription = univerAPI.addEvent(
      univerAPI.Event.SelectionChanged,
      readSelectedCell
    );

    apiReadyRef.current?.(univerAPI);

    // Read the initial selection
    readSelectedCell();

    return () => {
      selectionSubscription?.dispose();
      univer.dispose();
      container.remove();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="spreadsheet-container"
    />
  );
}

export default SpreadsheetGrid;
