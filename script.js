document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('graph-canvas');
    const ctx = canvas.getContext('2d');
    
    // UI Elements
    const inputs = {
        degree: document.getElementById('func-degree'),
        aInput: document.getElementById('a-val-input'),
        bInput: document.getElementById('b-val-input'),
        cInput: document.getElementById('c-val-input'),
        dInput: document.getElementById('d-val-input'),
        dGroup: document.getElementById('d-group'),
        x0Input: document.getElementById('x0-val-input'),
        y0Input: document.getElementById('y0-input'),
        kInput: document.getElementById('k-input'),
        rootsContainer: document.getElementById('roots-container'),
        xMin: document.getElementById('x-min'),
        xMax: document.getElementById('x-max'),
        yMin: document.getElementById('y-min'),
        yMax: document.getElementById('y-max')
    };

    const displays = {
        tangentEq: document.getElementById('tangent-eq'),
        floatX0: document.getElementById('float-x0'),
        floatDeriv: document.getElementById('float-deriv')
    };

    function parseNode(str) {
        str = str.trim();
        const rootRegex = /^(-?)(\d+)\[(\d+(?:\.\d+)?)\]$/;
        const rootMatch = str.match(rootRegex);
        if (rootMatch) {
            let sign = rootMatch[1] === '-' ? -1 : 1;
            let n = parseInt(rootMatch[2]);
            let m = parseFloat(rootMatch[3]);
            if (n === 0) return 0;
            return sign * Math.pow(m, 1/n);
        }
        return parseFloat(str) || 0;
    }

    function parseInput(valStr) {
        if (!valStr && valStr !== "0") return 0;
        valStr = valStr.toString().trim();
        if (valStr.includes('/')) {
            let parts = valStr.split('/');
            let n = parseNode(parts[0]);
            let d = parseNode(parts[1]);
            if (d !== 0 && !isNaN(d)) return n / d;
            return 0;
        }
        return parseNode(valStr);
    }

    function formatFraction(num) {
        if (Math.abs(num) < 1e-6) return "0";
        let sign = num < 0 ? "-" : "";
        let abs = Math.abs(num);
        if (Math.abs(abs - Math.round(abs)) < 1e-4) return sign + Math.round(abs);
        
        for (let d = 2; d <= 1000; d++) {
            let n = abs * d;
            if (Math.abs(n - Math.round(n)) < 1e-4) {
                return sign + Math.round(n) + "/" + d;
            }
        }
        
        // Nếu không tìm được phân số tối giản đẹp, hãy biến luôn số thập phân đó thành một dạng phân số đúng định dạng bắt buộc
        let rounded = Number(abs.toFixed(2));
        let decStr = rounded.toString();
        if (decStr.includes('.')) {
            let parts = decStr.split('.');
            let decimalsCount = parts[1].length;
            let denominator = Math.pow(10, decimalsCount);
            let numerator = Math.round(rounded * denominator);
            
            function gcd(a, b) {
                return b === 0 ? a : gcd(b, a % b);
            }
            let divisor = gcd(numerator, denominator);
            return sign + (numerator / divisor) + "/" + (denominator / divisor);
        }
        
        return sign + Math.round(rounded);
    }

    // Graph configuration state
    let state = {
        degree: parseInt(inputs.degree.value),
        a: parseFloat(inputs.aInput.value),
        b: parseFloat(inputs.bInput.value),
        c: parseFloat(inputs.cInput.value),
        d: parseFloat(inputs.dInput.value),
        x0: parseFloat(inputs.x0Input.value),
        domainMin: parseFloat(inputs.xMin.value),
        domainMax: parseFloat(inputs.xMax.value),
        xMin: parseFloat(inputs.xMin.value),
        xMax: parseFloat(inputs.xMax.value),
        yMin: parseFloat(inputs.yMin.value),
        yMax: parseFloat(inputs.yMax.value),
        width: 0,
        height: 0,
        scaleX: 0,
        scaleY: 0,
        clickedPoint: null
    };

    // Colors matching CSS variables
    const colors = {
        bg: '#0b1120',
        grid: '#1e293b',
        axis: '#94a3b8',
        text: '#94a3b8',
        func: '#1d4ed8', // Dark blue (xanh dương đậm)
        deriv: '#ef4444', // Red (đỏ)
        tan: '#f97316'    // Orange (cam mảnh)
    };

    // Initialization
    function init() {
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);
        bindEvents();
        updateGraph();
    }

    // Resize handler
    function resizeCanvas() {
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        
        state.width = rect.width;
        state.height = rect.height;
        
        updateGraph();
    }

    // Bind UI events
    function bindEvents() {
        inputs.degree.addEventListener('change', (e) => {
            state.degree = parseInt(e.target.value);
            inputs.dGroup.style.display = state.degree === 3 ? 'flex' : 'none';
            updateGraph();
        });

        const bindInput = (input, key) => {
            input.addEventListener('input', (e) => {
                state[key] = parseInput(e.target.value);
                updateGraph();
            });
        };

        bindInput(inputs.aInput, 'a');
        bindInput(inputs.bInput, 'b');
        bindInput(inputs.cInput, 'c');
        bindInput(inputs.dInput, 'd');
        
        inputs.x0Input.addEventListener('change', (e) => {
            state.x0 = parseInput(e.target.value);
            updateGraph();
        });

        inputs.xMin.addEventListener('input', (e) => {
            state.domainMin = parseFloat(e.target.value);
            if (state.domainMin >= state.domainMax) {
                state.domainMax = state.domainMin + 1;
                inputs.xMax.value = state.domainMax;
            }
            state.xMin = state.domainMin;
            state.xMax = state.domainMax;
            updateGraph();
        });

        inputs.xMax.addEventListener('input', (e) => {
            state.domainMax = parseFloat(e.target.value);
            if (state.domainMax <= state.domainMin) {
                state.domainMin = state.domainMax - 1;
                inputs.xMin.value = state.domainMin;
            }
            state.xMin = state.domainMin;
            state.xMax = state.domainMax;
            updateGraph();
        });

        inputs.yMin.addEventListener('input', (e) => {
            state.yMin = parseFloat(e.target.value);
            if (state.yMin >= state.yMax) {
                state.yMax = state.yMin + 1;
                inputs.yMax.value = state.yMax;
            }
            updateGraph();
        });

        inputs.yMax.addEventListener('input', (e) => {
            state.yMax = parseFloat(e.target.value);
            if (state.yMax <= state.yMin) {
                state.yMin = state.yMax - 1;
                inputs.yMin.value = state.yMin;
            }
            updateGraph();
        });

        inputs.y0Input.addEventListener('change', (e) => {
            let userY = parseInput(e.target.value);
            const roots = findAllRoots(userY);
            
            if (roots.length > 0) {
                // Chọn nghiệm gần x0 hiện tại nhất làm mặc định
                let closest = roots[0];
                let minDist = Math.abs(roots[0] - state.x0);
                for (let r of roots) {
                    if (Math.abs(r - state.x0) < minDist) {
                        minDist = Math.abs(r - state.x0);
                        closest = r;
                    }
                }
                state.x0 = closest;
                updateGraph();
                renderRootsUI(roots);
            }
        });

        inputs.kInput.addEventListener('change', (e) => {
            let userK = parseInput(e.target.value);
            let x = state.x0;
            const fDB = (xVal) => state.degree === 3 ? 6 * state.a * xVal + 2 * state.b : 2 * state.a;
            
            if (state.degree === 2) {
                if (state.a !== 0) state.x0 = (userK - state.b) / (2 * state.a);
            } else {
                for(let i=0; i<30; i++) {
                    let kDiff = fPrime(x) - userK;
                    let dk = fDB(x);
                    if (Math.abs(kDiff) < 1e-6) break;
                    if (Math.abs(dk) < 1e-6) { x += 0.1; continue; }
                    x = x - kDiff / dk;
                }
                state.x0 = x;
            }
            inputs.x0Input.value = state.x0.toFixed(2);
            updateGraph();
        });

        // --- Canvas Panning and Zooming ---
        let isDragging = false;
        let lastMouseX = 0;
        let lastMouseY = 0;
        let dragDist = 0;

        canvas.addEventListener('mousedown', (e) => {
            isDragging = true;
            dragDist = 0;
            lastMouseX = e.clientX;
            lastMouseY = e.clientY;
            canvas.style.cursor = 'grabbing';
        });

        window.addEventListener('mouseup', (e) => {
            if (isDragging && dragDist < 5) {
                // Was a click
                const rect = canvas.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;
                
                const mathX = state.xMin + (mouseX / state.width) * (state.xMax - state.xMin);
                const mathY = state.yMax - (mouseY / state.height) * (state.yMax - state.yMin);
                
                state.clickedPoint = { x: mathX, y: mathY };
                updateGraph();
            }
            isDragging = false;
            canvas.style.cursor = 'crosshair';
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const dx = e.clientX - lastMouseX;
            const dy = e.clientY - lastMouseY;
            dragDist += Math.abs(dx) + Math.abs(dy);
            lastMouseX = e.clientX;
            lastMouseY = e.clientY;
            
            const mathDx = (dx / state.width) * (state.xMax - state.xMin);
            const mathDy = (dy / state.height) * (state.yMax - state.yMin);
            
            state.xMin -= mathDx;
            state.xMax -= mathDx;
            // Y Canvas pixel height is from top to bottom, so mouse down (dy > 0) means mathDy is positive,
            // which means dragging down. Dragging down moves viewport UP, so map Y goes up. 
            // In Canvas Y, 0 is at the top.
            state.yMin += mathDy;
            state.yMax += mathDy;
            
            updateGraph();
        });

        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            
            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            
            const mathX = state.xMin + (mouseX / state.width) * (state.xMax - state.xMin);
            const mathY = state.yMax - (mouseY / state.height) * (state.yMax - state.yMin);
            
            const zoomFactor = e.deltaY > 0 ? 1.15 : 0.85;
            
            const currentRangeX = state.xMax - state.xMin;
            const newRangeX = currentRangeX * zoomFactor;
            const currentRangeY = state.yMax - state.yMin;
            const newRangeY = currentRangeY * zoomFactor;
            
            if (newRangeX < 0.1 || newRangeX > 100000 || newRangeY < 0.1 || newRangeY > 100000) return;
            
            const ratioX = mouseX / state.width;
            state.xMin = mathX - ratioX * newRangeX;
            state.xMax = state.xMin + newRangeX;

            const ratioY = mouseY / state.height;
            // Y is inverted: drawing top is yMax, bottom is yMin
            state.yMax = mathY + ratioY * newRangeY;
            state.yMin = state.yMax - newRangeY;
            
            updateGraph();
        }, { passive: false });
    }

    // Math Functions
    const f = (x) => {
        if (state.degree === 3) return state.a * x * x * x + state.b * x * x + state.c * x + state.d;
        return state.a * x * x + state.b * x + state.c;
    };
    const fPrime = (x) => {
        if (state.degree === 3) return 3 * state.a * x * x + 2 * state.b * x + state.c;
        return 2 * state.a * x + state.b;
    };

    function findAllRoots(targetY) {
        if (state.degree === 2) {
            // ax^2 + bx + (c - targetY) = 0
            const a = state.a;
            const b = state.b;
            const c = state.c - targetY;
            
            if (a === 0) {
                if (b === 0) return [];
                return [-c / b];
            }
            
            const delta = b * b - 4 * a * c;
            if (delta < 0) return [];
            if (delta === 0) return [-b / (2 * a)];
            return [
                (-b + Math.sqrt(delta)) / (2 * a),
                (-b - Math.sqrt(delta)) / (2 * a)
            ];
        } else {
            // ax^3 + bx^2 + cx + (d - targetY) = 0
            return solveCubic(state.a, state.b, state.c, state.d - targetY);
        }
    }

    function solveCubic(a, b, c, d) {
        if (a === 0) return solveQuadratic(b, c, d);
        
        // Chuyển về dạng t^3 + pt + q = 0 bằng cách đặt x = t - b/(3a)
        const p = (3 * a * c - b * b) / (3 * a * a);
        const q = (2 * b * b * b - 9 * a * b * c + 27 * a * a * d) / (27 * a * a * a);
        const offset = -b / (3 * a);
        
        const delta = (q * q) / 4 + (p * p * p) / 27;
        let roots = [];
        
        if (delta > 0) {
            const u = Math.cbrt(-q / 2 + Math.sqrt(delta));
            const v = Math.cbrt(-q / 2 - Math.sqrt(delta));
            roots.push(u + v + offset);
        } else if (delta === 0) {
            const u = Math.cbrt(-q / 2);
            roots.push(2 * u + offset);
            roots.push(-u + offset);
        } else {
            const r = Math.sqrt(-(p * p * p) / 27);
            const phi = Math.acos(-q / (2 * r));
            const r2 = 2 * Math.cbrt(r);
            roots.push(r2 * Math.cos(phi / 3) + offset);
            roots.push(r2 * Math.cos((phi + 2 * Math.PI) / 3) + offset);
            roots.push(r2 * Math.cos((phi + 4 * Math.PI) / 3) + offset);
        }
        
        return roots.filter((v, i, a) => a.findIndex(t => Math.abs(t - v) < 1e-6) === i);
    }

    function solveQuadratic(a, b, c) {
        if (a === 0) {
            if (b === 0) return [];
            return [-c / b];
        }
        const delta = b * b - 4 * a * c;
        if (delta < 0) return [];
        if (delta === 0) return [-b / (2 * a)];
        return [(-b + Math.sqrt(delta)) / (2 * a), (-b - Math.sqrt(delta)) / (2 * a)];
    }

    function renderRootsUI(roots) {
        inputs.rootsContainer.innerHTML = '';
        if (roots.length <= 1) return;
        
        const label = document.createElement('span');
        label.textContent = 'Chọn x0:';
        label.style.fontSize = '0.8rem';
        label.style.color = 'var(--text-muted)';
        inputs.rootsContainer.appendChild(label);

        roots.sort((a, b) => a - b).forEach((r, idx) => {
            const btn = document.createElement('button');
            btn.className = 'root-btn' + (Math.abs(r - state.x0) < 1e-6 ? ' active' : '');
            btn.textContent = formatFraction(r);
            btn.onclick = () => {
                state.x0 = r;
                updateGraph();
                renderRootsUI(roots);
            };
            inputs.rootsContainer.appendChild(btn);
        });
    }

    // Coordinate Transformations
    function toCanvasX(x) {
        return (x - state.xMin) * state.scaleX;
    }

    function toCanvasY(y) {
        return state.height - (y - state.yMin) * state.scaleY;
    }

    // Không còn tự động tính toán Y, dựa hoàn toàn vào khung hiển thị xMin, xMax, yMin, yMax
    function calculateCanvasBounds() {
        state.scaleX = state.width / (state.xMax - state.xMin);
        state.scaleY = state.height / (state.yMax - state.yMin);
    }

    // Format numbers
    function formatNumber(num) {
        if (num === 0) return "";
        let str = formatFraction(Math.abs(num));
        if (str === "1") str = "";
        return str;
    }

    function getDisplayTerm(coef, power, isFirst) {
        if (coef === 0) return "";
        let sign = coef > 0 ? (isFirst ? "" : "+ ") : (isFirst ? "-" : "- ");
        let strCoef = formatNumber(Math.abs(coef));
        if (strCoef === "" && power === 0) strCoef = "1";
        
        let xTerm = power === 0 ? "" : (power === 1 ? "x" : `x²`);
        if (power === 3) xTerm = "x³";
        
        return sign + strCoef + xTerm + " ";
    }

    function updateDisplayFunction() {
        let str = "";
        if (state.degree === 3) {
            let t1 = getDisplayTerm(state.a, 3, true);
            str += t1;
            str += getDisplayTerm(state.b, 2, t1==="");
            str += getDisplayTerm(state.c, 1, str==="");
            str += getDisplayTerm(state.d, 0, str==="");
        } else {
            let t1 = getDisplayTerm(state.a, 2, true);
            str += t1;
            str += getDisplayTerm(state.b, 1, t1==="");
            str += getDisplayTerm(state.c, 0, str==="");
        }
        if (str.trim() === "") str = "0";
        document.getElementById('display-func').textContent = "f(x) = " + str.trim();
    }

    // Render logic
    function updateGraph() {
        if (inputs.rootsContainer && !document.activeElement?.id?.includes('y0')) {
            inputs.rootsContainer.innerHTML = '';
        }
        updateDisplayFunction();
        
        // Calculate core math
        const y0 = f(state.x0);
        const m = fPrime(state.x0);
        
        // Update DOM displays
        inputs.y0Input.value = formatFraction(y0);
        inputs.kInput.value = formatFraction(m);
        if (document.activeElement !== inputs.x0Input) {
            inputs.x0Input.value = formatFraction(state.x0);
        }
        
        // Build tangent equation: y = m(x - x0) + y0
        let eq = "y = ";
        if (Math.abs(m) < 1e-4) {
             eq += formatFraction(y0);
        } else {
             if (m === 1) eq += "";
             else if (m === -1) eq += "-";
             else eq += formatFraction(m);
             
             if (Math.abs(state.x0) < 1e-4) {
                 eq += "x";
             } else {
                 let x0Sign = state.x0 > 0 ? "-" : "+";
                 eq += "(x " + x0Sign + " " + formatFraction(Math.abs(state.x0)) + ")";
             }
             
             if (Math.abs(y0) > 1e-4) {
                 let y0Sign = y0 > 0 ? "+" : "-";
                 eq += " " + y0Sign + " " + formatFraction(Math.abs(y0));
             }
        }
        displays.tangentEq.textContent = eq;
        
        displays.floatX0.textContent = formatFraction(state.x0);
        displays.floatDeriv.textContent = formatFraction(m);
        
        // Visual feedback based on slope (green for flat, red/orange for steep)
        const board = document.getElementById('floating-board');
        const absM = Math.abs(m);
        if (absM < 0.1) {
            board.style.boxShadow = '0 0 20px rgba(74, 222, 128, 0.4)'; // Flat = Green
            displays.floatDeriv.style.color = '#4ade80';
        } else {
            const intense = Math.min(absM / 10, 1);
            board.style.boxShadow = `0 10px 30px rgba(0,0,0,0.5), 0 0 20px rgba(249, 115, 22, ${intense * 0.6})`;
            displays.floatDeriv.style.color = colors.tan;
        }

        // Draw on canvas
        calculateCanvasBounds();
        ctx.clearRect(0, 0, state.width, state.height);
        
        drawGrid();
        drawAxes();
        
        drawFunction(f, colors.func, false, 3);          // f(x) - solid deep blue
        drawFunction(fPrime, colors.deriv, true, 2);     // f'(x) - dashed red
        drawTangent(state.x0, y0, m);                    // Tangent - thin orange
        drawPoint(state.x0, y0);                         // Point M
        
        if (state.clickedPoint) {
            drawClickedPoint(state.clickedPoint.x, state.clickedPoint.y);
        }
    }

    function drawClickedPoint(x, y) {
        const cx = toCanvasX(x);
        const cy = toCanvasY(y);
        
        ctx.beginPath();
        ctx.fillStyle = '#facc15'; // yellow dot
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.stroke();
        
        // draw text label
        const txtX = `x = ${formatFraction(x)}`;
        const txtY = `y = ${formatFraction(y)}`;
        ctx.font = '13px Inter';
        
        const txtWidthX = ctx.measureText(txtX).width;
        const txtWidthY = ctx.measureText(txtY).width;
        const boxWidth = Math.max(txtWidthX, txtWidthY) + 16;
        const boxHeight = 40;
        
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(cx + 10, cy - boxHeight / 2, boxWidth, boxHeight);
        
        ctx.fillStyle = '#facc15';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(txtX, cx + 18, cy - 8);
        ctx.fillText(txtY, cx + 18, cy + 8);
    }

    function drawGrid() {
        ctx.beginPath();
        ctx.strokeStyle = colors.grid;
        ctx.lineWidth = 1;
        
        const xRange = state.xMax - state.xMin;
        const xStep = calculateGridStep(xRange);
        
        const yRange = state.yMax - state.yMin;
        const yStep = calculateGridStep(yRange);

        // Verticals
        const startX = Math.ceil(state.xMin / xStep) * xStep;
        for (let x = startX; x <= state.xMax; x += xStep) {
            const canvasX = toCanvasX(x);
            ctx.moveTo(canvasX, 0);
            ctx.lineTo(canvasX, state.height);
        }
        
        // Horizontals
        const startY = Math.ceil(state.yMin / yStep) * yStep;
        for (let y = startY; y <= state.yMax; y += yStep) {
            const canvasY = toCanvasY(y);
            ctx.moveTo(0, canvasY);
            ctx.lineTo(state.width, canvasY);
        }
        ctx.stroke();
    }

    // Utility to get nice grid steps (1, 2, 5, 10...)
    function calculateGridStep(range) {
        const roughStep = range / 10;
        const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
        const normalizedStep = roughStep / magnitude;
        
        let step;
        if (normalizedStep < 1.5) step = 1;
        else if (normalizedStep < 3) step = 2;
        else if (normalizedStep < 7) step = 5;
        else step = 10;
        
        return step * magnitude;
    }

    function drawAxes() {
        ctx.beginPath();
        ctx.strokeStyle = colors.axis;
        ctx.lineWidth = 2;
        
        // X-axis
        if (state.yMin <= 0 && state.yMax >= 0) {
            const y0 = toCanvasY(0);
            ctx.moveTo(0, y0);
            ctx.lineTo(state.width, y0);
            
            // X-axis ticks
            ctx.fillStyle = colors.text;
            ctx.font = '12px Inter';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            const step = calculateGridStep(state.xMax - state.xMin);
            const startX = Math.ceil(state.xMin / step) * step;
            for (let x = startX; x <= state.xMax; x += step) {
                if (Math.abs(x) < 0.001) continue; // Skip 0
                ctx.fillText(Number.isInteger(x) ? x : x.toFixed(1), toCanvasX(x), y0 + 6);
            }
        }

        // Y-axis
        if (state.xMin <= 0 && state.xMax >= 0) {
            const x0 = toCanvasX(0);
            ctx.moveTo(x0, 0);
            ctx.lineTo(x0, state.height);
            
            // Y-axis ticks
            ctx.fillStyle = colors.text;
            ctx.font = '12px Inter';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            const step = calculateGridStep(state.yMax - state.yMin);
            const startY = Math.ceil(state.yMin / step) * step;
            for (let y = startY; y <= state.yMax; y += step) {
                if (Math.abs(y) < 0.001) continue; // Skip 0
                ctx.fillText(Number.isInteger(y) ? y : y.toFixed(1), x0 - 6, toCanvasY(y));
            }
        }
        ctx.stroke();

        // Origin (0,0)
        if (state.yMin <= 0 && state.yMax >= 0 && state.xMin <= 0 && state.xMax >= 0) {
            ctx.fillStyle = colors.text;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText('0', toCanvasX(0) - 4, toCanvasY(0) + 4);
        }
    }

    function drawFunction(fn, color, isDashed, width) {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        if (isDashed) {
            ctx.setLineDash([8, 6]);
        } else {
            ctx.setLineDash([]);
        }

        const startX = Math.max(state.xMin, state.domainMin);
        const endX = Math.min(state.xMax, state.domainMax);
        if (startX >= endX) return;

        const steps = 300;
        const dx = (endX - startX) / steps;
        
        let first = true;
        for (let i = 0; i <= steps; i++) {
            const x = startX + i * dx;
            const y = fn(x);
            const cx = toCanvasX(x);
            const cy = toCanvasY(y);
            
            if (first) {
                ctx.moveTo(cx, cy);
                first = false;
            } else {
                ctx.lineTo(cx, cy);
            }
        }
        ctx.stroke();
        ctx.setLineDash([]);
    }

    function drawTangent(x0, y0, m) {
        ctx.beginPath();
        ctx.strokeStyle = colors.tan;
        ctx.lineWidth = 1.5; // Mảnh
        
        // Vẽ giới hạn trong vùng domainMin/domainMax thay vì phủ khắp toàn canvas
        const startX = state.domainMin;
        const endX = state.domainMax;

        const y1 = m * (startX - x0) + y0;
        const y2 = m * (endX - x0) + y0;

        ctx.moveTo(toCanvasX(startX), toCanvasY(y1));
        ctx.lineTo(toCanvasX(endX), toCanvasY(y2));
        ctx.stroke();
    }

    function drawPoint(x, y) {
        const cx = toCanvasX(x);
        const cy = toCanvasY(y);
        
        // Hover lines
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.4)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        if (state.yMin <= 0 && state.yMax >= 0) {
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx, toCanvasY(0));
        }
        if (state.xMin <= 0 && state.xMax >= 0) {
            ctx.moveTo(cx, cy);
            ctx.lineTo(toCanvasX(0), cy);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Point circle
        ctx.beginPath();
        ctx.fillStyle = colors.bg;
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.strokeStyle = colors.tan;
        ctx.lineWidth = 3;
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.stroke();
    }

    init();
});
