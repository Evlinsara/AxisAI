
import React, { useState } from "react";
import {
  Search,
  Calculator,
  X,
  Plus,
  BookOpen,
} from "lucide-react";

const formulaGroups = {
  Math: [
    {
      name: "SUM",
      syntax: "=SUM(number1, number2, ...)",
      description: "Adds all numbers in a range.",
      arguments: "number1: First number or cell range to add.",
      example: "=SUM(A1:A5)",
    },
    {
      name: "AVERAGE",
      syntax: "=AVERAGE(number1, number2, ...)",
      description: "Calculates the arithmetic mean.",
      arguments: "number1: Numbers or range to average.",
      example: "=AVERAGE(A1:A5)",
    },
    {
      name: "MIN",
      syntax: "=MIN(number1, number2, ...)",
      description: "Returns the smallest number.",
      arguments: "number1: Numbers or range to evaluate.",
      example: "=MIN(A1:A10)",
    },
    {
      name: "MAX",
      syntax: "=MAX(number1, number2, ...)",
      description: "Returns the largest number.",
      arguments: "number1: Numbers or range to evaluate.",
      example: "=MAX(A1:A10)",
    },
    {
      name: "COUNT",
      syntax: "=COUNT(value1, ...)",
      description: "Counts cells containing numbers.",
      arguments: "value1: Cells or range to count.",
      example: "=COUNT(A1:A10)",
    },
  ],
  Logical: [
    {
      name: "IF",
      syntax: "=IF(condition, value_if_true, value_if_false)",
      description: "Returns different values based on a condition.",
      arguments: "condition: Test to evaluate. The other arguments specify the result for TRUE or FALSE.",
      example: '=IF(A1>=50,"Pass","Fail")',
    },
    {
      name: "AND",
      syntax: "=AND(condition1, condition2, ...)",
      description: "Returns TRUE when all conditions are true.",
      arguments: "condition1: First logical condition to check.",
      example: "=AND(A1>10,B1<100)",
    },
    {
      name: "OR",
      syntax: "=OR(condition1, condition2, ...)",
      description: "Returns TRUE when at least one condition is true.",
      arguments: "condition1: First logical condition to check.",
      example: "=OR(A1>10,B1<100)",
    },
  ],
  Conditional: [
    {
      name: "SUMIF",
      syntax: "=SUMIF(range, criteria, sum_range)",
      description: "Adds values that meet a specified condition.",
      arguments: "range: Cells to check. criteria: Required condition. sum_range: Values to add.",
      example: '=SUMIF(A1:A10,"Apple",B1:B10)',
    },
    {
      name: "COUNTIF",
      syntax: "=COUNTIF(range, criteria)",
      description: "Counts cells that meet a condition.",
      arguments: "range: Cells to check. criteria: Condition to match.",
      example: '=COUNTIF(A1:A10,"Pass")',
    },
  ],
  Lookup: [
    {
      name: "VLOOKUP",
      syntax: "=VLOOKUP(value, table, column, match)",
      description: "Searches for a value in the first column of a table.",
      arguments: "value: Search key. table: Search range. column: Result column number. match: TRUE or FALSE.",
      example: "=VLOOKUP(E2,A2:C10,3,FALSE)",
    },
    {
      name: "HLOOKUP",
      syntax: "=HLOOKUP(value, table, row, match)",
      description: "Searches for a value in the first row of a table.",
      arguments: "value: Search key. table: Search range. row: Result row number. match: TRUE or FALSE.",
      example: "=HLOOKUP(B1,A1:F3,3,FALSE)",
    },
  ],
  Text: [
    {
      name: "CONCATENATE",
      syntax: "=CONCATENATE(text1, text2, ...)",
      description: "Combines multiple text values.",
      arguments: "text1: First text value to combine.",
      example: '=CONCATENATE(A1," ",B1)',
    },
    {
      name: "LEFT",
      syntax: "=LEFT(text, number_of_characters)",
      description: "Extracts characters from the beginning of text.",
      arguments: "text: Source text. number_of_characters: Number to extract.",
      example: "=LEFT(A1,3)",
    },
    {
      name: "RIGHT",
      syntax: "=RIGHT(text, number_of_characters)",
      description: "Extracts characters from the end of text.",
      arguments: "text: Source text. number_of_characters: Number to extract.",
      example: "=RIGHT(A1,3)",
    },
    {
      name: "LEN",
      syntax: "=LEN(text)",
      description: "Returns the number of characters in text.",
      arguments: "text: Cell or text whose length you want to count.",
      example: "=LEN(A1)",
    },
  ],
};

function FormulaLibrary({ onInsert, onClose }) {
  const [activeGroup, setActiveGroup] = useState("Math");
  const [search, setSearch] = useState("");
  const [selectedFormula, setSelectedFormula] = useState(
    formulaGroups.Math[0]
  );

  const formulas = Object.entries(formulaGroups)
    .flatMap(([group, items]) =>
      items.map((item) => ({ ...item, group }))
    )
    .filter((item) =>
      item.name.toLowerCase().includes(search.toLowerCase())
    );

  const visibleFormulas = search
    ? formulas
    : formulas.filter((item) => item.group === activeGroup);

  return (
    <div className="formula-library">
      <div className="formula-library-header">
        <div>
          <h3>
            <Calculator size={17} />
            Formula Library
          </h3>
          <p>Explore and learn spreadsheet functions</p>
        </div>

        <button onClick={onClose} title="Close">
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
            key={group}
            className={activeGroup === group && !search ? "active" : ""}
            onClick={() => {
              setActiveGroup(group);
              setSearch("");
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
                onClick={(event) => {
                  event.stopPropagation();
                  onInsert(formula.example);
                }}
                title="Insert example formula"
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

          <strong>Example</strong>
          <code>{selectedFormula.example}</code>

          <button
            className="formula-insert-button"
            onClick={() => onInsert(selectedFormula.example)}
          >
            <Plus size={15} />
            Insert Example
          </button>
        </div>
      )}
    </div>
  );
}

export default FormulaLibrary;
