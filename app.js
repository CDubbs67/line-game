document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');
    const resetBtn = document.getElementById('reset-btn');
    const newGameBtn = document.getElementById('new-game-btn');
    const loader = document.getElementById('loading-overlay');
    const statusMsg = document.getElementById('status-msg');

    const GRID_SIZE = 15;
    let blobCells = new Set();
    let startKey = null;
    let playerPath = []; 
    let solutionExists = false;
    let isGameOver = false;

    function init() {
        startNewGame();
        
        newGameBtn.addEventListener('click', startNewGame);
        resetBtn.addEventListener('click', resetLevel);

        // Interaction logic using pointer events for consistency
        gridContainer.addEventListener('pointerdown', (e) => {
            const cell = e.target.closest('.grid-cell.active');
            if (cell) {
                cell.setPointerCapture(e.pointerId);
                handleInput(cell.dataset.x, cell.dataset.y);
            }
        });

        gridContainer.addEventListener('pointermove', (e) => {
            if (e.buttons === 1) { // Mouse down or touch drag
                const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest('.grid-cell.active');
                if (cell) handleInput(cell.dataset.x, cell.dataset.y);
            }
        });

        // Prevent context menu to allow smooth dragging on mobile
        gridContainer.addEventListener('contextmenu', e => e.preventDefault());
    }

    async function startNewGame() {
        loader.classList.remove('hidden');
        statusMsg.textContent = 'Generating Level...';
        statusMsg.style.color = 'var(--text-dim)';
        
        await new Promise(r => setTimeout(r, 50));

        blobCells = new Set();
        playerPath = [];
        solutionExists = false;
        isGameOver = false;

        while (!solutionExists) {
            generateBlobData();
            const uniqueKeys = Array.from(blobCells);
            uniqueKeys.sort(() => Math.random() - 0.5);

            for (const key of uniqueKeys) {
                const path = findHamiltonianPath(key);
                if (path) {
                    startKey = key;
                    solutionExists = true;
                    break;
                }
            }
            if (!solutionExists) {
                await new Promise(r => setTimeout(r, 10));
            }
        }

        renderGrid();
        loader.classList.add('hidden');
        statusMsg.textContent = 'Draw a path from S to fill the grid!';
    }

    function generateBlobData() {
        blobCells = new Set();
        let x = Math.floor(GRID_SIZE / 2);
        let y = Math.floor(GRID_SIZE / 2);
        const steps = 45 + Math.floor(Math.random() * 20);

        for (let i = 0; i < steps; i++) {
            blobCells.add(`${x},${y}`);
            const dir = Math.floor(Math.random() * 4);
            if (dir === 0) x = Math.min(GRID_SIZE - 1, x + 1);
            else if (dir === 1) x = Math.max(0, x - 1);
            else if (dir === 2) y = Math.min(GRID_SIZE - 1, y + 1);
            else if (dir === 3) y = Math.max(0, y - 1);
        }
    }

    function renderGrid() {
        gridContainer.innerHTML = '';
        gridContainer.style.gridTemplateColumns = `repeat(${GRID_SIZE}, 30px)`;

        for (let y = 0; y < GRID_SIZE; y++) {
            for (let x = 0; x < GRID_SIZE; x++) {
                const key = `${x},${y}`;
                const cell = document.createElement('div');
                cell.classList.add('grid-cell');
                cell.dataset.x = x;
                cell.dataset.y = y;
                
                if (blobCells.has(key)) {
                    cell.classList.add('active');
                    if (key === startKey) cell.classList.add('start-square');
                } else {
                    cell.style.visibility = 'hidden';
                }
                gridContainer.appendChild(cell);
            }
        }
    }

    function handleInput(x, y) {
        if (isGameOver) return;
        
        const key = `${x},${y}`;
        if (!blobCells.has(key)) return;

        // Start point logic
        if (playerPath.length === 0) {
            if (key === startKey) {
                addToPath(key);
            }
            return;
        }

        const lastKey = playerPath[playerPath.length - 1];
        if (key === lastKey) return;

        // Undo logic
        if (playerPath.length > 1 && key === playerPath[playerPath.length - 2]) {
            removeFromPath();
            return;
        }

        // Adjacency and overlap check
        const [lx, ly] = lastKey.split(',').map(Number);
        const curX = parseInt(x);
        const curY = parseInt(y);
        const isNeighbor = Math.abs(lx - curX) + Math.abs(ly - curY) === 1;

        if (isNeighbor && !playerPath.includes(key)) {
            addToPath(key);
        }
    }

    function addToPath(key) {
        playerPath.push(key);
        const cell = gridContainer.querySelector(`.grid-cell[data-x="${key.split(',')[0]}"][data-y="${key.split(',')[1]}"]`);
        
        if (cell) {
            gridContainer.querySelectorAll('.player-head').forEach(c => c.classList.remove('player-head'));
            cell.classList.add('player-active', 'player-head');
        }

        checkWin();
    }

    function removeFromPath() {
        const removedKey = playerPath.pop();
        const cell = gridContainer.querySelector(`.grid-cell[data-x="${removedKey.split(',')[0]}"][data-y="${removedKey.split(',')[1]}"]`);
        if (cell) {
            cell.classList.remove('player-active', 'player-head');
        }

        if (playerPath.length > 0) {
            const lastKey = playerPath[playerPath.length - 1];
            const lastCell = gridContainer.querySelector(`.grid-cell[data-x="${lastKey.split(',')[0]}"][data-y="${lastKey.split(',')[1]}"]`);
            if (lastCell) lastCell.classList.add('player-head');
        }
    }

    function resetLevel() {
        playerPath = [];
        isGameOver = false;
        gridContainer.querySelectorAll('.grid-cell').forEach(c => {
            c.classList.remove('player-active', 'player-head');
        });
        statusMsg.textContent = 'Draw a path from S to fill the grid!';
        statusMsg.style.color = 'var(--accent-primary)';
    }

    function checkWin() {
        if (playerPath.length === blobCells.size) {
            isGameOver = true;
            statusMsg.textContent = 'Level Complete! ✨';
            statusMsg.style.color = '#00f2ff';
            
            // Subtle win animation
            gridContainer.querySelectorAll('.player-active').forEach((el, i) => {
                setTimeout(() => {
                    el.style.filter = 'brightness(1.5)';
                    setTimeout(() => el.style.filter = '', 200);
                }, i * 10);
            });
        }
    }

    function findHamiltonianPath(startKey) {
        const target = blobCells.size;
        const path = [startKey];
        const visited = new Set([startKey]);
        let backtracks = 0;
        const MAX_BACKTRACKS = 8000;

        function solve(currKey) {
            if (path.length === target) return true;
            if (backtracks > MAX_BACKTRACKS) return false;

            const [x, y] = currKey.split(',').map(Number);
            const neighbors = [
                {k: `${x+1},${y}`, x: x+1, y: y},
                {k: `${x-1},${y}`, x: x-1, y: y},
                {k: `${x},${y+1}`, x: x, y: y+1},
                {k: `${x},${y-1}`, x: x, y: y-1}
            ].filter(n => blobCells.has(n.k) && !visited.has(n.k));

            neighbors.sort((a, b) => {
                return countUnvisitedNeighbors(a.x, a.y, visited) - countUnvisitedNeighbors(b.x, b.y, visited);
            });

            for (const next of neighbors) {
                visited.add(next.k);
                path.push(next.k);
                if (solve(next.k)) return true;
                path.pop();
                visited.delete(next.k);
                backtracks++;
            }
            return false;
        }
        return solve(startKey) ? path : null;
    }

    function countUnvisitedNeighbors(x, y, visited) {
        let count = 0;
        const potential = [`${x+1},${y}`, `${x-1},${y}`, `${x},${y+1}`, `${x},${y-1}`];
        for (const k of potential) {
            if (blobCells.has(k) && !visited.has(k)) count++;
        }
        return count;
    }

    init();
});
