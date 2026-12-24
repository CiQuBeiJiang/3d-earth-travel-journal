const DRAG_START = 6; // px

/**
 * Markers lie on top of the globe's canvas, which would leave the globe stuck when a wheel turn, a drag
 * or a pinch starts on one. This hands those on to the canvas and keeps clicks and taps for the marker.
 */
export function passGestures(element, canvas) {
    let pressed = null; // the latest pointerdown, until it turns out to be a click or a drag

    element.addEventListener('wheel', event => {
        event.preventDefault();
        canvas.dispatchEvent(new WheelEvent('wheel', event));
    }, { passive: false });

    element.addEventListener('pointerdown', event => { pressed = event; });
    element.addEventListener('pointermove', event => {
        if (event.pointerId !== pressed?.pointerId) return;
        if (Math.hypot(event.clientX - pressed.clientX, event.clientY - pressed.clientY) < DRAG_START) return;
        const { pointerId, pointerType, isPrimary, button, buttons, ctrlKey, shiftKey, altKey, metaKey } = pressed;
        const { clientX, clientY, screenX, screenY } = event;
        pressed = null;
        // The canvas captures the pointer on this, so the rest of the drag goes there by itself
        canvas.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, cancelable: true, pointerId, pointerType, isPrimary, button, buttons,
            ctrlKey, shiftKey, altKey, metaKey, clientX, clientY, screenX, screenY
        }));
    });
    ['pointerup', 'pointercancel'].forEach(name => element.addEventListener(name, () => { pressed = null; }));
}
