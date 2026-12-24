import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import Globe from 'react-globe.gl';
import * as THREE from 'three';
import { createEarth, SUN_IN_VIEW } from './earth/createEarth';
import { createSky } from './earth/createSky';
import { createMarkers } from './earth/createMarkers';
import { createBorders } from './earth/createBorders';
import { createRoute } from './earth/createRoute';
import { createLandmarks, landmarkView } from './earth/createLandmarks';
import { createSnapshot } from './earth/globeSnapshot';
import { createVisitors } from './earth/createVisitors';
import { useLanguage } from '../contexts/LanguageContext';
import { useGlobeSettings } from '../contexts/GlobeSettingsContext';
import { useTags } from '../contexts/TagContext';

const MARKER_ALTITUDE = 0.005;
const NO_MARKERS = [];
const ROTATION_SPEED = { stop: 0, slow: 0.3, medium: 0.7, fast: 1.8 };
const DAMPING = 0.05;
const FLAG_COLOR = '#ffb45e';
const ARRIVAL = { from: 55, turn: 2400, rest: 4000 }; // degrees away at first, then ms to turn and to stay
const FILM_PUSH = { share: 0.08, time: 9000 }; // how much closer the camera creeps after a flight, and how fast (ms)
const FILM_LATITUDE = 30;
const PHONE_WIDTH = 768;
const HALF_FOV = 25 * Math.PI / 180;

/** Altitude that fits the whole globe, stepping back further on narrow screens. */
function homeAltitude({ width, height }) {
    const halfWidth = Math.atan(Math.tan(HALF_FOV) * width / height);
    return Math.max(2.2, 1.08 / Math.sin(halfWidth) - 1);
}

/** The camera for an opened place: closer in, and tilted so its landmark is seen from the side. */
function placeView(place, dimensions) {
    return landmarkView(place, homeAltitude(dimensions) * 0.55, HALF_FOV);
}

/** The camera above the middle of a trip, just far enough to see all its stops. */
function tripView(stops, dimensions, [left, up]) {
    const radians = Math.PI / 180;
    const units = stops.map(({ lat, lng }) => [
        Math.cos(lat * radians) * Math.cos(lng * radians),
        Math.cos(lat * radians) * Math.sin(lng * radians),
        Math.sin(lat * radians)
    ]);
    const sum = [0, 1, 2].map(axis => units.reduce((total, unit) => total + unit[axis], 0));
    const length = Math.hypot(...sum);
    const center = length > 0.01 ? sum.map(value => value / length) : units[0]; // opposite sides of the Earth cancel out
    const angle = Math.max(...units.map(unit => Math.acos(Math.min(1, unit.reduce((dot, value, axis) => dot + value * center[axis], 0)))));

    // The part of the screen the panel leaves free, with a margin for the names
    const free = Math.min(dimensions.width - 2 * left, dimensions.height - 2 * up);
    const slope = Math.tan(HALF_FOV) * free / dimensions.height * 0.65;
    const home = homeAltitude(dimensions);
    const fitting = Math.cos(angle) + Math.sin(angle) / slope - 1;
    return {
        lat: Math.asin(center[2]) / radians,
        lng: Math.atan2(center[1], center[0]) / radians,
        altitude: angle > 1.2 ? home : Math.max(home * 0.4, Math.min(home, fitting))
    };
}

const toVector = ({ lat, lng }) => new THREE.Vector3().setFromSphericalCoords(1, (90 - lat) * Math.PI / 180, lng * Math.PI / 180);

const easeInOut = progress => (progress < 0.5 ? 4 * progress ** 3 : 1 - (2 - 2 * progress) ** 3 / 2);

/** A flight along the shortest way that rises between places far apart. Returns the view at 0 to 1. */
function filmFlight(from, target) {
    const to = { ...from, ...target };
    const start = toVector(from);
    const angle = start.angleTo(toVector(to));
    const whole = new THREE.Quaternion().setFromUnitVectors(start, toVector(to));
    const turn = new THREE.Quaternion();
    const rise = Math.min(1.1, angle * 0.9);
    return eased => {
        const { phi, theta } = new THREE.Spherical().setFromVector3(start.clone().applyQuaternion(turn.identity().slerp(whole, eased)));
        return {
            lat: 90 - phi * 180 / Math.PI,
            lng: theta * 180 / Math.PI,
            altitude: from.altitude + (to.altitude - from.altitude) * eased + rise * Math.sin(Math.PI * eased)
        };
    };
}

