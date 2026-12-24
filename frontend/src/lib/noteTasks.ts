import { readNoteDocument, writeNoteDocument } from "./noteDocument";
import { sanitizeNoteHtml } from "./sanitizeHtml";

const taskDocument = (content: string | null) => {
  const { font, html } = readNoteDocument(content ?? "");
  const template = document.createElement("template");
  template.innerHTML = sanitizeNoteHtml(html);
  const items = [
    ...template.content.querySelectorAll<HTMLLIElement>(
      'ul[data-type="taskList"] > li',
    ),
  ];
  return { template, items, font };
};

export const listTasks = (content: string | null) => {
  if (!content?.includes("taskList")) return [];
  return taskDocument(content).items.map((item, index) => ({
    index,
    id: item.dataset.taskId,
    due: item.dataset.taskDue ?? "",
    text:
      item.querySelector("p")?.textContent ||
      item.textContent?.trim() ||
      "Untitled task",
    checked:
      item.dataset.checked === "true" ||
      Boolean(
        item.querySelector(
          ":scope > label input[checked], :scope > input[checked]",
        ),
      ),
  }));
};

export type TaskEdit =
  | { add: string }
  | { index: number; checked: boolean }
  | { index: number; due: string }
  | { index: number; taskId: string }
  | { remove: number };

export const editTasks = (content: string | null, edit: TaskEdit) => {
  const { template, items, font } = taskDocument(content);
  if ("add" in edit) {
    let list = template.content.querySelector('ul[data-type="taskList"]');
    if (!list) {
      list = document.createElement("ul");
      list.setAttribute("data-type", "taskList");
      template.content.append(list);
    }
    const item = document.createElement("li");
    item.dataset.type = "taskItem";
    item.dataset.checked = "false";
    item.innerHTML = '<label><input type="checkbox"></label><div><p></p></div>';
    item.querySelector("p")!.textContent = edit.add;
    list.append(item);
  } else if ("taskId" in edit) {
    items[edit.index].dataset.taskId = edit.taskId;
  } else if ("due" in edit) {
    if (edit.due) items[edit.index].dataset.taskDue = edit.due;
    else delete items[edit.index].dataset.taskDue;
  } else if ("remove" in edit) {
    const item = items[edit.remove];
    const list = item.parentElement;
    item.remove();
    if (!list?.childElementCount) list?.remove();
  } else {
    const item = items[edit.index];
    item.dataset.type = "taskItem";
    item.dataset.checked = String(edit.checked);
    item
      .querySelector(":scope > label input, :scope > input")
      ?.toggleAttribute("checked", edit.checked);
  }
  return writeNoteDocument(font, template.innerHTML);
};
