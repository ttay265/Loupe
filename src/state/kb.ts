import { computed } from "vue";
import type { KbRow } from "@shared/bridge";
import { KB, type KbPage } from "../logic/kb";
import { settings } from "./settings";

/** Sổ tay đang dùng: bảng người dùng đã sửa thì thay cho bảng gốc. */
export const kbPages = computed<KbPage[]>(() =>
  KB.map((page) => {
    const own = settings.kb[page.title];
    if (!own) return page;
    return { ...page, sections: page.sections.map((s, i) => ({ ...s, rows: own[i] ?? s.rows })) };
  }),
);

export const isEdited = (title: string) => title in settings.kb;

/** Chỉ chép bảng gốc ra khi có sửa thật, để ai không sửa vẫn nhận bảng mới theo bản cập nhật. */
function own(title: string): KbRow[][] {
  settings.kb[title] ??= KB.find((p) => p.title === title)!.sections.map((s) => s.rows.map((r): KbRow => [...r]));
  return settings.kb[title];
}

export const setCell = (title: string, section: number, row: number, col: number, text: string) =>
  void (own(title)[section][row][col] = text.replace(/\s*\n\s*/g, " "));
export const addRow = (title: string, section: number) => void own(title)[section].push(["", "", "", ""]);
export const removeRow = (title: string, section: number, row: number) => void own(title)[section].splice(row, 1);
export const resetPage = (title: string) => void delete settings.kb[title];

/** Sửa xong thì bỏ dấu cách thừa và những dòng để trống. */
export function tidyPages() {
  for (const [title, sections] of Object.entries(settings.kb))
    settings.kb[title] = sections.map((rows) =>
      rows.map((r) => r.map((cell) => cell.trim()) as KbRow).filter((r) => r.some(Boolean)),
    );
}
