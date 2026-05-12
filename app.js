document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');
    const resetBtn = document.getElementById('reset-btn');
    const newGameBtn = document.getElementById('new-game-btn');
    const loader = document.getElementById('loading-overlay');
    const statusMsg = document.getElementById('status-msg');
    const coinCountDisplay = document.getElementById('coin-count');
    const shopBtn = document.getElementById('shop-btn');
    const shopModal = document.getElementById('shop-modal');
    const closeShopBtn = document.getElementById('close-shop');
    const shopGrid = document.querySelector('.shop-grid');

    const GRID_SIZE = 15;
    let blobCells = new Set();
    let startKey = null;
    let playerPath = []; 
    let solutionExists = false;
    let isGameOver = false;

    // Game State & Persistence
    let state = JSON.parse(localStorage.getItem('shapeGridState')) || {
        coins: 0,
        unlockedSkins: [0], // Index 0 is default
        activeSkinIndex: 0
    };

    const skins = [
        { name: 'Classic Cyan', color: '#00f2ff', emoji: '', price: 0 },
        { name: 'Neon Pink', color: '#ff00ff', emoji: '', price: 30 },
        { name: 'Emerald', color: '#00ff88', emoji: '', price: 30 },
        { name: 'Gold', color: '#ffd700', emoji: '', price: 50 },
        { name: 'Cat Mode', color: '#ffcc00', emoji: '"🐱"', price: 100 },
        { name: 'Star Power', color: '#ffffff', emoji: '"⭐"', price: 100 },
        { name: 'Alien', color: '#00ff00', emoji: '"👽"', price: 150 },
        { name: 'Fire', color: '#ff4400', emoji: '"🔥"', price: 200 }
    ];

    function saveState() {
        localStorage.setItem('shapeGridState', JSON.stringify(state));
        updateStatsUI();
    }

    function updateStatsUI() {
        coinCountDisplay.textContent = state.coins;
        const activeSkin = skins[state.activeSkinIndex];
        document.documentElement.style.setProperty('--skin-color', activeSkin.color);
        document.documentElement.style.setProperty('--skin-emoji', activeSkin.emoji);
    }

    function init() {
        updateStatsUI();
        startNewGame();
        
        newGameBtn.addEventListener('click', startNewGame);
        resetBtn.addEventListener('click', resetLevel);

        // Shop Events
        shopBtn.addEventListener('click', () => {
            renderShop();
            shopModal.classList.add('active');
        });
        closeShopBtn.addEventListener('click', () => shopModal.classList.remove('active'));

        // Interaction logic
        gridContainer.addEventListener('pointerdown', (e) => {
            const cell = e.target.closest('.grid-cell.active');
            if (cell) {
                cell.setPointerCapture(e.pointerId);
                handleInput(cell.dataset.x, cell.dataset.y);
            }
        });

        gridContainer.addEventListener('pointermove', (e) => {
            if (e.buttons === 1) {
                const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest('.grid-cell.active');
                if (cell) handleInput(cell.dataset.x, cell.dataset.y);
            }
        });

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
        isRewardClaimed = false; // Reset reward flag for new puzzle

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
        statusMsg.textContent = 'Fill the grid to earn 10 coins!';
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

        if (playerPath.length === 0) {
            if (key === startKey) addToPath(key);
            return;
        }

        const lastKey = playerPath[playerPath.length - 1];
        if (key === lastKey) return;

        if (playerPath.length > 1 && key === playerPath[playerPath.length - 2]) {
            removeFromPath();
            return;
        }

        const [lx, ly] = lastKey.split(',').map(Number);
        const curX = parseInt(x);
        const curY = parseInt(y);
        const isNeighbor = Math.abs(lx - curX) + Math.abs(ly - curY) === 1;

        if (isNeighbor && !playerPath.includes(key)) {
            addToPath(key);
        }
    }

    function addToPath(key) {
        const lastKey = playerPath[playerPath.length - 1];
        playerPath.push(key);
        const cell = gridContainer.querySelector(`.grid-cell[data-x="${key.split(',')[0]}"][data-y="${key.split(',')[1]}"]`);
        
        if (cell) {
            gridContainer.querySelectorAll('.player-head').forEach(c => c.classList.remove('player-head'));
            cell.classList.add('player-active', 'player-head');

            if (lastKey) {
                const [lx, ly] = lastKey.split(',').map(Number);
                const [cx, cy] = key.split(',').map(Number);
                const prevCell = gridContainer.querySelector(`.grid-cell[data-x="${lx}"][data-y="${ly}"]`);
                if (prevCell) {
                    if (cx > lx) { prevCell.classList.add('line-r'); cell.classList.add('line-l'); }
                    else if (cx < lx) { prevCell.classList.add('line-l'); cell.classList.add('line-r'); }
                    else if (cy > ly) { prevCell.classList.add('line-b'); cell.classList.add('line-t'); }
                    else if (cy < ly) { prevCell.classList.add('line-t'); cell.classList.add('line-b'); }
                }
            }
        }
        checkWin();
    }

    function removeFromPath() {
        if (playerPath.length <= 1) return;
        const removedKey = playerPath.pop();
        const lastKey = playerPath[playerPath.length - 1];
        const cell = gridContainer.querySelector(`.grid-cell[data-x="${removedKey.split(',')[0]}"][data-y="${removedKey.split(',')[1]}"]`);
        if (cell) cell.classList.remove('player-active', 'player-head', 'line-l', 'line-r', 'line-t', 'line-b');

        if (lastKey) {
            const lastCell = gridContainer.querySelector(`.grid-cell[data-x="${lastKey.split(',')[0]}"][data-y="${lastKey.split(',')[1]}"]`);
            if (lastCell) {
                lastCell.classList.add('player-head');
                lastCell.classList.remove('line-l', 'line-r', 'line-t', 'line-b');
                if (playerPath.length > 1) {
                    const [ppx, ppy] = playerPath[playerPath.length - 2].split(',').map(Number);
                    const [lx, ly] = lastKey.split(',').map(Number);
                    if (lx > ppx) lastCell.classList.add('line-l');
                    else if (lx < ppx) lastCell.classList.add('line-r');
                    else if (ly > ppy) lastCell.classList.add('line-t');
                    else if (ly < ppy) lastCell.classList.add('line-b');
                }
            }
        }
    }

    function checkWin() {
        if (playerPath.length === blobCells.size) {
            isGameOver = true;
            
            // Only award coins if not already claimed for this scramble
            if (!isRewardClaimed) {
                state.coins += 10;
                isRewardClaimed = true;
                saveState();
                statusMsg.textContent = 'Puzzle Solved! +10 💰';
                statusMsg.style.color = '#ffd700';
            } else {
                statusMsg.textContent = 'Level Complete! ✨';
                statusMsg.style.color = '#00f2ff';
            }
            
            gridContainer.querySelectorAll('.player-active').forEach((el, i) => {
                setTimeout(() => {
                    el.style.filter = 'brightness(2)';
                    setTimeout(() => el.style.filter = '', 300);
                }, i * 5);
            });
        }
    }

    function renderShop() {
        shopGrid.innerHTML = '';
        skins.forEach((skin, index) => {
            const isOwned = state.unlockedSkins.includes(index);
            const isActive = state.activeSkinIndex === index;
            
            const item = document.createElement('div');
            item.className = `shop-item ${isOwned ? 'owned' : ''} ${isActive ? 'active-skin' : ''}`;
            
            item.innerHTML = `
                <div class="item-preview" style="background: ${skin.color}">
                    ${skin.emoji ? skin.emoji.replace(/"/g, '') : ''}
                </div>
                <span class="item-name">${skin.name}</span>
                <span class="item-price">${isOwned ? (isActive ? 'Active' : 'Owned') : skin.price + ' 💰'}</span>
            `;

            item.onclick = () => {
                if (isOwned) {
                    state.activeSkinIndex = index;
                    saveState();
                    renderShop();
                } else if (state.coins >= skin.price) {
                    state.coins -= skin.price;
                    state.unlockedSkins.push(index);
                    state.activeSkinIndex = index;
                    saveState();
                    renderShop();
                } else {
                    alert('Not enough coins!');
                }
            };

            shopGrid.appendChild(item);
        });
    }

    function resetLevel() {
        playerPath = [];
        isGameOver = false;
        gridContainer.querySelectorAll('.grid-cell').forEach(c => {
            c.classList.remove('player-active', 'player-head', 'line-l', 'line-r', 'line-t', 'line-b');
        });
        statusMsg.textContent = 'Draw a path from S to fill the grid!';
        statusMsg.style.color = 'var(--accent-primary)';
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
                {k: `${x+1},${y}`, x: x+1, y: y}, {k: `${x-1},${y}`, x: x-1, y: y},
                {k: `${x},${y+1}`, x: x, y: y+1}, {k: `${x},${y-1}`, x: x, y: y-1}
            ].filter(n => blobCells.has(n.k) && !visited.has(n.k));

            neighbors.sort((a, b) => countUnvisitedNeighbors(a.x, a.y, visited) - countUnvisitedNeighbors(b.x, b.y, visited));

            for (const next of neighbors) {
                visited.add(next.k); path.push(next.k);
                if (solve(next.k)) return true;
                path.pop(); visited.delete(next.k); backtracks++;
            }
            return false;
        }
        return solve(startKey) ? path : null;
    }

    function countUnvisitedNeighbors(x, y, visited) {
        let count = 0;
        const potential = [`${x+1},${y}`, `${x-1},${y}`, `${x},${y+1}`, `${x},${y-1}`];
        for (const k of potential) if (blobCells.has(k) && !visited.has(k)) count++;
        return count;
    }

    init();
});