/** How far to move the globe left and up, in pixels, so the interface does not cover it. */
function globeShift(layout, { width, height }) {
    if (layout === 'full') return [0, 0];
    // Beside the words, or above them on upright screens (TripFilm.css has the same place)
    if (layout === 'film') return width > PHONE_WIDTH && width > height ? [-width * 0.16, 0] : [0, height * 0.13];
    if (layout === 'home') return [0, height * 0.055];
    return width > PHONE_WIDTH ? [Math.min(240, width * 0.21), height * 0.055] : [0, height * 0.27];
}

export default function Earth({ ref, markers, wishes = NO_MARKERS, route, journeyStop = null, onMarkerClick, onMarkerHover, onCountriesChange, arrival = null, onArrived, flightTime = null, isPaused = false, autoRotate = true, focusedLocation = null, focusedTrip = null, layout = 'home' }) {
    const globeRef = useRef();
    const containerRef = useRef(null);
    const shiftRef = useRef(null);
    const snapshotRef = useRef(null);
    useImperativeHandle(ref, () => ({ takeSnapshot: options => snapshotRef.current(options) }), []);
    const [earth, setEarth] = useState(null);
    const [markerLayer, setMarkerLayer] = useState(null);
    const [borderLayer, setBorderLayer] = useState(null);
    const [routeLayer, setRouteLayer] = useState(null);
    const [landmarkLayer, setLandmarkLayer] = useState(null);
    // Latest props for marker events, so the marker elements never need rebuilding for them
    const latest = useRef({});
    const { language } = useLanguage();
    const { globeSettings: { direction, speed, borders: borderStyle } } = useGlobeSettings();
    const { tags } = useTags();
    const [dimensions, setDimensions] = useState({
        width: window.innerWidth,
        height: window.innerHeight
    });

    // Handle Resize
    useEffect(() => {
        const handleResize = () => {
            setDimensions({
                width: window.innerWidth,
                height: window.innerHeight
            });
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Configure initial globe camera and rotation
    useEffect(() => {
        if (globeRef.current) {
            // Setup auto-rotate
            const controls = globeRef.current.controls();
            if (controls) {
                controls.autoRotate = true;
                controls.enableDamping = true;
                controls.dampingFactor = DAMPING;
            }

        }
    }, []);

    useEffect(() => {
        latest.current = { autoRotate, isPaused, isFilm: flightTime !== null, onMarkerClick, onMarkerHover };
    }, [autoRotate, isPaused, flightTime, onMarkerClick, onMarkerHover]);

    // Update auto-rotate when prop changes
    useEffect(() => {
        if (globeRef.current) {
            const controls = globeRef.current.controls();
            if (controls) {
                controls.autoRotate = autoRotate;
            }
        }
    }, [autoRotate]);

    // A positive speed moves the surface to the right, the way the Earth really turns
    useEffect(() => {
        globeRef.current.controls().autoRotateSpeed = ROTATION_SPEED[speed] * (direction === 'right' ? 1 : -1);
    }, [direction, speed]);

    // Fly to the opened place or trip, or back out to the whole globe
    const isMounted = useRef(false);
    useEffect(() => {
        let target = { altitude: homeAltitude(dimensions) };
        if (focusedLocation) target = placeView(focusedLocation, dimensions).pointOfView;
        else if (focusedTrip) target = tripView(focusedTrip, dimensions, globeShift(flightTime ? 'film' : 'details', dimensions));
        // Places all around the Earth have their middle near a pole, which makes a poor picture
        if (flightTime && !focusedLocation && target.altitude >= homeAltitude(dimensions)) target.lat = Math.max(-FILM_LATITUDE, Math.min(FILM_LATITUDE, target.lat));
        if (!flightTime) {
            globeRef.current.pointOfView(target, isMounted.current ? 1200 : 0);
            isMounted.current = true;
            return;
        }

        // In a film the flight is slow, can be paused, and never quite comes to rest
        const time = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : flightTime;
        const viewAt = filmFlight(globeRef.current.pointOfView(), target);
        let last;
        let elapsed = 0;
        let frame;
        const step = now => {
            if (last !== undefined && !latest.current.isPaused) elapsed += Math.min(100, now - last);
            last = now;
            const flown = easeInOut(Math.min(1, elapsed / time));
            shiftRef.current.flown = flown;
            const view = viewAt(flown);
            const closer = time > 1 ? FILM_PUSH.share * (1 - Math.exp(-Math.max(0, elapsed - time) / FILM_PUSH.time)) : 0;
            globeRef.current.pointOfView({ ...view, altitude: view.altitude * (1 - closer) });
            frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [focusedLocation, focusedTrip, dimensions, flightTime]);

    // On opening, turn to the latest place and rest there. Clearing `arrival` stops it at once.
    useEffect(() => {
        if (!arrival) return;
        const { lat, lng } = arrival;
        const turn = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : ARRIVAL.turn;
        let start;
        let frame;
        const step = now => {
            start ??= now; // not before the page is really on screen
            const progress = Math.min(1, (now - start) / turn);
            const left = (1 - progress) ** 3;
            globeRef.current.pointOfView({ lat: lat * (1 - left * 0.5), lng: lng - ARRIVAL.from * left });
            if (now - start < turn + ARRIVAL.rest) frame = requestAnimationFrame(step);
            else onArrived();
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [arrival, onArrived]);

    useEffect(() => {
        const [left, up] = globeShift(layout, dimensions);
        // Bring the opened place to the middle, slightly low to leave room for its landmark
        const drop = dimensions.width > PHONE_WIDTH ? 0.16 : 0.03;
        const lift = focusedLocation ? (placeView(focusedLocation, dimensions).lift + drop) * dimensions.height / 2 : 0;
        shiftRef.current = { ...dimensions, target: [left, up - lift], from: layout === 'film' ? shiftRef.current.now : null, flown: 0 };
    }, [layout, dimensions, focusedLocation]);

    // Realistic surface, clouds and atmosphere. Built once.
    useEffect(() => {
        const globe = globeRef.current;
        if (!globe) return;

        const instance = createEarth({ radius: globe.getGlobeRadius() });
        globe.scene().add(instance.group);
        const earthReady = instance.load(globe.renderer());

        const sky = createSky({ sunInView: SUN_IN_VIEW, earthRadius: globe.getGlobeRadius() });
        globe.scene().add(sky.group);
        sky.load(globe.renderer());
        setEarth(instance);

        const borders = createBorders({
            radius: globe.getGlobeRadius(),
            container: containerRef.current,
            highlight: instance.highlight,
            visitedMap: instance.visitedMap
        });
        globe.scene().add(borders.group);
        borders.load();
        setBorderLayer(borders);
        snapshotRef.current = createSnapshot({ globe, earth: instance, earthReady, sky, borders });

        const routeLines = createRoute({ radius: globe.getGlobeRadius() });
        globe.scene().add(routeLines.group);
        setRouteLayer(routeLines);

        const landmarks = createLandmarks({ radius: globe.getGlobeRadius(), sunInView: SUN_IN_VIEW });
        globe.scene().add(landmarks.group);
        setLandmarkLayer(landmarks);

        const visitors = createVisitors({ radius: globe.getGlobeRadius(), sunInView: SUN_IN_VIEW });
        globe.scene().add(visitors.group);

        const markerLights = createMarkers({
            canvas: globe.renderer().domElement,
            onSelect: (location, element) => latest.current.onMarkerClick(location, element),
            onHover: (location, element, pointerType) => {
                // No damped motion either, or the globe coasts on and the light slides away from the pointer
                Object.assign(globe.controls(), {
                    autoRotate: !location && latest.current.autoRotate,
                    dampingFactor: location ? 0 : DAMPING
                });
                if (pointerType === 'mouse') latest.current.onMarkerHover(location, element);
            }
        });
        const project = ({ lat, lng }) => globe.getScreenCoords(lat, lng, MARKER_ALTITUDE);
        setMarkerLayer(markerLights);

        // Runs right before each draw with that frame's camera, so light and sky never lag behind it
        const scene = globe.scene();
        const defaultHook = scene.onBeforeRender;
        const shift = [...shiftRef.current.target];
        let lastSeconds = performance.now() / 1000;
        scene.onBeforeRender = (_renderer, _scene, camera) => {
            const seconds = performance.now() / 1000;

            const { width, height, target, from, flown } = shiftRef.current;
            const ease = 1 - Math.exp(-5 * (seconds - lastSeconds));
            lastSeconds = seconds;
            // In a film it moves together with the flight
            shift.forEach((value, i) => { shift[i] = from ? from[i] + (target[i] - from[i]) * flown : value + (target[i] - value) * ease; });
            shiftRef.current.now = [...shift];
            camera.setViewOffset(width, height, shift[0], shift[1], width, height);

            instance.update(camera, seconds);
            sky.update(camera, seconds);
            // A film opens the photos itself
            const altitude = camera.position.length() / globe.getGlobeRadius() - 1;
            const closeness = latest.current.isFilm ? Infinity : altitude / homeAltitude({ width, height });
            markerLights.layout(seconds, project, { closeness, width, height });
            borders.update(camera, seconds);
            routeLines.update(seconds);
            landmarks.update(camera, seconds);
            visitors.update(camera, seconds);
        };

        return () => {
            scene.onBeforeRender = defaultHook;
            instance.dispose();
            sky.dispose();
            borders.dispose();
            routeLines.dispose();
            landmarks.dispose();
            visitors.dispose();
        };
    }, []);

    useEffect(() => {
        borderLayer?.setLanguage(language);
    }, [borderLayer, language]);

    useEffect(() => {
        borderLayer?.setStyle(borderStyle);
    }, [borderLayer, borderStyle]);

    useEffect(() => {
        routeLayer?.setRoute(route);
    }, [routeLayer, route]);

    useEffect(() => {
        routeLayer?.setStop(journeyStop);
    }, [routeLayer, journeyStop]);

    // Light up the countries that have memories
    useEffect(() => {
        let isCurrent = true;
        borderLayer?.setVisited(markers).then(count => { if (isCurrent) onCountriesChange(count); });
        return () => { isCurrent = false; };
    }, [borderLayer, markers, onCountriesChange]);

    useEffect(() => {
        markerLayer?.setFocused(focusedLocation?.id ?? null);
    }, [markerLayer, focusedLocation]);

    const flagColor = tags.find(tag => tag.id === focusedLocation?.tags?.[0])?.color || FLAG_COLOR;
    const isPhone = dimensions.width <= PHONE_WIDTH;
    useEffect(() => {
        // The camera stays further out on phones
        // Landmarks and flags are for places already visited
        landmarkLayer?.setFocused(focusedLocation?.wish ? null : focusedLocation, flagColor, isPhone ? 1.4 : 1);
    }, [landmarkLayer, focusedLocation, flagColor, isPhone]);

    const lights = useMemo(() => [...markers, ...wishes], [markers, wishes]);
    const markerElement = useCallback(
        location => markerLayer.createElement(location, tags.find(tag => tag.id === location.tags?.[0])),
        [markerLayer, tags]
    );
    const markerVisibility = useCallback(
        (element, isVisible) => markerLayer.setVisible(element, isVisible),
        [markerLayer]
    );

    return (
        <div ref={containerRef} style={{ width: '100%', height: '100%', cursor: 'grab', position: 'relative', zIndex: 5 }}>
            <Globe
                ref={globeRef}
                width={dimensions.width}
                height={dimensions.height}
                globeMaterial={earth?.surface}
                globeCurvatureResolution={2}
                showAtmosphere={false}
                backgroundImageUrl=""
                backgroundColor="rgba(0,0,0,0)"

                // Points of light with place names
                htmlElementsData={markerLayer ? lights : NO_MARKERS}
                htmlElement={markerElement}
                htmlElementVisibilityModifier={markerVisibility}
                htmlAltitude={MARKER_ALTITUDE}
                htmlTransitionDuration={0}
            />
        </div>
    );
}
