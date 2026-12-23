
import React, { useEffect, useRef } from "react";

import {
  UniverSheetsCorePreset,
} from "@univerjs/preset-sheets-core";

import UniverPresetSheetsCoreEnUS from
  "@univerjs/preset-sheets-core/locales/en-US";

import {
  createUniver,
  LocaleType,
  mergeLocales,
} from "@univerjs/presets";

import "@univerjs/preset-sheets-core/lib/index.css";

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
      presets: [
        UniverSheetsCorePreset({ container }),
      ],
    });

    univerAPI.createWorkbook({
      name: "Untitled Workbook",
    });

    const workbook = univerAPI.getActiveWorkbook();
    const worksheet = workbook?.getActiveSheet();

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
