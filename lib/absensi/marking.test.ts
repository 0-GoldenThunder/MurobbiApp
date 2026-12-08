import { describe, expect, it } from "vitest";

import {
  changedDrafts,
  countRows,
  markRestHadir,
  pruneSaved,
  rowState,
  setKeterangan,
  tapStatus,
  type DraftMap,
  type SavedMap,
} from "./marking";

const ids = ["a", "b", "c", "d"];

describe("row states", () => {
  it("starts unmarked: nothing is ever pre-marked hadir", () => {
    expect(ids.map((id) => rowState(id, {}, {}))).toEqual(["unmarked", "unmarked", "unmarked", "unmarked"]);
    expect(countRows(ids, {}, {})).toEqual({ total: 4, ditandai: 0, belumDisimpan: 0, belumDiabsen: 4 });
  });

  it("goes unmarked -> unsaved -> marked", () => {
    const drafts = tapStatus({}, {}, "a", "S");
    expect(rowState("a", {}, drafts)).toBe("unsaved");
    const saved: SavedMap = { a: { status: "S" } };
    expect(rowState("a", saved, drafts)).toBe("marked");
    expect(rowState("a", saved, pruneSaved(drafts, saved))).toBe("marked");
  });

  it("counts ditandai / belum disimpan / belum diabsen", () => {
    const saved: SavedMap = { a: { status: "H" }, b: { status: "A" } };
    const drafts: DraftMap = { b: { status: "S", keterangan: "demam" }, c: { status: "H", keterangan: "" } };
    expect(countRows(ids, saved, drafts)).toEqual({ total: 4, ditandai: 3, belumDisimpan: 2, belumDiabsen: 1 });
  });
});

describe("tapStatus", () => {
  it("tapping the chosen status again clears it back to unmarked", () => {
    const once = tapStatus({}, {}, "a", "A");
    expect(rowState("a", {}, tapStatus(once, {}, "a", "A"))).toBe("unmarked");
  });

  it("tapping the saved status again does not unmark a saved row", () => {
    const saved: SavedMap = { a: { status: "H" } };
    const drafts = tapStatus({}, saved, "a", "H");
    expect(rowState("a", saved, drafts)).toBe("marked");
  });

  it("drops the note when switching to hadir", () => {
    let drafts = tapStatus({}, {}, "a", "S");
    drafts = setKeterangan(drafts, {}, "a", "demam");
    expect(tapStatus(drafts, {}, "a", "H").a).toEqual({ status: "H", keterangan: "" });
  });

  it("treats a note that only differs by spaces as saved", () => {
    const saved: SavedMap = { a: { status: "S", keterangan: "demam" } };
    const drafts = setKeterangan({}, saved, "a", "demam ");
    expect(rowState("a", saved, drafts)).toBe("marked");
  });
});

describe("markRestHadir", () => {
  it("fills only unmarked rows and never overwrites saved or chosen statuses", () => {
    const saved: SavedMap = { a: { status: "A" } };
    const drafts: DraftMap = { b: { status: "I", keterangan: "pulang" } };
    const next = markRestHadir(ids, saved, drafts);
    expect(next.a).toBeUndefined();
    expect(next.b).toEqual({ status: "I", keterangan: "pulang" });
    expect(next.c).toEqual({ status: "H", keterangan: "" });
    expect(next.d).toEqual({ status: "H", keterangan: "" });
    expect(changedDrafts(ids, saved, next).map((c) => c.santriId)).toEqual(["b", "c", "d"]);
  });
});
