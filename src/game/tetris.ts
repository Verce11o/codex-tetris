export const BOARD_WIDTH = 10;
export const BOARD_HEIGHT = 20;
export const START_DROP_MS = 700;
export const MIN_DROP_MS = 120;
export const LEVEL_LINE_STEP = 10;

export const PIECE_TYPES = ["I", "J", "L", "O", "S", "T", "Z"] as const;

export type PieceType = (typeof PIECE_TYPES)[number];
export type BoardCell = PieceType | null;
export type Board = BoardCell[][];
export type GameStatus = "ready" | "playing" | "paused" | "over";
export type RandomFn = () => number;

export interface Piece {
  type: PieceType;
  matrix: number[][];
  x: number;
  y: number;
  rotation: number;
}

export interface GameState {
  board: Board;
  active: Piece | null;
  queue: PieceType[];
  score: number;
  lines: number;
  level: number;
  dropIntervalMs: number;
  status: GameStatus;
  lastCleared: number;
}

export interface RenderBlock {
  x: number;
  y: number;
  type: PieceType;
  active: boolean;
  ghost: boolean;
}

const SHAPES: Record<PieceType, number[][]> = {
  I: [[1, 1, 1, 1]],
  J: [
    [1, 0, 0],
    [1, 1, 1]
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1]
  ],
  O: [
    [1, 1],
    [1, 1]
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0]
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1]
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1]
  ]
};

const LINE_SCORES = [0, 40, 100, 300, 1200];

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_HEIGHT }, () => Array<BoardCell>(BOARD_WIDTH).fill(null));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

export function clonePiece(piece: Piece): Piece {
  return {
    type: piece.type,
    matrix: piece.matrix.map((row) => [...row]),
    x: piece.x,
    y: piece.y,
    rotation: piece.rotation
  };
}

export function createPiece(type: PieceType): Piece {
  const matrix = SHAPES[type].map((row) => [...row]);

  return {
    type,
    matrix,
    x: Math.floor((BOARD_WIDTH - matrix[0].length) / 2),
    y: type === "I" ? -1 : -2,
    rotation: 0
  };
}

export function rotateMatrixClockwise(matrix: number[][]): number[][] {
  const height = matrix.length;
  const width = matrix[0].length;
  const rotated: number[][] = Array.from({ length: width }, () => Array<number>(height).fill(0));

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      rotated[x][height - y - 1] = matrix[y][x];
    }
  }

  return trimMatrix(rotated);
}

export function trimMatrix(matrix: number[][]): number[][] {
  let top = 0;
  let bottom = matrix.length - 1;
  let left = 0;
  let right = matrix[0].length - 1;

  while (top <= bottom && matrix[top].every((cell) => cell === 0)) {
    top += 1;
  }

  while (bottom >= top && matrix[bottom].every((cell) => cell === 0)) {
    bottom -= 1;
  }

  while (left <= right && matrix.every((row) => row[left] === 0)) {
    left += 1;
  }

  while (right >= left && matrix.every((row) => row[right] === 0)) {
    right -= 1;
  }

  return matrix.slice(top, bottom + 1).map((row) => row.slice(left, right + 1));
}

export function canPlace(board: Board, piece: Piece): boolean {
  for (let row = 0; row < piece.matrix.length; row += 1) {
    for (let col = 0; col < piece.matrix[row].length; col += 1) {
      if (piece.matrix[row][col] === 0) {
        continue;
      }

      const x = piece.x + col;
      const y = piece.y + row;

      if (x < 0 || x >= BOARD_WIDTH || y >= BOARD_HEIGHT) {
        return false;
      }

      if (y >= 0 && board[y][x] !== null) {
        return false;
      }
    }
  }

  return true;
}

export function clearCompleteLines(board: Board): { board: Board; cleared: number } {
  const remaining = board.filter((row) => row.some((cell) => cell === null));
  const cleared = BOARD_HEIGHT - remaining.length;
  const emptyRows = Array.from({ length: cleared }, () => Array<BoardCell>(BOARD_WIDTH).fill(null));

  return {
    board: [...emptyRows, ...remaining.map((row) => [...row])],
    cleared
  };
}

