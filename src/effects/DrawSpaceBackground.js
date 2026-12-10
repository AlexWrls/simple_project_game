const palettes = [
    {top: '#090d27', middle: '#19254b', horizon: '#352b61', far: '#22294d', near: '#151b39', light: '#ffd0ff'},
    {top: '#071a2c', middle: '#123b5a', horizon: '#26647b', far: '#17465d', near: '#103248', light: '#fff0a1'},
    {top: '#180f32', middle: '#39204f', horizon: '#793c69', far: '#482a54', near: '#2c1b42', light: '#ffd19b'},
    {top: '#071d2c', middle: '#153c4c', horizon: '#34765f', far: '#215847', near: '#153b38', light: '#c4fff1'},
    {top: '#19152d', middle: '#3a3153', horizon: '#71605e', far: '#4d4253', near: '#302c43', light: '#fff4bd'},
];

export default function drawSpaceBackground(ctx, options = {}) {
    const {width: w, height: h} = ctx.canvas;

    if (!drawSpaceBackground.cache) {
        const count = options.starCount || 300;
        const stars = Array.from({length: count}, () => ({
            x: Math.floor(Math.random() * w),
            y: Math.floor(Math.random() * h),
            size: 2 + Math.floor(Math.random() * 3) * 2,
            phase: Math.random() * Math.PI * 2,
            gold: Math.random() > 0.86,
        }));

        drawSpaceBackground.cache = {stars, offset: 0, time: 0};
    }

    const cache = drawSpaceBackground.cache;
    const deltaScale = options.deltaScale ?? 1;
    cache.time += 0.015 * deltaScale;
    cache.offset = (cache.offset + (options.speed || 0.15) * deltaScale) % w;

    const stage = Math.max(1, options.stage || 1);
    const palette = palettes[(stage - 1) % palettes.length];
    ctx.fillStyle = palette.top;
    ctx.fillRect(0, 0, w, h);

    const bandHeight = Math.ceil(h / 8);
    for (let band = 1; band < 8; band++) {
        ctx.globalAlpha = 0.12 + band * 0.012;
        ctx.fillStyle = band < 4 ? palette.middle : palette.horizon;
        ctx.fillRect(0, band * bandHeight, w, bandHeight);
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < cache.stars.length; i++) {
        const star = cache.stars[i];
        const x = Math.floor((star.x + cache.offset) % w);
        const y = Math.floor((star.y + cache.offset * 0.25) % h);
        const bright = 0.55 + 0.45 * Math.sin(cache.time + star.phase);
        ctx.globalAlpha = bright;
        ctx.fillStyle = star.gold ? palette.light : '#d8eaff';
        ctx.fillRect(x, y, star.size, star.size);

        if (star.size >= 6 && bright > 0.88) {
            ctx.fillRect(x - 2, y + 2, star.size + 4, 2);
            ctx.fillRect(x + 2, y - 2, 2, star.size + 4);
        }
    }
    ctx.globalAlpha = 1;
    drawPixelHorizon(ctx, w, h, palette, stage);
}

function drawPixelHorizon(ctx, width, height, palette, stage) {
    const block = 60;
    const columns = Math.ceil(width / block);
    const baseY = Math.round(height * 0.84);

    for (let column = 0; column < columns; column++) {
        const farNoise = Math.abs(Math.sin((column + stage * 3) * 12.3));
        const nearNoise = Math.abs(Math.sin((column + stage * 7) * 8.1));
        const farHeight = Math.round(farNoise * 4) * 30 + 30;
        const nearHeight = Math.round(nearNoise * 3) * 30 + 30;
        const x = column * block;

        ctx.fillStyle = palette.far;
        ctx.fillRect(x, baseY - farHeight, block, farHeight + height * 0.16);
        ctx.fillStyle = palette.near;
        ctx.fillRect(x, baseY - nearHeight, block, nearHeight + height * 0.16);
    }
}