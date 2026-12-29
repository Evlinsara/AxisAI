const STORAGE_KEY = "axis-local-task-history";
const MAX_LOCAL_TASKS = 50;
export const TASK_HISTORY_EVENT = "axis-task-history-updated";

function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`.padEnd(32, "0").slice(0, 32);
}

export function getLocalTaskHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalTaskHistory(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks.slice(0, MAX_LOCAL_TASKS)));
    window.dispatchEvent(new CustomEvent(TASK_HISTORY_EVENT));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function recordLocalTask({
  tool = "Spreadsheet",
  prompt = "",
  output = "",
  mode = "Local history",
  steps = ["Completed"],
  status = "approved",
}) {
  const entry = {
    id: generateId(),
    created: Date.now() / 1000,
    tool,
    prompt: String(prompt || tool).slice(0, 200),
    status,
    mode,
    steps: Array.isArray(steps) && steps.length ? steps : ["Completed"],
    output: String(output || "Task completed.").slice(0, 4000),
    chart: [],
    rows: [],
    exports: [],
    local: true,
  };

  const existing = getLocalTaskHistory();
  saveLocalTaskHistory([entry, ...existing]);
  return entry;
}

export function approveLocalTask(id) {
  const existing = getLocalTaskHistory();
  let updated = null;
  const next = existing.map((item) => {
    if (item.id === id) {
      updated = { ...item, status: "approved" };
      return updated;
    }
    return item;
  });
  saveLocalTaskHistory(next);
  return updated;
}

export function clearLocalTaskHistory() {
  saveLocalTaskHistory([]);
}