export function getDropInterval(lines: number): number {
  const level = Math.floor(lines / LEVEL_LINE_STEP);

  return Math.max(MIN_DROP_MS, START_DROP_MS - level * 70);
}

export function getBlocks(state: GameState, includeGhost = true): RenderBlock[] {
  const blocks: RenderBlock[] = [];

  for (let y = 0; y < state.board.length; y += 1) {
    for (let x = 0; x < state.board[y].length; x += 1) {
      const type = state.board[y][x];

      if (type !== null) {
        blocks.push({ x, y, type, active: false, ghost: false });
      }
    }
  }

  if (state.active !== null && includeGhost) {
    const ghost = getGhostPiece(state.board, state.active);
    addPieceBlocks(blocks, ghost, false, true);
  }

  if (state.active !== null) {
    addPieceBlocks(blocks, state.active, true, false);
  }

  return blocks;
}

export function getNextPieceBlocks(type: PieceType | null): RenderBlock[] {
  if (type === null) {
    return [];
  }

  const matrix = SHAPES[type];
  const blocks: RenderBlock[] = [];

  for (let row = 0; row < matrix.length; row += 1) {
    for (let col = 0; col < matrix[row].length; col += 1) {
      if (matrix[row][col] === 1) {
        blocks.push({ x: col, y: row, type, active: false, ghost: false });
      }
    }
  }

  return blocks;
}

export function getGhostPiece(board: Board, piece: Piece): Piece {
  const ghost = clonePiece(piece);

  while (canPlace(board, { ...ghost, y: ghost.y + 1 })) {
    ghost.y += 1;
  }

  return ghost;
}

function addPieceBlocks(blocks: RenderBlock[], piece: Piece, active: boolean, ghost: boolean): void {
  for (let row = 0; row < piece.matrix.length; row += 1) {
    for (let col = 0; col < piece.matrix[row].length; col += 1) {
      if (piece.matrix[row][col] === 0) {
        continue;
      }

      const x = piece.x + col;
      const y = piece.y + row;

      if (y >= 0 && y < BOARD_HEIGHT) {
        blocks.push({ x, y, type: piece.type, active, ghost });
      }
    }
  }
}

function shuffleBag(random: RandomFn): PieceType[] {
  const bag = [...PIECE_TYPES];

  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }

  return bag;
}

function cloneState(state: GameState): GameState {
  return {
    board: cloneBoard(state.board),
    active: state.active === null ? null : clonePiece(state.active),
    queue: [...state.queue],
    score: state.score,
    lines: state.lines,
    level: state.level,
    dropIntervalMs: state.dropIntervalMs,
    status: state.status,
    lastCleared: state.lastCleared
  };
}

export class TetrisEngine {
  state: GameState;

  private readonly random: RandomFn;

  constructor(random: RandomFn = Math.random) {
    this.random = random;
    this.state = {
      board: createEmptyBoard(),
      active: null,
      queue: [],
      score: 0,
      lines: 0,
      level: 0,
      dropIntervalMs: START_DROP_MS,
      status: "ready",
      lastCleared: 0
    };
  }

  start(): GameState {
    this.state = {
      board: createEmptyBoard(),
      active: null,
      queue: [],
      score: 0,
      lines: 0,
      level: 0,
      dropIntervalMs: START_DROP_MS,
      status: "playing",
      lastCleared: 0
    };
    this.ensureQueue();
    this.spawnNextPiece();

    return this.snapshot();
  }

  snapshot(): GameState {
    return cloneState(this.state);
  }

  togglePause(): GameState {
    if (this.state.status === "playing") {
      this.state = { ...this.state, status: "paused" };
    } else if (this.state.status === "paused") {
      this.state = { ...this.state, status: "playing" };
    }

    return this.snapshot();
  }

  moveLeft(): GameState {
    this.moveActive(-1, 0);

    return this.snapshot();
  }

  moveRight(): GameState {
    this.moveActive(1, 0);

    return this.snapshot();
  }

