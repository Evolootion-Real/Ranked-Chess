const boardEl = document.getElementById("chessboard");
const statusEl = document.getElementById("game-status");
const eloChangeEl = document.getElementById("elo-change");
const moveHistoryEl = document.getElementById("move-history");
const playerEloEl = document.getElementById("player-elo");
const playerTierEl = document.getElementById("player-tier");
const opponentEloEl = document.getElementById("opponent-elo");
const opponentNameEl = document.getElementById("opponent-name");
const gameModeSelect = document.getElementById("game-mode");
const newGameBtn = document.getElementById("new-game-btn");

const game = new Chess();
let selectedSquare = null;
let legalMoves = [];
let matchFinished = false;

// Load saved Elo or default to 1200
let playerElo = parseInt(localStorage.getItem("rankedChessElo")) || 1200;
let opponentElo = 1200;

const PIECE_UNICODE = {
  wP: "♙", wR: "♖", wN: "♘", wB: "♗", wQ: "♕", wK: "♔",
  bP: "♟", bR: "♜", bN: "♞", bB: "♝", bQ: "♛", bK: "♚"
};

function getRankTier(elo) {
  if (elo < 800) return "Bronze";
  if (elo < 1100) return "Silver";
  if (elo < 1400) return "Gold";
  if (elo < 1700) return "Platinum";
  if (elo < 2000) return "Diamond";
  return "Grandmaster";
}

function updateRatingDisplay() {
  playerEloEl.textContent = `${playerElo} Elo`;
  playerTierEl.textContent = getRankTier(playerElo);
  opponentEloEl.textContent = `${opponentElo} Elo`;
}

// Standard Elo calculation formula (K-factor = 32)
function calculateNewElo(currentElo, oppElo, score) {
  const kFactor = 32;
  const expectedScore = 1 / (1 + Math.pow(10, (oppElo - currentElo) / 400));
  return Math.round(currentElo + kFactor * (score - expectedScore));
}

function renderBoard() {
  boardEl.innerHTML = "";
  const board = game.board();
  const files = ["a", "b", "c", "d", "e", "f", "g", "h"];

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const squareName = `${files[col]}${8 - row}`;
      const squareEl = document.createElement("div");
      const isLight = (row + col) % 2 === 0;

      squareEl.className = `square ${isLight ? "light" : "dark"}`;
      squareEl.dataset.square = squareName;

      if (selectedSquare === squareName) {
        squareEl.classList.add("selected");
      }

      if (legalMoves.includes(squareName)) {
        squareEl.classList.add("legal-move");
      }

      const piece = board[row][col];
      if (piece) {
        const key = `${piece.color}${piece.type.toUpperCase()}`;
        squareEl.textContent = PIECE_UNICODE[key];
      }

      squareEl.addEventListener("click", () => handleSquareClick(squareName));
      boardEl.appendChild(squareEl);
    }
  }
}

function handleSquareClick(square) {
  if (game.game_over() || matchFinished) return;

  // Prevent moving opponent's pieces in bot mode
  if (gameModeSelect.value === "bot" && game.turn() === "b") return;

  // If a legal target square is clicked, execute move
  if (selectedSquare && legalMoves.includes(square)) {
    const move = game.move({
      from: selectedSquare,
      to: square,
      promotion: "q" // Auto-promote to Queen for simplicity
    });

    if (move) {
      selectedSquare = null;
      legalMoves = [];
      updateGameState();

      // Trigger bot move if playing vs Bot
      if (gameModeSelect.value === "bot" && !game.game_over()) {
        setTimeout(makeBotMove, 350);
      }
      return;
    }
  }

  // Otherwise, select a piece belonging to the current turn
  const piece = game.get(square);
  if (piece && piece.color === game.turn()) {
    selectedSquare = square;
    const moves = game.moves({ square, verbose: true });
    legalMoves = moves.map((m) => m.to);
  } else {
    selectedSquare = null;
    legalMoves = [];
  }

  renderBoard();
}

function makeBotMove() {
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return;

  // Prioritize captures if available, otherwise pick a random move
  const captures = moves.filter((m) => m.captured);
  const chosenMove =
    captures.length > 0
      ? captures[Math.floor(Math.random() * captures.length)]
      : moves[Math.floor(Math.random() * moves.length)];

  game.move(chosenMove);
  updateGameState();
}

function updateGameState() {
  renderBoard();
  updateMoveHistory();

  if (game.in_checkmate()) {
    const winner = game.turn() === "w" ? "Black" : "White";
    statusEl.textContent = `Checkmate! ${winner} wins.`;
    handleMatchEnd(winner === "White" ? 1 : 0);
  } else if (game.in_draw() || game.in_stalemate() || game.in_threefold_repetition()) {
    statusEl.textContent = "Match ended in a draw.";
    handleMatchEnd(0.5);
  } else {
    const turnText = game.turn() === "w" ? "White" : "Black";
    const checkText = game.in_check() ? " (Check!)" : "";
    statusEl.textContent = `${turnText} to move${checkText}`;
  }
}

function handleMatchEnd(playerScore) {
  if (matchFinished || gameModeSelect.value !== "bot") return;
  matchFinished = true;

  const oldElo = playerElo;
  playerElo = calculateNewElo(playerElo, opponentElo, playerScore);
  localStorage.setItem("rankedChessElo", playerElo);

  const diff = playerElo - oldElo;
  const sign = diff >= 0 ? "+" : "";
  eloChangeEl.textContent = `Rating Change: ${sign}${diff} Elo`;
  eloChangeEl.style.color = diff >= 0 ? "#81b64c" : "#e05252";

  updateRatingDisplay();
}

function updateMoveHistory() {
  const history = game.history();
  moveHistoryEl.innerHTML = "";
  for (let i = 0; i < history.length; i += 2) {
    const li = document.createElement("li");
    const whiteMove = history[i];
    const blackMove = history[i + 1] ? history[i + 1] : "";
    li.textContent = `${whiteMove}   ${blackMove}`;
    moveHistoryEl.appendChild(li);
  }
  moveHistoryEl.scrollTop = moveHistoryEl.scrollHeight;
}

function resetGame() {
  game.reset();
  selectedSquare = null;
  legalMoves = [];
  matchFinished = false;
  eloChangeEl.textContent = "";

  if (gameModeSelect.value === "bot") {
    opponentNameEl.textContent = "Bot Opponent";
    opponentElo = playerElo; // Matchmake near player's rating
  } else {
    opponentNameEl.textContent = "Player 2 (Black)";
  }

  updateRatingDisplay();
  updateGameState();
}

newGameBtn.addEventListener("click", resetGame);
gameModeSelect.addEventListener("change", resetGame);

// Initialize
resetGame();
