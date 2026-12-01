const homeScreen = document.getElementById("home-screen");
const gameScreen = document.getElementById("game-screen");

const playBotBtn = document.getElementById("play-bot-btn");
const playPvpBtn = document.getElementById("play-pvp-btn");
const backHomeBtn = document.getElementById("back-home-btn");
const authBtn = document.getElementById("auth-btn");
const usernameDisplay = document.getElementById("username-display");
const myNameDisplay = document.getElementById("my-name-display");
const themeSelect = document.getElementById("theme-select");

const boardEl = document.getElementById("chessboard");
const statusEl = document.getElementById("game-status");
const eloChangeEl = document.getElementById("elo-change");
const moveHistoryEl = document.getElementById("move-history");
const playerEloEl = document.getElementById("player-elo");
const playerTierEl = document.getElementById("player-tier");
const opponentEloEl = document.getElementById("opponent-elo");
const opponentNameEl = document.getElementById("opponent-name");
const newGameBtn = document.getElementById("new-game-btn");

const game = new Chess();
let selectedSquare = null;
let legalMoves = [];
let matchFinished = false;
let currentGameMode = "bot"; // "bot" or "local"

let playerElo = parseInt(localStorage.getItem("rankedChessElo")) || 1200;
let opponentElo = 1200;
let username = localStorage.getItem("rankedChessUser") || "Guest Player";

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

function updateUI() {
  playerEloEl.textContent = `${playerElo} Elo`;
  playerTierEl.textContent = getRankTier(playerElo);
  opponentEloEl.textContent = `${opponentElo} Elo`;
  
  usernameDisplay.textContent = username;
  myNameDisplay.textContent = `${username} (${game.turn() === 'w' ? 'White' : 'Black'})`;
  authBtn.textContent = username === "Guest Player" ? "Sign In" : "Sign Out";
}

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

      if (selectedSquare === squareName) squareEl.classList.add("selected");
      if (legalMoves.includes(squareName)) squareEl.classList.add("legal-move");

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

  if (currentGameMode === "bot" && game.turn() === "b") return;

  if (selectedSquare && legalMoves.includes(square)) {
    const move = game.move({
      from: selectedSquare,
      to: square,
      promotion: "q"
    });

    if (move) {
      selectedSquare = null;
      legalMoves = [];
      updateGameState();

      if (currentGameMode === "bot" && !game.game_over()) {
        setTimeout(makeBotMove, 350);
      }
      return;
    }
  }

  const piece = game.get(square);
  if (piece && piece.color === game.turn()) {
    selectedSquare = square;
    legalMoves = game.moves({ square, verbose: true }).map((m) => m.to);
  } else {
    selectedSquare = null;
    legalMoves = [];
  }

  renderBoard();
}

function makeBotMove() {
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return;

  const captures = moves.filter((m) => m.captured);
  const chosenMove = captures.length > 0
    ? captures[Math.floor(Math.random() * captures.length)]
    : moves[Math.floor(Math.random() * moves.length)];

  game.move(chosenMove);
  updateGameState();
}

function updateGameState() {
  renderBoard();
  updateMoveHistory();
  updateUI();

  if (game.in_checkmate()) {
    const winner = game.turn() === "w" ? "Black" : "White";
    statusEl.textContent = `Checkmate! ${winner} wins.`;
    if (currentGameMode === "bot") {
      handleMatchEnd(winner === "White" ? 1 : 0);
    }
  } else if (game.in_draw() || game.in_stalemate()) {
    statusEl.textContent = "Match ended in a draw.";
    if (currentGameMode === "bot") handleMatchEnd(0.5);
  } else {
    const turnText = game.turn() === "w" ? "White" : "Black";
    statusEl.textContent = `${turnText} to move${game.in_check() ? " (Check!)" : ""}`;
  }
}

function handleMatchEnd(playerScore) {
  if (matchFinished) return;
  matchFinished = true;

  const oldElo = playerElo;
  playerElo = calculateNewElo(playerElo, opponentElo, playerScore);
  localStorage.setItem("rankedChessElo", playerElo);

  const diff = playerElo - oldElo;
  eloChangeEl.textContent = `Rating Change: ${diff >= 0 ? "+" : ""}${diff} Elo`;
  eloChangeEl.style.color = diff >= 0 ? "#81b64c" : "#e05252";
  updateUI();
}

function updateMoveHistory() {
  const history = game.history();
  moveHistoryEl.innerHTML = "";
  for (let i = 0; i < history.length; i += 2) {
    const li = document.createElement("li");
    li.textContent = `${history[i]}   ${history[i + 1] || ""}`;
    moveHistoryEl.appendChild(li);
  }
  moveHistoryEl.scrollTop = moveHistoryEl.scrollHeight;
}

function startMatch(mode) {
  currentGameMode = mode;
  game.reset();
  selectedSquare = null;
  legalMoves = [];
  matchFinished = false;
  eloChangeEl.textContent = "";

  if (mode === "bot") {
    opponentNameEl.textContent = "Bot Opponent";
    opponentElo = playerElo;
  } else {
    opponentNameEl.textContent = "Player 2 (Black)";
    opponentElo = playerElo;
  }

  homeScreen.classList.remove("active");
  gameScreen.classList.add("active");
  updateGameState();
}

// Navigation & Auth Listeners
playBotBtn.addEventListener("click", () => startMatch("bot"));
playPvpBtn.addEventListener("click", () => startMatch("local"));
backHomeBtn.addEventListener("click", () => {
  gameScreen.classList.remove("active");
  homeScreen.classList.add("active");
  updateUI();
});
newGameBtn.addEventListener("click", () => startMatch(currentGameMode));

authBtn.addEventListener("click", () => {
  if (username === "Guest Player") {
    const name = prompt("Enter your username:");
    if (name) {
      username = name;
      localStorage.setItem("rankedChessUser", username);
    }
  } else {
    username = "Guest Player";
    localStorage.removeItem("rankedChessUser");
  }
  updateUI();
});

themeSelect.addEventListener("change", (e) => {
  document.documentElement.setAttribute("data-theme", e.target.value);
});

updateUI();
