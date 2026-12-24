import { describe, expect, it } from "vitest";
import { buildBlocks, needsOf, statsOf, tagsOf } from "../src/logic/card";
import { readNotes } from "../src/logic/notes";

type Item = Parameters<typeof buildBlocks>[0];
const line = (text: string, tier?: string) => ({ text, tier, color: 1 });
const card = (parts: Record<string, unknown>) => ({ title: [], sockets: [], ...parts }) as unknown as Item;
const notesOf = (item: unknown) => readNotes(JSON.stringify({ result: [{ id: "a", item }] })).get("a");
const explicitOf = (item: Item, notes?: ReturnType<typeof notesOf>) =>
  buildBlocks(item, notes).find((b) => b.id === "explicit")!.lines;

describe("đọc cờ từ response", () => {
  it("object có flags, kể cả nhiều cờ và cờ lạ", () => {
    const notes = notesOf({
      explicitMods: [
        { description: "A", flags: { fractured: true, desecrated: true } },
        { description: "B" },
        { description: "C", flags: { something_new: true } },
        { description: "D", flags: { forgemark: true, forgemarked: true } },
        { description: "E", flags: { forgemarked: true } },
      ],
    });
    expect(notes!.marks.explicitMods).toEqual([["fractured", "desecrated"], [], [], ["forgemark"], ["forgemark"]]);
  });

  it("chỉ có chữ, hoặc không có cờ nào thì ghi rỗng, để đè lên cờ cũ cùng id", () => {
    expect(notesOf({ explicitMods: ["A", "B"], implicitMods: [{ description: "C" }] })).toEqual({ marks: {}, bonded: [] });
  });

  it("response hỏng thì bỏ qua, món lành bên cạnh vẫn đọc được", () => {
    for (const body of ["", "<html>", "null", "[]", "7", '{"error":{"code":1}}', '{"result":{}}'])
      expect(readNotes(body).size).toBe(0);
    const body = JSON.stringify({
      result: [
        null, 5, { id: "x" }, { id: 3, item: {} }, { id: "y", item: { explicitMods: "A", bondedMods: 4 } },
        { id: "z", item: { explicitMods: [null, 3, { flags: "fractured" }, { flags: null }, { description: "A", flags: { crafted: true } }], bondedMods: [null, "B"] } },
      ],
    });
    const notes = readNotes(body);
    expect([...notes.keys()]).toEqual(["y", "z"]);
    expect(notes.get("y")).toEqual({ marks: {}, bonded: [] });
    expect(notes.get("z")).toEqual({ marks: { explicitMods: [[], [], [], [], ["crafted"]] }, bonded: ["B"] });
  });
});

