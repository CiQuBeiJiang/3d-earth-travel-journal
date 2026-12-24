import React, { useEffect, useRef, useState, useMemo } from 'react';
import Globe from 'react-globe.gl';
import { createEarth, SUN_IN_VIEW } from './earth/createEarth';
import { createSky } from './earth/createSky';
import { useTheme } from '../contexts/ThemeContext';
import { useTags } from '../contexts/TagContext';

export default function Earth({ markers, arcs = [], onMarkerClick, autoRotate = true, resetCamera = false, focusedLocationId = null }) {
    const globeRef = useRef();
    const skyRef = useRef(null);
    const [earth, setEarth] = useState(null);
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

        // Runs right before each draw with that frame's camera, so light and sky never lag behind it
        const scene = globe.scene();
        const defaultHook = scene.onBeforeRender;
        scene.onBeforeRender = (_renderer, _scene, camera) => {
            const seconds = performance.now() / 1000;
            instance.update(camera, seconds);
            sky.update(camera, seconds);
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

    // Use rings data for markers to have a cool pulse effect
    const ringData = useMemo(() => {
        return markers.map(marker => ({
            ...marker,
            lat: marker.lat,
            lng: marker.lng,
            maxR: 4,      // Size of the pulse ring
            propagationSpeed: 1.5,
            repeatPeriod: 1000
        }));
    }, [markers]);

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

                // Custom HTML elements as glowing pins
                htmlElementsData={markers}
                htmlElement={d => {
                    const parent = document.createElement('div');
                    parent.style.pointerEvents = 'none'; // Prevent parent from blocking clicks

                    const el = document.createElement('div');
                    el.style.pointerEvents = 'auto'; // allow inner to be clickable

                    let iconContent = '📍';
                    let bgColor = 'var(--accent-color)';

                    if (d.tags && d.tags.length > 0) {
                        const firstTag = tags.find(t => t.id === d.tags[0]);
                        if (firstTag) {
                            iconContent = firstTag.icon;
                            bgColor = firstTag.color;
                        }
                    }

                    const isFocused = focusedLocationId === d.id;

                    el.innerHTML = `
            <div style="
              width: 32px; 
              height: 32px; 
              background-color: ${bgColor}; 
              border-radius: 50%; 
              border: 2px solid white;
              box-shadow: 0 0 ${isFocused ? '30px' : '15px'} ${bgColor}${isFocused ? ', 0 0 10px white' : ''};
              transform: ${isFocused ? 'scale(1.4)' : 'scale(1)'};
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 16px;
              transition: all 0.3s cubic-bezier(0.25, 1, 0.5, 1);
            ">${iconContent}</div>
          `;

                    el.onmouseenter = () => {
                        if (isFocused) return;
                        el.firstElementChild.style.transform = 'scale(1.4)';
                        el.firstElementChild.style.boxShadow = `0 0 30px ${bgColor}, 0 0 10px white`;
                        if (globeRef.current) globeRef.current.controls().autoRotate = false;
                    };
                    el.onmouseleave = () => {
                        if (isFocused) return;
                        el.firstElementChild.style.transform = 'scale(1)';
                        el.firstElementChild.style.boxShadow = `0 0 15px ${bgColor}`;
                        if (globeRef.current) globeRef.current.controls().autoRotate = autoRotate;
                    };
                    el.onclick = () => {
                        // Re-center camera on the clicked point
                        globeRef.current.pointOfView({ lat: d.lat, lng: d.lng, altitude: 1.5 }, 1200);
                        onMarkerClick(d);
                    };

                    parent.appendChild(el);
                    return parent;
                }}
                htmlAltitude={0.01}

                // Time-lapse Journey Arcs
                arcsData={arcs}
                arcColor={() => theme === 'space' ? "rgba(255, 255, 255, 0.8)" : "rgba(49, 130, 206, 0.8)"}
                arcDashLength={0.4}
                arcDashGap={0.2}
                arcDashAnimateTime={1500}
                arcStroke={1.5}
                arcAltitudeAutoScale={0.2}

                // Animated Rings at marker locations
                ringsData={ringData}
                ringColor={() => t => `rgba(100, 108, 255, ${Math.sqrt(1 - t)})`}
                ringMaxRadius="maxR"
                ringPropagationSpeed="propagationSpeed"
                ringRepeatPeriod="repeatPeriod"
            />
        </div>
    );
}
