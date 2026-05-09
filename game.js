const LEVELS = {
    easy:   { rows: 9,  cols: 9,  mines: 10 },
    medium: { rows: 16, cols: 16, mines: 40 },
    hard:   { rows: 16, cols: 30, mines: 99 },
};

let level = 'easy';
let board = [];       // 2D: { mine, revealed, flagged, adjacentMines }
let gameOver = false;
let firstClick = true;
let flagCount = 0;
let timerInterval = null;
let seconds = 0;

const boardEl = document.getElementById('board');
const minesEl = document.getElementById('mines-count');
const timerEl = document.getElementById('timer');
const restartBtn = document.getElementById('restart');
const messageEl = document.getElementById('message');

// ── Init ──────────────────────────────────────────────

function init() {
    const { rows, cols, mines } = LEVELS[level];
    board = Array.from({ length: rows }, () =>
        Array.from({ length: cols }, () => ({
            mine: false, revealed: false, flagged: false, adjacentMines: 0,
        }))
    );
    gameOver = false;
    firstClick = true;
    flagCount = 0;
    seconds = 0;
    clearInterval(timerInterval);
    timerInterval = null;
    updateMinesDisplay();
    timerEl.textContent = `时间: 0`;
    restartBtn.textContent = '😊';
    messageEl.textContent = '';
    messageEl.className = 'message';
    renderBoard();
}

function placeMines(safeRow, safeCol) {
    const { rows, cols, mines } = LEVELS[level];
    // Build safe zone (3x3 around first click)
    const safe = new Set();
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            const r = safeRow + dr, c = safeCol + dc;
            if (r >= 0 && r < rows && c >= 0 && c < cols) safe.add(r * cols + c);
        }
    }
    let placed = 0;
    while (placed < mines) {
        const r = Math.floor(Math.random() * rows);
        const c = Math.floor(Math.random() * cols);
        if (!board[r][c].mine && !safe.has(r * cols + c)) {
            board[r][c].mine = true;
            placed++;
        }
    }
    // Calculate adjacent mine counts
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (board[r][c].mine) continue;
            let count = 0;
            neighbors(r, c, (nr, nc) => { if (board[nr][nc].mine) count++; });
            board[r][c].adjacentMines = count;
        }
    }
}

function neighbors(r, c, fn) {
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < board.length && nc >= 0 && nc < board[0].length) {
                fn(nr, nc);
            }
        }
    }
}

// ── Render ────────────────────────────────────────────

function renderBoard() {
    const { rows, cols } = LEVELS[level];
    boardEl.style.gridTemplateColumns = `repeat(${cols}, 32px)`;
    boardEl.innerHTML = '';
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell hidden';
            cell.dataset.row = r;
            cell.dataset.col = c;
            cell.addEventListener('click', () => handleClick(r, c));
            cell.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                handleRightClick(r, c);
            });
            boardEl.appendChild(cell);
        }
    }
}

function getCellEl(r, c) {
    return boardEl.querySelector(`[data-row="${r}"][data-col="${c}"]`);
}

function updateCellDisplay(r, c) {
    const cell = board[r][c];
    const el = getCellEl(r, c);
    el.className = 'cell';
    el.textContent = '';
    el.removeAttribute('data-number');

    if (cell.revealed) {
        el.classList.add('revealed');
        if (cell.mine) {
            el.textContent = '💣';
        } else if (cell.adjacentMines > 0) {
            el.textContent = cell.adjacentMines;
            el.dataset.number = cell.adjacentMines;
        }
    } else if (cell.flagged) {
        el.classList.add('hidden', 'flagged');
        el.textContent = '🚩';
    } else {
        el.classList.add('hidden');
    }
}

// ── Game logic ────────────────────────────────────────

function handleClick(r, c) {
    if (gameOver || board[r][c].flagged || board[r][c].revealed) return;

    if (firstClick) {
        firstClick = false;
        placeMines(r, c);
        startTimer();
    }

    const cell = board[r][c];
    if (cell.mine) {
        cell.revealed = true;
        revealAllMines();
        endGame(false);
        return;
    }

    reveal(r, c);
    checkWin();
}

function handleRightClick(r, c) {
    if (gameOver || board[r][c].revealed) return;
    const cell = board[r][c];
    cell.flagged = !cell.flagged;
    flagCount += cell.flagged ? 1 : -1;
    updateMinesDisplay();
    updateCellDisplay(r, c);
}

function reveal(r, c) {
    const cell = board[r][c];
    if (cell.revealed || cell.flagged || cell.mine) return;
    cell.revealed = true;
    updateCellDisplay(r, c);
    if (cell.adjacentMines === 0) {
        neighbors(r, c, (nr, nc) => reveal(nr, nc));
    }
}

function revealAllMines() {
    for (let r = 0; r < board.length; r++) {
        for (let c = 0; c < board[0].length; c++) {
            if (board[r][c].mine) {
                board[r][c].revealed = true;
                updateCellDisplay(r, c);
                if (r === lastExplodedRow && c === lastExplodedCol) {
                    getCellEl(r, c).classList.add('mine-exploded');
                } else {
                    getCellEl(r, c).classList.add('mine-shown');
                }
            }
        }
    }
}

let lastExplodedRow = -1, lastExplodedCol = -1;

// Override handleClick to track exploded cell
const origHandleClick = handleClick;
handleClick = function (r, c) {
    if (gameOver || board[r][c].flagged || board[r][c].revealed) return;
    if (firstClick) {
        firstClick = false;
        placeMines(r, c);
        startTimer();
    }
    const cell = board[r][c];
    if (cell.mine) {
        lastExplodedRow = r;
        lastExplodedCol = c;
        cell.revealed = true;
        revealAllMines();
        endGame(false);
        return;
    }
    reveal(r, c);
    checkWin();
};

function checkWin() {
    const { rows, cols, mines } = LEVELS[level];
    let revealedCount = 0;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (board[r][c].revealed) revealedCount++;
        }
    }
    if (revealedCount === rows * cols - mines) {
        endGame(true);
    }
}

function endGame(won) {
    gameOver = true;
    clearInterval(timerInterval);
    restartBtn.textContent = won ? '😎' : '😵';
    messageEl.textContent = won ? `🎉 恭喜，你赢了！用时 ${seconds} 秒` : '💥 游戏结束！';
    messageEl.className = `message ${won ? 'win' : 'lose'}`;
}

// ── Timer & display ───────────────────────────────────

function startTimer() {
    timerInterval = setInterval(() => {
        seconds++;
        timerEl.textContent = `时间: ${seconds}`;
    }, 1000);
}

function updateMinesDisplay() {
    minesEl.textContent = `地雷: ${LEVELS[level].mines - flagCount}`;
}

// ── Events ────────────────────────────────────────────

restartBtn.addEventListener('click', init);

document.querySelectorAll('.difficulty button').forEach((btn) => {
    btn.addEventListener('click', () => {
        document.querySelector('.difficulty .active').classList.remove('active');
        btn.classList.add('active');
        level = btn.dataset.level;
        init();
    });
});

// Start
init();