describe("gom khối", () => {
  it("thứ tự như trang trade, khối trống thì bỏ", () => {
    const blocks = buildBlocks(card({
      explicitMods: [line("A")], implicitMods: [line("B")], runeMods: [line("C")], enchantMods: [line("D")],
      grantSkill: [{ text: "Grants Skill: ", value: "Level 18 X", color: 25 }], fracturedMods: [],
    }));
    expect(blocks.map((b) => [b.id, b.lines.map((l) => l.text)])).toEqual([
      ["enchant", ["D", "C"]], ["skill", ["Grants Skill: Level 18 X"]], ["implicit", ["B"]], ["explicit", ["A"]],
    ]);
    expect(buildBlocks(card({}))).toEqual([]);
  });

  it("mod ở mảng riêng có nhãn theo mảng, fractured lên đầu, crafted và veiled không bị sót", () => {
    const mods = explicitOf(card({
      explicitMods: [line("A", "P1")], craftedMods: [line("B")], desecratedMods: [line("C", "S2")],
      mutatedMods: [line("D")], fracturedMods: [line("E", "P1")], veiledMods: [line("Unrevealed Suffix")],
    }));
    expect(mods.map((l) => [l.text, l.marks[0]])).toEqual([
      ["E", "fractured"], ["A", undefined], ["D", "mutated"], ["C", "desecrated"], ["B", "crafted"], ["Unrevealed Suffix", "desecrated"],
    ]);
  });

  it("cùng một mod ở cả explicit và mảng riêng thì chỉ hiện một lần", () => {
    const mods = explicitOf(card({
      explicitMods: [line("+5 to Strength", "S1"), line("+9 to Dexterity", "S2")],
      fracturedMods: [line("+5 to Strength", "S1")], desecratedMods: [line("+5 to Strength", "S1")],
    }));
    expect(mods.map((l) => [l.text, l.marks])).toEqual([["+5 to Strength", ["fractured", "desecrated"]], ["+9 to Dexterity", []]]);
  });

  it("hai mod khác tier mà trùng chữ thì giữ cả hai", () => {
    const item = card({ explicitMods: [line("+5 to Strength", "S1")], fracturedMods: [line("+5 to Strength", "P3")] });
    expect(explicitOf(item)).toHaveLength(2);
  });

  it("bondedMods thô hiện cùng rune, không lặp lại dòng đã nằm trong runeMods", () => {
    const notes = notesOf({ bondedMods: ["[ShamanOnlyMods|Bonded]: 40% increased [X|Spirit]", { description: "+3 to [Life|Life]" }] });
    const [runes] = buildBlocks(card({ runeMods: [line("20% increased Damage"), line("Bonded: 40% increased Spirit")] }), notes);
    expect(runes.id).toBe("enchant");
    expect(runes.lines.map((l) => l.text)).toEqual(["20% increased Damage", "Bonded: 40% increased Spirit", "Bonded: +3 to Life"]);
  });

  it("Bonded trùng chữ với rune thường thì vẫn là hai dòng", () => {
    const [runes] = buildBlocks(card({ runeMods: [line("+3 to Life")] }), notesOf({ bondedMods: ["+3 to Life"] }));
    expect(runes.lines.map((l) => l.text)).toEqual(["+3 to Life", "Bonded: +3 to Life"]);
  });

  it("tier: prefix, suffix, ghép và trống", () => {
    const mods = explicitOf(card({ explicitMods: [line("A", "P1"), line("B", "S2 + S3"), line("C", "P1 + S2"), line("D", " + "), line("E")] }));
    expect(mods.map((l) => [l.tier, l.side])).toEqual([["P1", "prefix"], ["S2+S3", "suffix"], ["P1+S2", undefined], ["", undefined], ["", undefined]]);
  });

  it("ghép roll của bạn theo dạng mod, dòng lớn so với dòng lớn", () => {
    const item = card({ implicitMods: [line("+10 to Spirit")], explicitMods: [line("+30 to Spirit"), line("Adds 2 to 4 Fire Damage"), line("Cannot be Frozen")] });
    const mine = new Map([["# to Spirit", [35, 8]], ["Adds # to # Fire Damage", [3]]]);
    const own = buildBlocks(item, undefined, mine).flatMap((b) => b.lines.map((l) => [l.theirs, l.own]));
    expect(own).toEqual([[10, 8], [30, 35], [3, 3], [undefined, undefined]]);
  });
});

it("chỉ số, yêu cầu và nhãn của món", () => {
  const item = card({
    nameBlock: [
      { text: "Sceptre ", value: "", color: 0 }, { text: "Quality (Life Modifiers): {0}", value: "+20%", color: 1 },
      { text: "item.spirit", value: "152", color: 1 }, { text: "item.total_dps", value: undefined, color: 0 },
    ],
    itemProps: [{ text: "item.item_level", value: 79, color: 0 }, { text: "Level ", value: "72, 39 Str", color: 0 }],
    itemTags: [{ text: "item.unidentified", color: 2 }, { text: "Corrupted", color: 2 }],
  });
  expect(statsOf(item)).toEqual([{ name: "Quality (Life Modifiers)", value: "+20%" }, { name: "Spirit", value: "152" }]);
  expect(needsOf(item)).toEqual(["Item Level 79", "Requires Level 72, 39 Str"]);
  expect(tagsOf(item)).toEqual(["Unidentified", "Corrupted"]);
});
