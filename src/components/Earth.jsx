import React, { useCallback, useEffect, useRef, useState } from 'react';
import Globe from 'react-globe.gl';
import { createEarth, SUN_IN_VIEW } from './earth/createEarth';
import { createSky } from './earth/createSky';
import { createMarkers } from './earth/createMarkers';
import { useTheme } from '../contexts/ThemeContext';
import { useTags } from '../contexts/TagContext';

const MARKER_ALTITUDE = 0.005;
const NO_MARKERS = [];

export default function Earth({ markers, arcs = [], onMarkerClick, autoRotate = true, resetCamera = false, focusedLocationId = null }) {
    const globeRef = useRef();
    const skyRef = useRef(null);
    const [earth, setEarth] = useState(null);
    const [markerLayer, setMarkerLayer] = useState(null);
    // Latest props for marker events, so the marker elements never need rebuilding for them
    const latest = useRef({});
    const { theme } = useTheme();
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
                controls.autoRotateSpeed = 0.7;
                controls.enableDamping = true;
                controls.dampingFactor = 0.05;
            }

            // Set initial camera position back a bit to see the whole earth
            globeRef.current.pointOfView({ altitude: 2.2 }, 0);
        }
    }, []);

    useEffect(() => {
        latest.current = { autoRotate, onMarkerClick };
    }, [autoRotate, onMarkerClick]);

    // Update auto-rotate when prop changes
    useEffect(() => {
        if (globeRef.current) {
            const controls = globeRef.current.controls();
            if (controls) {
                controls.autoRotate = autoRotate;
            }
        }
    }, [autoRotate]);

    // Reset camera to global view when requested
    useEffect(() => {
        if (resetCamera && globeRef.current) {
            globeRef.current.pointOfView({ altitude: 2.2 }, 1000);
        }
    }, [resetCamera]);

    // Realistic surface, clouds and atmosphere. Built once; both themes share the same planet.
    useEffect(() => {
        const globe = globeRef.current;
        if (!globe) return;

        const instance = createEarth({ radius: globe.getGlobeRadius() });
        globe.scene().add(instance.group);
        instance.load(globe.renderer());

        const sky = createSky({ sunInView: SUN_IN_VIEW });
        globe.scene().add(sky.group);
        sky.load(globe.renderer());
        skyRef.current = sky;
        setEarth(instance);

        const markerLights = createMarkers({
            onSelect: location => {
                // Re-center camera on the clicked point
                globe.pointOfView({ lat: location.lat, lng: location.lng, altitude: 1.5 }, 1200);
                latest.current.onMarkerClick(location);
            },
            onHover: hovering => {
                globe.controls().autoRotate = !hovering && latest.current.autoRotate;
            }
        });
        const project = ({ lat, lng }) => globe.getScreenCoords(lat, lng, MARKER_ALTITUDE);
        setMarkerLayer(markerLights);

        // Runs right before each draw with that frame's camera, so light and sky never lag behind it
        const scene = globe.scene();
        const defaultHook = scene.onBeforeRender;
        scene.onBeforeRender = (_renderer, _scene, camera) => {
            const seconds = performance.now() / 1000;
            instance.update(camera, seconds);
            sky.update(camera, seconds);
            markerLights.layout(seconds, project);
        };

        return () => {
            scene.onBeforeRender = defaultHook;
            instance.dispose();
            sky.dispose();
        };
    }, []);

    // The starry sky belongs to the space theme only
    useEffect(() => {
        if (skyRef.current) skyRef.current.group.visible = theme === 'space';
    }, [theme]);

    useEffect(() => {
        markerLayer?.setFocused(focusedLocationId);
    }, [markerLayer, focusedLocationId]);

    const markerElement = useCallback(
        location => markerLayer.createElement(location, tags.find(tag => tag.id === location.tags?.[0])),
        [markerLayer, tags]
    );
    const markerVisibility = useCallback(
        (element, isVisible) => markerLayer.setVisible(element, isVisible),
        [markerLayer]
    );

    return (
        <div style={{ width: '100%', height: '100%', cursor: 'grab', position: 'relative', zIndex: 5 }}>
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
                htmlElementsData={markerLayer ? markers : NO_MARKERS}
                htmlElement={markerElement}
                htmlElementVisibilityModifier={markerVisibility}
                htmlAltitude={MARKER_ALTITUDE}
                htmlTransitionDuration={0}

                // Time-lapse Journey Arcs
                arcsData={arcs}
                arcColor={() => theme === 'space' ? "rgba(255, 255, 255, 0.8)" : "rgba(49, 130, 206, 0.8)"}
                arcDashLength={0.4}
                arcDashGap={0.2}
                arcDashAnimateTime={1500}
                arcStroke={1.5}
                arcAltitudeAutoScale={0.2}
            />
        </div>
    );
}
