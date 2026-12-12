const typeSelect = document.getElementById('type-select');
const quantityInput = document.getElementById('quantity-input');
const cdInput = document.getElementById('cd-input');
const resultsContainer = document.getElementById('results-container');
const critInput = document.getElementById('crit-input');

const STATS_CHUNK_SIZE = 50000; //Number of rolls each time
const RENDER_BATCH_SIZE = 5000; //Number of rolls displayed at a time

let currentRollId = 0;
let currentObserver = null;

function createSeededRandom(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function* rollsGen(seed, quantity, type) {
    const rand = createSeededRandom(seed);
    for (let i = 0; i < quantity; i++) {
        yield Math.floor(rand() * type) + 1;
    }
}

// Rolls whatever
function roll() {
    const type = typeSelect.value;
    const quantity = quantityInput.value;
    const cd = Number(cdInput.value);

    if (!type || !quantity || quantity <= 0) return;

    const rollId = ++currentRollId;
    if (currentObserver) {
        currentObserver.disconnect();
        currentObserver = null;
    }

    console.log(`Throwing: d${type} times: ${quantity} cd: ${cd}`);

    //Seed for generating the same displayed rolls as statistics
    const seed = Math.floor(Math.random() * 0xFFFFFFFF);

    resultsContainer.innerHTML = `
        <hr>
        <div id="stats-box">Calculating... (0 / ${quantity})</div>
        <hr>
        Rolls:
    `;

    const statsBox = document.getElementById('stats-box');
    const rollsP = document.createElement('p');
    rollsP.className = "rolls";
    resultsContainer.appendChild(rollsP);

    const renderGen = rollsGen(seed, quantity, type);
    renderRolls(renderGen, rollsP, type, quantity, rollId);

    const statsGen = rollsGen(seed, quantity, type);
    computeStats(statsGen, statsBox, quantity, type, cd, rollId);
}

function computeStats(generator, statsBox, quantity, type, cd, rollId) {
    let processed = 0;
    let successCount = 0;

    function processChunk() {
        if (rollId !== currentRollId) return;

        let count = 0;
        while (count < STATS_CHUNK_SIZE) {
            const { value, done } = generator.next();
            if (done) break;
            if (value >= cd || (value == type && critInput.checked)) {
                successCount++;
            }
            processed++;
            count++;
        }

        const successPerc = (successCount / processed) * 100;
        const failCount = processed - successCount;
        const failPerc = 100 - successPerc;

        if (processed < quantity) {
            statsBox.innerHTML = `
                Statistics (calculating ${processed}/${quantity}...): <br>
                Successes: ${successCount} - Success percentage: ${successPerc.toFixed(2)}% <br>
                Failures: ${failCount} - Failure percentage: ${failPerc.toFixed(2)}%
            `;
            requestAnimationFrame(processChunk);
        } else {
            statsBox.innerHTML = `
                Statistics: <br>
                Successes: ${successCount} - Success percentage: ${successPerc}% <br>
                Failures: ${failCount} - Failure percentage: ${failPerc}%
            `;
            console.log(`Successes: ${successCount} [${successPerc}%]`);
        }
    }

    requestAnimationFrame(processChunk);
}

// Render only a few rolls at a time
function renderRolls(generator, rollsP, type, quantity, rollId) {
    let rendered = 0;

    const loadMoreBtn = document.createElement('button');
    loadMoreBtn.type = 'button';
    resultsContainer.appendChild(loadMoreBtn);

    function renderNextBatch() {
        if (rollId !== currentRollId || rendered >= quantity) return;

        const fragment = document.createDocumentFragment();
        let count = 0;

        while (count < RENDER_BATCH_SIZE) {
            const { value, done } = generator.next();
            if (done) break;

            rendered++;
            const separator = rendered < quantity ? ", " : "";

            if (value == type && critInput.checked) {
                const span = document.createElement('span');
                span.className = 'green';
                span.textContent = value;
                fragment.appendChild(span);
                if (separator) fragment.appendChild(document.createTextNode(separator));
            } else if (value === 1) {
                const span = document.createElement('span');
                span.className = 'red';
                span.textContent = value;
                fragment.appendChild(span);
                if (separator) fragment.appendChild(document.createTextNode(separator));
            } else {
                fragment.appendChild(document.createTextNode(value + separator));
            }

            count++;
        }

        rollsP.appendChild(fragment);

        if (rendered >= quantity) {
            loadMoreBtn.remove();
            if (currentObserver) {
                currentObserver.disconnect();
                currentObserver = null;
            }
        } else {
            loadMoreBtn.textContent = `Load more (${rendered} / ${quantity})`;
        }
    }

    renderNextBatch();

    loadMoreBtn.addEventListener('click', renderNextBatch);
}