  softDrop(): GameState {
    if (this.state.status !== "playing" || this.state.active === null) {
      return this.snapshot();
    }

    const moved = this.moveActive(0, 1);

    if (moved) {
      this.state = { ...this.state, score: this.state.score + 1 };
    } else {
      this.lockActivePiece();
    }

    return this.snapshot();
  }

  hardDrop(): GameState {
    if (this.state.status !== "playing" || this.state.active === null) {
      return this.snapshot();
    }

    let distance = 0;
    let active = this.state.active;

    while (canPlace(this.state.board, { ...active, y: active.y + 1 })) {
      active = { ...active, y: active.y + 1 };
      distance += 1;
    }

    this.state = {
      ...this.state,
      active,
      score: this.state.score + distance * 2
    };
    this.lockActivePiece();

    return this.snapshot();
  }

  rotate(): GameState {
    if (this.state.status !== "playing" || this.state.active === null) {
      return this.snapshot();
    }

    if (this.state.active.type === "O") {
      return this.snapshot();
    }

    const active = this.state.active;
    const rotated = rotateMatrixClockwise(active.matrix);
    const kicks = [0, -1, 1, -2, 2];

    for (const offset of kicks) {
      const candidate: Piece = {
        ...active,
        matrix: rotated,
        x: active.x + offset,
        rotation: (active.rotation + 1) % 4
      };

      if (canPlace(this.state.board, candidate)) {
        this.state = { ...this.state, active: candidate };
        break;
      }
    }

    return this.snapshot();
  }

  tick(): GameState {
    if (this.state.status !== "playing" || this.state.active === null) {
      return this.snapshot();
    }

    if (!this.moveActive(0, 1)) {
      this.lockActivePiece();
    }

    return this.snapshot();
  }

  private moveActive(dx: number, dy: number): boolean {
    if (this.state.status !== "playing" || this.state.active === null) {
      return false;
    }

    const candidate = {
      ...this.state.active,
      x: this.state.active.x + dx,
      y: this.state.active.y + dy
    };

    if (!canPlace(this.state.board, candidate)) {
      return false;
    }

    this.state = { ...this.state, active: candidate };

    return true;
  }

  private lockActivePiece(): void {
    const active = this.state.active;

    if (active === null) {
      return;
    }

    const board = cloneBoard(this.state.board);
    let lockedAboveBoard = false;

    for (let row = 0; row < active.matrix.length; row += 1) {
      for (let col = 0; col < active.matrix[row].length; col += 1) {
        if (active.matrix[row][col] === 0) {
          continue;
        }

        const x = active.x + col;
        const y = active.y + row;

        if (y < 0) {
          lockedAboveBoard = true;
        } else if (y < BOARD_HEIGHT && x >= 0 && x < BOARD_WIDTH) {
          board[y][x] = active.type;
        }
      }
    }

    if (lockedAboveBoard) {
      this.state = { ...this.state, board, active: null, status: "over", lastCleared: 0 };
      return;
    }

    const clearedResult = clearCompleteLines(board);
    const cleared = clearedResult.cleared;
    const nextLines = this.state.lines + cleared;
    const nextLevel = Math.floor(nextLines / LEVEL_LINE_STEP);
    const lineScore = LINE_SCORES[cleared] * (this.state.level + 1);

    this.state = {
      ...this.state,
      board: clearedResult.board,
      active: null,
      score: this.state.score + lineScore,
      lines: nextLines,
      level: nextLevel,
      dropIntervalMs: getDropInterval(nextLines),
      lastCleared: cleared
    };
    this.spawnNextPiece();
  }

  private spawnNextPiece(): void {
    this.ensureQueue();

    const [next, ...queue] = this.state.queue;
    const active = createPiece(next);

    this.state = {
      ...this.state,
      active,
      queue
    };
    this.ensureQueue();

    if (!canPlace(this.state.board, active)) {
      this.state = { ...this.state, active: null, status: "over" };
    }
  }

  private ensureQueue(): void {
    let queue = this.state.queue;

    while (queue.length < PIECE_TYPES.length) {
      queue = [...queue, ...shuffleBag(this.random)];
    }

    if (queue !== this.state.queue) {
      this.state = { ...this.state, queue };
    }
  }
}
