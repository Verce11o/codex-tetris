import { describe, expect, it } from "vitest";
import {
  BOARD_WIDTH,
  TetrisEngine,
  canPlace,
  clearCompleteLines,
  createEmptyBoard,
  createPiece,
  getDropInterval,
  rotateMatrixClockwise
} from "./tetris";

describe("TetrisEngine", () => {
  it("starts with an active piece and a queued next piece", () => {
    const engine = new TetrisEngine(() => 0);
    const state = engine.start();

    expect(state.status).toBe("playing");
    expect(state.active).not.toBeNull();
    expect(state.queue.length).toBeGreaterThan(0);
    expect(state.score).toBe(0);
  });

  it("keeps pieces inside the left wall", () => {
    const engine = new TetrisEngine(() => 0);
    engine.start();

    for (let i = 0; i < 20; i += 1) {
      engine.moveLeft();
    }

    const active = engine.snapshot().active;

    expect(active).not.toBeNull();
    expect(active!.x).toBeGreaterThanOrEqual(0);
    expect(canPlace(engine.snapshot().board, active!)).toBe(true);
  });

  it("clears completed lines and scores hard drop distance", () => {
    const engine = new TetrisEngine(() => 0);
    engine.start();

    const board = createEmptyBoard();
    for (let x = 4; x < BOARD_WIDTH; x += 1) {
      board[19][x] = "T";
    }

    engine.state = {
      ...engine.snapshot(),
      board,
      active: {
        ...createPiece("I"),
        x: 0,
        y: 0
      },
      status: "playing"
    };

    const state = engine.hardDrop();

    expect(state.lines).toBe(1);
    expect(state.score).toBe(78);
    expect(state.board[19].every((cell) => cell === null)).toBe(true);
    expect(state.active).not.toBeNull();
  });

  it("rotates a matrix clockwise", () => {
    expect(
      rotateMatrixClockwise([
        [0, 1, 0],
        [1, 1, 1]
      ])
    ).toEqual([
      [1, 0],
      [1, 1],
      [1, 0]
    ]);
  });

  it("sets game over when a locked piece remains above the board", () => {
    const engine = new TetrisEngine(() => 0);
    engine.start();

    const board = createEmptyBoard();
    board[0] = Array(BOARD_WIDTH).fill("Z");
    engine.state = {
      ...engine.snapshot(),
      board,
      active: createPiece("O"),
      status: "playing"
    };

    const state = engine.tick();

    expect(state.status).toBe("over");
  });
});

describe("line helpers", () => {
  it("removes complete rows and keeps incomplete rows", () => {
    const board = createEmptyBoard();
    board[18][0] = "I";
    board[19] = Array(BOARD_WIDTH).fill("O");

    const result = clearCompleteLines(board);

    expect(result.cleared).toBe(1);
    expect(result.board[19][0]).toBe("I");
    expect(result.board[0].every((cell) => cell === null)).toBe(true);
  });

  it("speeds up every ten cleared lines", () => {
    expect(getDropInterval(0)).toBe(700);
    expect(getDropInterval(10)).toBe(630);
    expect(getDropInterval(1000)).toBe(120);
  });
});
