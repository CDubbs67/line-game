document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('grid-container');
    const generateBtn = document.getElementById('generate-btn');
    const highlightBtn = document.getElementById('highlight-btn');

    const GRID_SIZE = 15;
    let blobCells = new Set(); 
    let isAnimating = false;

    function init() {
        generateNewBlob();
        
        generateBtn.addEventListener('click', () => {
            if (isAnimating) return;
            generateNewBlob();
        });

        highlightBtn.addEventListener('click', () => {
            if (isAnimating) return;
            startFillAnimation();
        });
    }

    function generateNewBlob() {
        gridContainer.innerHTML = '';
        blobCells = new Set();

        const cells = [];
        gridContainer.style.gridTemplateColumns = `repeat(${GRID_SIZE}, 30px)`;
        for (let y = 0; y < GRID_SIZE; y++) {
            for (let x = 0; x < GRID_SIZE; x++) {
                const cell = document.createElement('div');
                cell.classList.add('grid-cell');
                cell.dataset.x = x;
                cell.dataset.y = y;
                cell.style.visibility = 'hidden';
                gridContainer.appendChild(cell);
                cells.push(cell);
            }
        }

        let x = Math.floor(GRID_SIZE / 2);
        let y = Math.floor(GRID_SIZE / 2);
        const steps = 60; // Reduced for better Hamiltonian path probability

        for (let i = 0; i < steps; i++) {
            const key = `${x},${y}`;
            const cellIndex = y * GRID_SIZE + x;
            const cell = cells[cellIndex];
            
            if (cell && !blobCells.has(key)) {
                cell.classList.add('active');
                cell.style.visibility = 'visible';
                blobCells.add(key);
            }

            const dir = Math.floor(Math.random() * 4);
            if (dir === 0) x = Math.min(GRID_SIZE - 1, x + 1);
            else if (dir === 1) x = Math.max(0, x - 1);
            else if (dir === 2) y = Math.min(GRID_SIZE - 1, y + 1);
            else if (dir === 3) y = Math.max(0, y - 1);
        }

        const activeElements = document.querySelectorAll('.active');
        activeElements.forEach((el, index) => {
            el.style.opacity = '0';
            el.style.transform = 'scale(0.5)';
            setTimeout(() => {
                el.style.opacity = '1';
                el.style.transform = 'scale(1)';
            }, index * 8);
        });
    }

    async function startFillAnimation() {
        if (blobCells.size === 0) return;
        isAnimating = true;
        highlightBtn.disabled = true;

        let path = null;
        const uniqueKeys = Array.from(blobCells);
        // Shuffle keys so it doesn't always try the same order
        uniqueKeys.sort(() => Math.random() - 0.5);

        // Try to find a path from EVERY square
        for (let i = 0; i < uniqueKeys.length; i++) {
            const startKey = uniqueKeys[i];
            
            // Visual feedback: Light up the start candidate briefly
            resetCells();
            const [sx, sy] = startKey.split(',').map(Number);
            const startCell = document.querySelector(`.grid-cell[data-x="${sx}"][data-y="${sy}"]`);
            if (startCell) startCell.classList.add('lit');
            
            // We run the solver. Since it's synchronous, we'll wrap it to not block the UI completely, 
            // or just let it run if it's fast.
            path = findHamiltonianPath(startKey);
            
            if (path) break;

            // Optional: Pause briefly every few failures to show "searching"
            if (i % 5 === 0) {
                await new Promise(r => setTimeout(r, 50));
            }
        }

        if (path) {
            // Found it! Animate the successful path
            resetCells(); // Clear the "lit" candidate
            for (const key of path) {
                const [x, y] = key.split(',').map(Number);
                const cell = document.querySelector(`.grid-cell[data-x="${x}"][data-y="${y}"]`);
                if (cell) cell.classList.add('path-active');
                await new Promise(r => setTimeout(r, 40));
            }
        } else {
            // Truly impossible for this blob shape: Generate new blob and try again
            console.log("No Hamiltonian path exists for any start square. Regenerating...");
            generateNewBlob();
            setTimeout(() => startFillAnimation(), 800);
            return;
        }

        isAnimating = false;
        highlightBtn.disabled = false;
    }

    function resetCells() {
        const allCells = document.querySelectorAll('.grid-cell');
        allCells.forEach(c => {
            c.classList.remove('lit');
            c.classList.remove('path-active');
        });
    }

    function findHamiltonianPath(startKey) {
        const target = blobCells.size;
        const path = [startKey];
        const visited = new Set([startKey]);
        let backtracks = 0;
        const MAX_BACKTRACKS = 20000;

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

            // Heuristic: Warnsdorff's-like (prioritize neighbors with fewer unvisited neighbors)
            neighbors.sort((a, b) => {
                const countA = countUnvisitedNeighbors(a.x, a.y, visited);
                const countB = countUnvisitedNeighbors(b.x, b.y, visited);
                return countA - countB;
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

        if (solve(startKey)) return path;
        return null;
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
