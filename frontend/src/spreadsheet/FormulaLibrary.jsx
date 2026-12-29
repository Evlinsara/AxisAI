import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Calculator,
  X,
  Plus,
  BookOpen,
} from "lucide-react";

const colIndexToLetter = (index) => {
  let n = index + 1;
  let result = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || "A";
};

const parseCellRef = (cellRef = "A1") => {
  const match = String(cellRef || "A1")
    .trim()
    .toUpperCase()
    .match(/^([A-Z]+)(\d+)$/);
  if (!match) return { col: 0, row: 0 };

  let col = 0;
  for (const ch of match[1]) {
    col = col * 26 + (ch.charCodeAt(0) - 64);
  }
  return {
    col: Math.max(0, col - 1),
    row: Math.max(0, Number(match[2]) - 1),
  };
};

const isInsideRange = (cell, r1, c1, r2, c2) =>
  cell.row >= r1 && cell.row <= r2 && cell.col >= c1 && cell.col <= c2;

const isNumericValue = (value) => {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed !== "" && /^-?\d+(?:\.\d+)?$/.test(trimmed);
  }
  return false;
};

const buildSmartContext = (selectedCell, data) => {
  const sel = parseCellRef(selectedCell);
  const rows = Array.isArray(data) ? data : [];
  const rowCount = rows.length;
  const colCount = rows.reduce(
    (max, r) => (Array.isArray(r) ? Math.max(max, r.length) : max),
    0
  );

  // 1. Find a numeric range that does not include selectedCell
  let numCol = -1;
  let numStartRow = 0;
  let numEndRow = 0;

  // Prefer numeric values directly above selectedCell in the same column
  if (rowCount > 0 && sel.row > 0 && sel.col < colCount) {
    let end = sel.row - 1;
    while (end >= 0 && !isNumericValue(rows[end]?.[sel.col])) {
      end--;
    }
    if (end >= 0) {
      let start = end;
      while (start > 0 && isNumericValue(rows[start - 1]?.[sel.col])) {
        start--;
      }
      numCol = sel.col;
      numStartRow = start;
      numEndRow = end;
    }
  }

  // Otherwise pick the first column in the sheet with numeric values (excluding selectedCell)
  if (numCol === -1 && rowCount > 0 && colCount > 0) {
    for (let c = 0; c < colCount; c++) {
      const numericRows = [];
      for (let r = 0; r < rowCount; r++) {
        if (isNumericValue(rows[r]?.[c])) {
          numericRows.push(r);
        }
      }
      if (numericRows.length > 0) {
        const r1 = numericRows[0];
        const r2 = numericRows[numericRows.length - 1];
        if (!isInsideRange(sel, r1, c, r2, c)) {
          numCol = c;
          numStartRow = r1;
          numEndRow = r2;
          break;
        }
      }
    }
  }

  // Fallback numeric range that never collides with selectedCell
  if (numCol === -1) {
    if (!isInsideRange(sel, 1, 1, 5, 1)) {
      numCol = 1; // B2:B6
      numStartRow = 1;
      numEndRow = 5;
    } else {
      numCol = 2; // C2:C6
      numStartRow = 1;
      numEndRow = 5;
    }
  }

  const numColLetter = colIndexToLetter(numCol);
  const numRange = `${numColLetter}${numStartRow + 1}:${numColLetter}${numEndRow + 1}`;
  const numCell = `${numColLetter}${numStartRow + 1}`;
  const numCell2 = `${numColLetter}${Math.min(numEndRow + 1, numStartRow + 2)}`;

  // 2. Find a label/text column range (for SUMIF / COUNTIF / text functions)
  let labelCol = numCol === 0 ? 1 : 0;
  if (isInsideRange(sel, numStartRow, labelCol, numEndRow, labelCol)) {
    labelCol = numCol === 2 ? 3 : 2;
  }
  const labelColLetter = colIndexToLetter(labelCol);
  const labelRange = `${labelColLetter}${numStartRow + 1}:${labelColLetter}${numEndRow + 1}`;
  const labelCell = `${labelColLetter}${numStartRow + 1}`;

  let sampleLabel = "Apple";
  const candidateLabel = rows[numStartRow]?.[labelCol];
  if (
    candidateLabel !== undefined &&
    candidateLabel !== null &&
    String(candidateLabel).trim() !== "" &&
    !isNumericValue(candidateLabel)
  ) {
    sampleLabel = String(candidateLabel).trim().replace(/"/g, "");
  }

  // 3. Safe two-cell pair for CONCAT / AND / OR
  let pairCol1 = 0;
  let pairCol2 = 1;
  let pairRow = 1;
  if (
    isInsideRange(sel, pairRow, pairCol1, pairRow, pairCol2)
  ) {
    pairRow = sel.row === 0 ? 1 : 0;
  }
  const cellA = `${colIndexToLetter(pairCol1)}${pairRow + 1}`;
  const cellB = `${colIndexToLetter(pairCol2)}${pairRow + 1}`;

  // 4. Safe lookup ranges (VLOOKUP / HLOOKUP / INDEX-MATCH)
  let vStartCol = 0;
  let vEndCol = Math.max(2, Math.min(colCount - 1, 3));
  let vStartRow = rowCount > 1 ? 1 : 1;
  let vEndRow = Math.max(vStartRow + 3, rowCount - 1);
  if (isInsideRange(sel, vStartRow, vStartCol, vEndRow, vEndCol)) {
    vStartCol = sel.col + 1;
    vEndCol = vStartCol + 2;
  }
  const vTableRange = `${colIndexToLetter(vStartCol)}${vStartRow + 1}:${colIndexToLetter(vEndCol)}${vEndRow + 1}`;
  const vLookupKey = `${colIndexToLetter(vStartCol)}${vStartRow + 1}`;
  const vReturnCol = Math.min(2, vEndCol - vStartCol + 1);
  const vKeyColRange = `${colIndexToLetter(vStartCol)}${vStartRow + 1}:${colIndexToLetter(vStartCol)}${vEndRow + 1}`;
  const vValColRange = `${colIndexToLetter(vStartCol + 1)}${vStartRow + 1}:${colIndexToLetter(vStartCol + 1)}${vEndRow + 1}`;

  let hStartRow = 0;
  let hEndRow = 2;
  let hStartCol = 0;
  let hEndCol = 3;
  if (isInsideRange(sel, hStartRow, hStartCol, hEndRow, hEndCol)) {
    hStartRow = sel.row + 1;
    hEndRow = hStartRow + 2;
  }
  const hTableRange = `${colIndexToLetter(hStartCol)}${hStartRow + 1}:${colIndexToLetter(hEndCol)}${hEndRow + 1}`;
  const hLookupKey = `${colIndexToLetter(hStartCol)}${hStartRow + 1}`;

  return {
    numRange,
    numCell,
    numCell2,
    labelRange,
    labelCell,
    sampleLabel,
    cellA,
    cellB,
    vTableRange,
    vLookupKey,
    vReturnCol,
    vKeyColRange,
    vValColRange,
    hTableRange,
    hLookupKey,
  };
};

const formulaGroups = {
  Math: [
    {
      name: "SUM",
      syntax: "=SUM(number1, number2, ...)",
      description: "Adds all numbers in a range.",
      arguments: "number1: First number or cell range to add.",
      buildExample: (ctx) => `=SUM(${ctx.numRange})`,
    },
    {
      name: "AVERAGE",
      syntax: "=AVERAGE(number1, number2, ...)",
      description: "Calculates the arithmetic mean of numeric cells.",
      arguments: "number1: Numbers or range to average.",
      buildExample: (ctx) => `=AVERAGE(${ctx.numRange})`,
    },
    {
      name: "MIN",
      syntax: "=MIN(number1, number2, ...)",
      description: "Returns the smallest number in a range.",
      arguments: "number1: Numbers or range to evaluate.",
      buildExample: (ctx) => `=MIN(${ctx.numRange})`,
    },
    {
      name: "MAX",
      syntax: "=MAX(number1, number2, ...)",
      description: "Returns the largest number in a range.",
      arguments: "number1: Numbers or range to evaluate.",
      buildExample: (ctx) => `=MAX(${ctx.numRange})`,
    },
    {
      name: "COUNT",
      syntax: "=COUNT(value1, ...)",
      description: "Counts cells containing numeric values.",
      arguments: "value1: Cells or range to count.",
      buildExample: (ctx) => `=COUNT(${ctx.numRange})`,
    },
    {
      name: "COUNTA",
      syntax: "=COUNTA(value1, ...)",
      description: "Counts all non-empty cells in a range.",
      arguments: "value1: Cells or range to count.",
      buildExample: (ctx) => `=COUNTA(${ctx.labelRange})`,
    },
    {
      name: "ROUND",
      syntax: "=ROUND(number, num_digits)",
      description: "Rounds a number to a specified number of decimal places.",
      arguments: "number: Value or cell to round. num_digits: Decimal places.",
      buildExample: (ctx) => `=ROUND(${ctx.numCell},2)`,
    },
    {
      name: "MEDIAN",
      syntax: "=MEDIAN(number1, number2, ...)",
      description: "Returns the middle value in a numeric range.",
      arguments: "number1: Numbers or range to evaluate.",
      buildExample: (ctx) => `=MEDIAN(${ctx.numRange})`,
    },
    {
      name: "PRODUCT",
      syntax: "=PRODUCT(number1, number2, ...)",
      description: "Multiplies all numbers in a range.",
      arguments: "number1: Numbers or range to multiply.",
      buildExample: (ctx) => `=PRODUCT(${ctx.numRange})`,
    },
  ],
  Logical: [
    {
      name: "IF",
      syntax: "=IF(condition, value_if_true, value_if_false)",
      description: "Returns different values based on a logical test.",
      arguments:
        "condition: Test to evaluate. The other arguments specify results for TRUE or FALSE.",
      buildExample: (ctx) => `=IF(${ctx.numCell}>=50,"Pass","Fail")`,
    },
    {
      name: "IFERROR",
      syntax: "=IFERROR(value, value_if_error)",
      description: "Returns a fallback value if a formula evaluates to an error.",
      arguments: "value: Formula to check. value_if_error: Value returned on error.",
      buildExample: (ctx) => `=IFERROR(${ctx.numCell}/${ctx.numCell2},0)`,
    },
    {
      name: "AND",
      syntax: "=AND(condition1, condition2, ...)",
      description: "Returns TRUE when all conditions are true.",
      arguments: "condition1: First logical condition to check.",
      buildExample: (ctx) => `=AND(${ctx.numCell}>10,${ctx.numCell}<100000)`,
    },
    {
      name: "OR",
      syntax: "=OR(condition1, condition2, ...)",
      description: "Returns TRUE when at least one condition is true.",
      arguments: "condition1: First logical condition to check.",
      buildExample: (ctx) => `=OR(${ctx.numCell}>100,${ctx.numCell2}>100)`,
    },
    {
      name: "NOT",
      syntax: "=NOT(logical)",
      description: "Reverses the logical value of its argument.",
      arguments: "logical: Condition or boolean value to invert.",
      buildExample: (ctx) => `=NOT(${ctx.numCell}=0)`,
    },
  ],
  Conditional: [
    {
      name: "SUMIF",
      syntax: "=SUMIF(range, criteria, sum_range)",
      description: "Adds values that meet a specified condition.",
      arguments:
        "range: Cells to check. criteria: Required condition. sum_range: Values to add.",
      buildExample: (ctx) =>
        `=SUMIF(${ctx.labelRange},"${ctx.sampleLabel}",${ctx.numRange})`,
    },
    {
      name: "COUNTIF",
      syntax: "=COUNTIF(range, criteria)",
      description: "Counts cells that meet a condition.",
      arguments: "range: Cells to check. criteria: Condition to match.",
      buildExample: (ctx) => `=COUNTIF(${ctx.labelRange},"${ctx.sampleLabel}")`,
    },
    {
      name: "AVERAGEIF",
      syntax: "=AVERAGEIF(range, criteria, average_range)",
      description: "Averages cells that meet a specified condition.",
      arguments:
        "range: Cells to evaluate. criteria: Condition. average_range: Cells to average.",
      buildExample: (ctx) =>
        `=AVERAGEIF(${ctx.labelRange},"${ctx.sampleLabel}",${ctx.numRange})`,
    },
    {
      name: "SUMIFS",
      syntax: "=SUMIFS(sum_range, criteria_range1, criteria1, ...)",
      description: "Adds cells that meet multiple conditions.",
      arguments:
        "sum_range: Values to add. criteria_range1 & criteria1: First range and condition.",
      buildExample: (ctx) =>
        `=SUMIFS(${ctx.numRange},${ctx.labelRange},"${ctx.sampleLabel}",${ctx.numRange},">0")`,
    },
    {
      name: "COUNTIFS",
      syntax: "=COUNTIFS(criteria_range1, criteria1, ...)",
      description: "Counts cells that meet multiple conditions.",
      arguments: "criteria_range1 & criteria1: First range and condition.",
      buildExample: (ctx) =>
        `=COUNTIFS(${ctx.labelRange},"${ctx.sampleLabel}",${ctx.numRange},">0")`,
    },
  ],
  Lookup: [
    {
      name: "VLOOKUP",
      syntax: "=VLOOKUP(lookup_value, table_array, col_index, range_lookup)",
      description: "Searches for a value in the first column of a table.",
      arguments:
        "lookup_value: Search key. table_array: Table range. col_index: Column number. range_lookup: FALSE for exact match.",
      buildExample: (ctx) =>
        `=VLOOKUP(${ctx.vLookupKey},${ctx.vTableRange},${ctx.vReturnCol},FALSE)`,
    },
    {
      name: "HLOOKUP",
      syntax: "=HLOOKUP(lookup_value, table_array, row_index, range_lookup)",
      description: "Searches for a value in the first row of a table.",
      arguments:
        "lookup_value: Search key. table_array: Table range. row_index: Row number. range_lookup: FALSE for exact match.",
      buildExample: (ctx) =>
        `=HLOOKUP(${ctx.hLookupKey},${ctx.hTableRange},2,FALSE)`,
    },
    {
      name: "INDEX",
      syntax: "=INDEX(array, row_num, [column_num])",
      description: "Returns the value at a given row and column in a range.",
      arguments: "array: Cell range. row_num: Row index (1-based).",
      buildExample: (ctx) => `=INDEX(${ctx.vValColRange},1)`,
    },
    {
      name: "MATCH",
      syntax: "=MATCH(lookup_value, lookup_array, match_type)",
      description: "Returns the relative position of an item in a range.",
      arguments:
        "lookup_value: Value to find. lookup_array: Range to search. match_type: 0 for exact match.",
      buildExample: (ctx) =>
        `=MATCH(${ctx.vLookupKey},${ctx.vKeyColRange},0)`,
    },
  ],
  Text: [
    {
      name: "CONCATENATE",
      syntax: "=CONCATENATE(text1, text2, ...)",
      description: "Combines multiple text values into one string.",
      arguments: "text1, text2: Text strings or cell references to join.",
      buildExample: (ctx) => `=CONCATENATE(${ctx.cellA}," ",${ctx.cellB})`,
    },
    {
      name: "CONCAT",
      syntax: "=CONCAT(text1, text2, ...)",
      description: "Joins text from multiple cells or ranges.",
      arguments: "text1: Text values or cell ranges to combine.",
      buildExample: (ctx) => `=CONCAT(${ctx.cellA}," ",${ctx.cellB})`,
    },
    {
      name: "LEFT",
      syntax: "=LEFT(text, num_chars)",
      description: "Extracts characters from the start of text.",
      arguments: "text: Source text. num_chars: Number of characters.",
      buildExample: (ctx) => `=LEFT(${ctx.labelCell},3)`,
    },
    {
      name: "RIGHT",
      syntax: "=RIGHT(text, num_chars)",
      description: "Extracts characters from the end of text.",
      arguments: "text: Source text. num_chars: Number of characters.",
      buildExample: (ctx) => `=RIGHT(${ctx.labelCell},3)`,
    },
    {
      name: "MID",
      syntax: "=MID(text, start_num, num_chars)",
      description: "Extracts characters from the middle of text.",
      arguments:
        "text: Source text. start_num: Starting position (1-based). num_chars: Character count.",
      buildExample: (ctx) => `=MID(${ctx.labelCell},1,4)`,
    },
    {
      name: "LEN",
      syntax: "=LEN(text)",
      description: "Returns the number of characters in text.",
      arguments: "text: Cell or text whose length to count.",
      buildExample: (ctx) => `=LEN(${ctx.labelCell})`,
    },
    {
      name: "TRIM",
      syntax: "=TRIM(text)",
      description: "Removes extra leading, trailing, and repeated spaces.",
      arguments: "text: Cell or text to clean.",
      buildExample: (ctx) => `=TRIM(${ctx.labelCell})`,
    },
    {
      name: "UPPER",
      syntax: "=UPPER(text)",
      description: "Converts text to uppercase letters.",
      arguments: "text: Cell or text to convert.",
      buildExample: (ctx) => `=UPPER(${ctx.labelCell})`,
    },
    {
      name: "LOWER",
      syntax: "=LOWER(text)",
      description: "Converts text to lowercase letters.",
      arguments: "text: Cell or text to convert.",
      buildExample: (ctx) => `=LOWER(${ctx.labelCell})`,
    },
  ],
  Date: [
    {
      name: "TODAY",
      syntax: "=TODAY()",
      description: "Returns the current date.",
      arguments: "Takes no arguments.",
      buildExample: () => "=TODAY()",
    },
    {
      name: "NOW",
      syntax: "=NOW()",
      description: "Returns the current date and time.",
      arguments: "Takes no arguments.",
      buildExample: () => "=NOW()",
    },
  ],
};

function FormulaLibrary({ onInsert, onClose, selectedCell = "A1", data = [] }) {
  const [activeGroup, setActiveGroup] = useState("Math");
  const [search, setSearch] = useState("");
  const [selectedFormula, setSelectedFormula] = useState(
    formulaGroups.Math[0]
  );

  const smartContext = useMemo(
    () => buildSmartContext(selectedCell, data),
    [selectedCell, data]
  );

  const getFormulaExample = (formula) =>
    formula?.buildExample ? formula.buildExample(smartContext) : "";

  const [draftFormula, setDraftFormula] = useState(() =>
    getFormulaExample(formulaGroups.Math[0])
  );

  useEffect(() => {
    if (selectedFormula) {
      setDraftFormula(getFormulaExample(selectedFormula));
    }
  }, [selectedFormula, smartContext]);

  const formulas = Object.entries(formulaGroups)
    .flatMap(([group, items]) =>
      items.map((item) => ({ ...item, group }))
    )
    .filter((item) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
      );
    });

  const visibleFormulas = search.trim()
    ? formulas
    : formulas.filter((item) => item.group === activeGroup);

  const handleInsertFormula = (formulaText) => {
    const cleaned = String(formulaText || "").trim();
    if (!cleaned) return;
    const normalized = cleaned.startsWith("=") ? cleaned : `=${cleaned}`;
    onInsert(normalized);
  };

  return (
    <div className="formula-library">
      <div className="formula-library-header">
        <div>
          <h3>
            <Calculator size={17} />
            Formula Library
          </h3>
          <p>
            Insert into <span className="formula-target-badge">{selectedCell}</span>
          </p>
        </div>

        <button type="button" onClick={onClose} title="Close">
          <X size={17} />
        </button>
      </div>

      <div className="formula-search">
        <Search size={15} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search formulas..."
        />
      </div>

      <div className="formula-categories">
        {Object.keys(formulaGroups).map((group) => (
          <button
            type="button"
            key={group}
            className={activeGroup === group && !search ? "active" : ""}
            onClick={() => {
              setActiveGroup(group);
              setSearch("");
              if (formulaGroups[group]?.[0]) {
                setSelectedFormula(formulaGroups[group][0]);
              }
            }}
          >
            {group}
          </button>
        ))}
      </div>

      <div className="formula-list">
        {visibleFormulas.map((formula) => (
          <div
            className={`formula-card ${
              selectedFormula?.name === formula.name ? "selected" : ""
            }`}
            key={formula.name}
            onClick={() => setSelectedFormula(formula)}
          >
            <div className="formula-card-top">
              <strong>{formula.name}</strong>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleInsertFormula(getFormulaExample(formula));
                }}
                title={`Insert ${formula.name} into ${selectedCell}`}
              >
                <Plus size={15} />
              </button>
            </div>

            <code>{formula.syntax}</code>
            <p>{formula.description}</p>
          </div>
        ))}

        {visibleFormulas.length === 0 && (
          <p className="formula-empty">
            No matching formulas found.
          </p>
        )}
      </div>

      {selectedFormula && (
        <div className="formula-details">
          <h4>
            <BookOpen size={15} />
            {selectedFormula.name} – Formula Guide
          </h4>

          <p>{selectedFormula.description}</p>

          <strong>Syntax</strong>
          <code>{selectedFormula.syntax}</code>

          <strong>Arguments</strong>
          <p>{selectedFormula.arguments}</p>

          <strong>Formula for {selectedCell}</strong>
          <input
            className="formula-edit-input"
            value={draftFormula}
            onChange={(event) => setDraftFormula(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleInsertFormula(draftFormula);
              }
            }}
            aria-label="Formula to insert"
          />

          <button
            type="button"
            className="formula-insert-button"
            onClick={() => handleInsertFormula(draftFormula)}
          >
            <Plus size={15} />
            Insert into {selectedCell}
          </button>
        </div>
      )}
    </div>
  );
}

export default FormulaLibrary;
