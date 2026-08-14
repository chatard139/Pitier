/*
 * UNIVERSAL GRAVITY V5 - Sandboxels
 * ---------------------------------
 * Gravité mutuelle entre les pixels.
 * Masse basée sur la densité des éléments.
 * Optimisé pour limiter les calculs sur mobile.
 */

(() => {
    "use strict";

    // =========================
    // RÉGLAGES
    // =========================

    const G = 0.035;
    const RANGE = 28;
    const MAX_NEIGHBORS = 45;
    const MAX_SPEED = 3.0;
    const FRICTION = 0.985;
    const MAX_MASS = 100;
    const MIN_MASS = 0.2;
    const TICK_RATE = 2;
    const MOVE_CHANCE = 1.0;

    // =========================
    // MASSE
    // =========================

    function massOf(pixel) {
        if (!pixel || !pixel.element || !elements[pixel.element]) {
            return MIN_MASS;
        }

        let density = elements[pixel.element].density;

        if (typeof density !== "number" || !Number.isFinite(density)) {
            density = 1;
        }

        density = Math.abs(density);

        return Math.max(
            MIN_MASS,
            Math.min(MAX_MASS, density)
        );
    }

    // =========================
    // RÉCUPÉRATION DES PIXELS
    // =========================

    function getAllPixels() {
        const list = [];

        if (!Array.isArray(pixelMap)) {
            return list;
        }

        for (let x = 0; x < pixelMap.length; x++) {
            const column = pixelMap[x];

            if (!column) continue;

            for (let y = 0; y < column.length; y++) {
                const pixel = column[y];

                if (!pixel || !pixel.element) continue;

                if (pixel.x !== x || pixel.y !== y) {
                    continue;
                }

                list.push(pixel);
            }
        }

        return list;
    }

    // =========================
    // DÉPLACEMENT
    // =========================

    function movePixelSafe(pixel, dx, dy) {
        if (!pixel) return false;

        const oldX = pixel.x;
        const oldY = pixel.y;

        const newX = Math.round(oldX + dx);
        const newY = Math.round(oldY + dy);

        if (newX === oldX && newY === oldY) {
            return false;
        }

        // Limites de la simulation
        if (
            newX < 0 ||
            newY < 0 ||
            newX >= width ||
            newY >= height
        ) {
            pixel.ugVX *= -0.25;
            pixel.ugVY *= -0.25;

            return false;
        }

        const target = getPixel(newX, newY);

        // =========================
        // CASE VIDE
        // =========================

        if (!target) {
            pixelMap[oldX][oldY] = null;

            pixel.x = newX;
            pixel.y = newY;

            pixelMap[newX][newY] = pixel;

            return true;
        }

        // =========================
        // COLLISION
        // =========================

        const mass1 = massOf(pixel);
        const mass2 = massOf(target);

        // Le pixel beaucoup plus lourd peut pousser
        // le pixel plus léger.
        if (mass1 > mass2 * 1.5) {
            const pushX = newX + Math.sign(dx);
            const pushY = newY + Math.sign(dy);

            if (
                pushX >= 0 &&
                pushY >= 0 &&
                pushX < width &&
                pushY < height &&
                getPixel(pushX, pushY) === null
            ) {
                pixelMap[pushX][pushY] = target;

                target.x = pushX;
                target.y = pushY;

                pixelMap[oldX][oldY] = null;

                pixel.x = newX;
                pixel.y = newY;

                pixelMap[newX][newY] = pixel;

                return true;
            }
        }

        // Rebond lors d'une collision
        pixel.ugVX *= 0.25;
        pixel.ugVY *= 0.25;

        return false;
    }

    // =========================
    // COMPORTEMENTS
    // =========================

    const originalBehaviors = {};

    for (const name in elements) {
        const element = elements[name];

        if (!element) continue;

        if (element.hidden === true) {
            continue;
        }

        if (!Object.prototype.hasOwnProperty.call(
            element,
            "behavior"
        )) {
            continue;
        }

        originalBehaviors[name] = element.behavior;

        element.behavior = [
            "XX",
            "XX",
            "XX"
        ];
    }

    // =========================
    // GRAVITÉ
    // =========================

    let tick = 0;

    runEveryTick(() => {

        tick++;

        if (tick % TICK_RATE !== 0) {
            return;
        }

        const pixels = getAllPixels();

        if (pixels.length < 2) {
            return;
        }

        const accelerations = new Map();

        // Accélération initiale de chaque pixel
        for (let i = 0; i < pixels.length; i++) {
            accelerations.set(
                pixels[i],
                {
                    x: 0,
                    y: 0
                }
            );
        }

        // =========================
        // CALCUL DE LA GRAVITÉ
        // =========================

        for (let i = 0; i < pixels.length; i++) {

            const p1 = pixels[i];

            if (!p1) continue;

            const acceleration = accelerations.get(p1);

            if (!acceleration) continue;

            const candidates = [];

            const minX = Math.max(
                0,
                p1.x - RANGE
            );

            const maxX = Math.min(
                width - 1,
                p1.x + RANGE
            );

            const minY = Math.max(
                0,
                p1.y - RANGE
            );

            const maxY = Math.min(
                height - 1,
                p1.y + RANGE
            );

            // Recherche des voisins
            for (
                let x = minX;
                x <= maxX;
                x++
            ) {

                const column = pixelMap[x];

                if (!column) continue;

                for (
                    let y = minY;
                    y <= maxY;
                    y++
                ) {

                    const p2 = column[y];

                    if (!p2 || p2 === p1) {
                        continue;
                    }

                    const dx = p2.x - p1.x;
                    const dy = p2.y - p1.y;

                    const distanceSquared =
                        dx * dx +
                        dy * dy;

                    if (
                        distanceSquared <= 0 ||
                        distanceSquared > RANGE * RANGE
                    ) {
                        continue;
                    }

                    candidates.push({
                        pixel: p2,
                        dx: dx,
                        dy: dy,
                        distanceSquared:
                            distanceSquared
                    });
                }
            }

            // Les objets les plus proches sont prioritaires
            candidates.sort(
                (a, b) =>
                    a.distanceSquared -
                    b.distanceSquared
            );

            const count = Math.min(
                MAX_NEIGHBORS,
                candidates.length
            );

            // =========================
            // FORCE GRAVITATIONNELLE
            // =========================

            for (let n = 0; n < count; n++) {

                const candidate = candidates[n];

                const distance =
                    Math.sqrt(
                        candidate.distanceSquared
                    );

                const mass =
                    massOf(candidate.pixel);

                /*
                 * Formule simplifiée :
                 *
                 * F = G × M / r²
                 *
                 * Plus l'objet est massif,
                 * plus son attraction est forte.
                 */

                let force =
                    G *
                    mass /
                    Math.max(
                        candidate.distanceSquared,
                        1
                    );

                // Protection contre les accélérations
                // trop importantes à très courte distance.
                if (force > 0.35) {
                    force = 0.35;
                }

                acceleration.x +=
                    (candidate.dx / distance) *
                    force;

                acceleration.y +=
                    (candidate.dy / distance) *
                    force;
            }
        }

        // =========================
        // APPLICATION DES FORCES
        // =========================

        for (let i = 0; i < pixels.length; i++) {

            const pixel = pixels[i];

            if (!pixel) continue;

            if (
                !pixelMap[pixel.x] ||
                pixelMap[pixel.x][pixel.y] !== pixel
            ) {
                continue;
            }

            if (Math.random() > MOVE_CHANCE) {
                continue;
            }

            const acceleration =
                accelerations.get(pixel);

            if (!acceleration) {
                continue;
            }

            // Initialisation des vitesses
            if (typeof pixel.ugVX !== "number") {
                pixel.ugVX = 0;
            }

            if (typeof pixel.ugVY !== "number") {
                pixel.ugVY = 0;
            }

            // Application de l'accélération
            pixel.ugVX += acceleration.x;
            pixel.ugVY += acceleration.y;

            // Frottement
            pixel.ugVX *= FRICTION;
            pixel.ugVY *= FRICTION;

            // Limitation de la vitesse
            pixel.ugVX = Math.max(
                -MAX_SPEED,
                Math.min(
                    MAX_SPEED,
                    pixel.ugVX
                )
            );

            pixel.ugVY = Math.max(
                -MAX_SPEED,
                Math.min(
                    MAX_SPEED,
                    pixel.ugVY
                )
            );

            // Déplacement uniquement si la vitesse
            // est suffisamment importante.
            if (
                Math.abs(pixel.ugVX) >= 0.15 ||
                Math.abs(pixel.ugVY) >= 0.15
            ) {
                movePixelSafe(
                    pixel,
                    pixel.ugVX,
                    pixel.ugVY
                );
            }
        }
    });

    // =========================
    // MESSAGE DE CONFIRMATION
    // =========================

    console.log(
        "[Universal Gravity V5] Mod chargé."
    );

    console.log(
        "[Universal Gravity V5] G =",
        G
    );

    console.log(
        "[Universal Gravity V5] RANGE =",
        RANGE
    );

})();
