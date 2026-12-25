// All models stand on y = 0, face +Z and are about 10 units tall.

// Every model is an ivory miniature with warm gold details, so they read as one set
// and leave the colour to the globe.
export const IVORY = { color: '#c9b48f', shine: 0.05 };
export const SHADE = { color: '#8f7c60', shine: 0.05 };
export const GOLD = { color: '#b06f22', shine: 0.45 };
export const BRONZE = { color: '#2a2019', shine: 0.2 };
export const LAMP = { color: '#ffd08a', glow: 0.8 };

/** The round base every model stands on: dark bronze with a gold rim. */
export function addBase(model, radius) {
    model.lathe([[0, -0.6], [radius, -0.6], [radius, 0.06], [0, 0.06]], BRONZE, {}, 72);
    model.lathe([[radius, -0.1], [radius + 0.12, -0.1], [radius + 0.12, 0.1], [radius - 0.04, 0.1], [radius - 0.04, 0.05]], GOLD, {}, 72);
}

export const lerp = (a, b, k) => a + (b - a) * k;
