const NEAR_COAST = 0.5; // degrees; a coastal city can fall just outside the simplified shoreline
const RADIANS = Math.PI / 180;

/** The file stores hundredths of a degree, each point relative to the one before. */
function decode(line) {
    const points = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < line.length; i += 2) {
        x += line[i];
        y += line[i + 1];
        points.push([x / 100, y / 100]);
    }
    return points;
}

function boundsOf(rings) {
    const bounds = [180, 90, -180, -90];
    rings.forEach(ring => ring.forEach(([x, y]) => {
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], y);
        bounds[2] = Math.max(bounds[2], x);
        bounds[3] = Math.max(bounds[3], y);
    }));
    return bounds;
}

/** Even-odd test over all rings, so holes such as Lesotho are left out. */
export function contains({ rings, bounds }, [x, y]) {
    if (x < bounds[0] || y < bounds[1] || x > bounds[2] || y > bounds[3]) return false;
    let inside = false;
    rings.forEach(ring => {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i];
            const [xj, yj] = ring[j];
            if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
    });
    return inside;
}

/** The country at a point, or the closest one within reach of the coast. */
export function countryNear(countries, [x, y]) {
    const exact = countries.find(country => contains(country, [x, y]));
    if (exact) return exact;
    const scale = Math.cos(y * RADIANS);
    let best = null;
    let bestDistance = NEAR_COAST;
    countries.forEach(country => {
        const [west, south, east, north] = country.bounds;
        const reach = NEAR_COAST / Math.max(scale, 0.1);
        if (x < west - reach || x > east + reach || y < south - NEAR_COAST || y > north + NEAR_COAST) return;
        country.rings.forEach(ring => ring.forEach(([px, py]) => {
            const distance = Math.hypot((px - x) * scale, py - y);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = country;
            }
        }));
    });
    return best;
}

let loading = null;

/** Country shapes and border lines, fetched once and shared. Rejects when they cannot be loaded. */
export function loadBorders() {
    loading ??= (async () => {
        const response = await fetch(`${import.meta.env.BASE_URL}data/borders.json`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return {
            countries: data.countries.map(({ rings, ...country }) => {
                const decoded = rings.map(decode);
                return { ...country, rings: decoded, bounds: boundsOf(decoded) };
            }),
            solid: data.solid.map(decode),
            disputed: data.disputed.map(decode)
        };
    })();
    loading.catch(() => { loading = null; }); // try again next time
    return loading;
}
