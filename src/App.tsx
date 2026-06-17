import { useEffect, useRef, useState } from "react";
import { GameState, TetrisEngine } from "./game/tetris";
import { readHighScore, saveHighScore } from "./game/storage";
import { TetrisScene } from "./scene/TetrisScene";

type AppScene = "menu" | "game";

interface GameScreenProps {
  highScore: number;
  onHighScoreChange: (score: number) => void;
  onMenu: () => void;
}

function App() {
  const [scene, setScene] = useState<AppScene>("menu");
  const [highScore, setHighScore] = useState(() => readHighScore());
  const [recordVisible, setRecordVisible] = useState(false);

  if (scene === "game") {
    return (
      <GameScreen
        highScore={highScore}
        onHighScoreChange={setHighScore}
        onMenu={() => {
          setScene("menu");
          setRecordVisible(false);
        }}
      />
    );
  }

  return (
    <main className="menu-screen">
      <div className="menu-stage" aria-hidden="true">
        <div className="menu-column menu-column-left" />
        <div className="menu-column menu-column-right" />
        <div className="menu-piece menu-piece-i" />
        <div className="menu-piece menu-piece-t" />
        <div className="menu-piece menu-piece-l" />
      </div>
      <section className="menu-panel" aria-label="Главное меню">
        <h1>3D Tetris</h1>
        <div className="menu-actions">
          <button className="primary-button" type="button" onClick={() => setScene("game")}>
            Начать
          </button>
          <button className="secondary-button" type="button" onClick={() => setRecordVisible((value) => !value)}>
            Посмотреть рекорд
          </button>
        </div>
        {recordVisible && (
          <div className="record-panel" role="status">
            Рекорд: {highScore}
          </div>
        )}
      </section>
    </main>
  );
}

function GameScreen({ highScore, onHighScoreChange, onMenu }: GameScreenProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TetrisScene | null>(null);
  const engineRef = useRef<TetrisEngine | null>(null);
  const highScoreSavedRef = useRef(false);

  if (engineRef.current === null) {
    const engine = new TetrisEngine();
    engine.start();
    engineRef.current = engine;
  }

  const [state, setState] = useState<GameState>(() => engineRef.current!.snapshot());

  useEffect(() => {
    if (containerRef.current === null) {
      return;
    }

    const scene = new TetrisScene(containerRef.current);
    sceneRef.current = scene;
    scene.update(state);

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.update(state);
  }, [state]);

  useEffect(() => {
    if (state.status !== "playing") {
      return;
    }

    const timer = window.setInterval(() => {
      setState(engineRef.current!.tick());
    }, state.dropIntervalMs);

    return () => window.clearInterval(timer);
  }, [state.status, state.dropIntervalMs]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const engine = engineRef.current;

      if (engine === null) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        onMenu();
        return;
      }

      if (event.key.toLowerCase() === "p") {
        event.preventDefault();
        setState(engine.togglePause());
        return;
      }

      if (state.status !== "playing") {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setState(engine.moveLeft());
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setState(engine.moveRight());
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setState(engine.softDrop());
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setState(engine.rotate());
      } else if (event.code === "Space") {
        event.preventDefault();
        setState(engine.hardDrop());
      }
    };

    window.addEventListener("keydown", handler);

    return () => window.removeEventListener("keydown", handler);
  }, [onMenu, state.status]);

  useEffect(() => {
    if (state.status === "over" && !highScoreSavedRef.current) {
      highScoreSavedRef.current = true;
      onHighScoreChange(saveHighScore(state.score));
    }

    if (state.status !== "over") {
      highScoreSavedRef.current = false;
    }
  }, [onHighScoreChange, state.score, state.status]);

  const paused = state.status === "paused";
  const over = state.status === "over";

  return (
    <main className="game-screen">
      <div ref={containerRef} className="scene-host" />
      <section className="hud" aria-label="Игровые показатели">
        <div>
          <span>Счет</span>
          <strong>{state.score}</strong>
        </div>
        <div>
          <span>Линии</span>
          <strong>{state.lines}</strong>
        </div>
        <div>
          <span>Уровень</span>
          <strong>{state.level + 1}</strong>
        </div>
        <div>
          <span>Рекорд</span>
          <strong>{Math.max(highScore, state.score)}</strong>
        </div>
      </section>
      <div className="game-actions">
        <button type="button" onClick={() => setState(engineRef.current!.togglePause())}>
          {paused ? "Продолжить" : "Пауза"}
        </button>
        <button type="button" onClick={onMenu}>
          Меню
        </button>
      </div>
      {(paused || over) && (
        <section className="state-panel" role="status">
          <h2>{over ? "Игра окончена" : "Пауза"}</h2>
          <div className="state-actions">
            {over ? (
              <button
                type="button"
                onClick={() => {
                  const engine = new TetrisEngine();
                  engine.start();
                  engineRef.current = engine;
                  setState(engine.snapshot());
                }}
              >
                Начать заново
              </button>
            ) : (
              <button type="button" onClick={() => setState(engineRef.current!.togglePause())}>
                Продолжить
              </button>
            )}
            <button type="button" onClick={onMenu}>
              Меню
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

export default App;
