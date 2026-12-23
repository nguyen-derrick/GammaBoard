import { describe, expect, it } from "vitest";
import { change, keepInside, readDrawings, shift, snap, undo, worthKeeping, type Drawing, zoomRange } from "./drawing";

describe("undo", () => {
  const at = (id: string, y: number): Drawing => ({ id, tool: "level", points: [{ x: 0, y }] });
  it("takes back a resize, a delete and a clear, one at a time", () => {
    let s = change({ now: [], past: [] }, [at("a", 1)]);
    s = change(s, [at("a", 1), at("b", 2)]);
    // one drag: the first step is remembered, the rest are not
    s = change(s, [at("a", 1.1), at("b", 2)]);
    s = change(s, [at("a", 1.9), at("b", 2)], false);
    s = change(s, [at("b", 2)]);
    s = change(s, []);
    s = undo(s);
    expect(s.now).toEqual([at("b", 2)]);
    s = undo(s);
    expect(s.now).toEqual([at("a", 1.9), at("b", 2)]);
    s = undo(s);
    expect(s.now).toEqual([at("a", 1), at("b", 2)]);
    expect(undo(undo(undo(undo(s)))).now).toEqual([]);
  });
});

describe("drawing", () => {
  it("snaps to the nearest mark in reach", () => {
    expect(snap(1.4, [1.5, 1.2, null], 0.2)).toBe(1.5);
    expect(snap(0.8, [1.5, null], 0.2)).toBe(0.8);
  });
  it("moves every point together", () => {
    expect(shift([{ x: 1, y: 1 }, { x: 2, y: 3 }], 1, -1)).toEqual([{ x: 2, y: 0 }, { x: 3, y: 2 }]);
  });
  it("drops stray taps but keeps levels", () => {
    const px = (p: { x: number; y: number }): [number, number] => [p.x, p.y];
    const at = [{ x: 5, y: 5 }];
    expect(worthKeeping({ id: "a", tool: "line", points: [...at, { x: 7, y: 6 }] }, px)).toBe(false);
    expect(worthKeeping({ id: "a", tool: "box", points: [...at, { x: 40, y: 30 }] }, px)).toBe(true);
    expect(worthKeeping({ id: "a", tool: "level", points: at }, px)).toBe(true);
  });
  it("reads saved drawings and ignores anything broken", () => {
    const good = { id: "a", tool: "level", points: [{ x: 1, y: 2 }] };
    expect(readDrawings(JSON.stringify([good, { id: "b", tool: "spray", points: [] }, null, { id: "c", tool: "pen", points: [{ x: "1", y: 2 }] }]))).toEqual([good]);
    expect(readDrawings("{oops")).toEqual([]);
    expect(readDrawings(null)).toEqual([]);
  });
});

describe("ranges", () => {
  it("zooms around a point and respects the limits", () => {
    expect(zoomRange({ lo: 0, hi: 10 }, 5, 0.5, 2, 20)).toEqual({ lo: 2.5, hi: 7.5 });
    expect(zoomRange({ lo: 0, hi: 10 }, 0, 0.01, 2, 20)).toEqual({ lo: 0, hi: 2 });
  });
  it("slides back inside", () => {
    expect(keepInside({ lo: -3, hi: 2 }, -1, 10)).toEqual({ lo: -1, hi: 4 });
    expect(keepInside({ lo: 0, hi: 30 }, 0, 10)).toEqual({ lo: 0, hi: 10 });
  });
});
