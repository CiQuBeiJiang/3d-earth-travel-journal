import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, SlidersHorizontal } from 'lucide-react';
import Earth from './components/Earth';
import LocationDetails from './components/LocationDetails';
import LocationForm from './components/LocationForm';
import PlacePreview from './components/PlacePreview';
import SettingsPanel from './components/SettingsPanel';
import ShortcutsPanel from './components/ShortcutsPanel';
import Timeline from './components/Timeline';
import WishPanel from './components/WishPanel';
import { FontSizeProvider } from './contexts/FontSizeContext';
import { GlobeSettingsProvider, useGlobeSettings } from './contexts/GlobeSettingsContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { TagProvider, useTags } from './contexts/TagContext';
import { storage } from './storage';
import { parseDate, sortByDate, splitName, withName } from './utils/locations';
import { loadCities, localizeName } from './utils/placeNames';
import './App.css';

const PLAY_STEP = 5500; // ms at each stop, including the flight there

/** A place from the wish list as the start of a memory, dated this month until changed. */
function asMemory(wish) {
  const now = new Date();
  const memory = { ...wish, date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` };
  delete memory.wish;
  return memory;
}

function MainApp() {
  const [locations, setLocations] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [openWishId, setOpenWishId] = useState(null);
  const [activeTag, setActiveTag] = useState(null);
  const [isRotating, setIsRotating] = useState(true);
  const [isImmersive, setIsImmersive] = useState(false);
  const [countryCount, setCountryCount] = useState(0);
  const [openDialog, setOpenDialog] = useState(null); // 'form' | 'edit' | 'settings' | 'shortcuts' | 'wishes' | 'visited'
  const [preview, setPreview] = useState(null); // { location, anchor, isTouch }
  const [journey, setJourney] = useState(null); // { stops, index } while playing

  const [cities, setCities] = useState([]); // place names in both languages

  const { t, language } = useLanguage();
  const { tags } = useTags();
  const { globeSettings } = useGlobeSettings();

  useEffect(() => {
    storage.getLocations()
      .then(data => setLocations(data.map(withName)))
      .catch(error => {
        console.error('Failed to load locations:', error);
        setLoadFailed(true);
      })
      .finally(() => setIsLoaded(true));
  }, []);

  useEffect(() => {
    loadCities().then(setCities).catch(error => console.error('Failed to load place names:', error));
  }, []);

  // Only offer tags that are in use, so a filter never leads to an empty globe
  const usedTags = useMemo(
    () => tags.filter(tag => locations.some(location => location.tags?.includes(tag.id))),
    [tags, locations]
  );
  const currentTag = usedTags.some(tag => tag.id === activeTag) ? activeTag : null;
  // Places still to visit are stored with the memories but never counted or played as such
  const memories = useMemo(() => locations.filter(location => !location.wish), [locations]);
  // For display only: names follow the interface language, the stored ones stay as typed
  const visibleLocations = useMemo(
    () => sortByDate(currentTag ? memories.filter(location => location.tags?.includes(currentTag)) : memories)
      .map(location => ({ ...location, name: localizeName(location, language, cities) })),
    [memories, currentTag, language, cities]
  );
  const wishes = useMemo(
    () => locations.filter(location => location.wish)
      .map(wish => ({ ...wish, name: localizeName(wish, language, cities) })),
    [locations, language, cities]
  );

  // The globe attaches its 3D objects to whatever it is given, and those cannot be saved
  const markers = useMemo(() => visibleLocations.map(location => ({ ...location })), [visibleLocations]);
  const isWishing = openDialog === 'wishes' || openDialog === 'visited';
  // A journey or a tag is about places already visited
  const showWishes = globeSettings.wishes === 'show' && (isWishing || (!journey && !currentTag));
  const openWish = (isWishing && wishes.find(wish => wish.id === openWishId)) || null;
  // Turned off, only the one opened from the list still shows
  const wishMarkers = useMemo(
    () => wishes.filter(wish => showWishes || wish === openWish).map(wish => ({ ...wish })),
    [showWishes, wishes, openWish]
  );

  const selectedIndex = visibleLocations.findIndex(location => location.id === selectedId);
  const selected = visibleLocations[selectedIndex] || null;

  const select = useCallback(location => {
    setJourney(null);
    setPreview(null);
    setSelectedId(location?.id ?? null);
    setOpenDialog(null); // the details take the place of the settings
  }, []);
  const deselect = useCallback(() => select(null), [select]);

  const showWish = useCallback(wish => {
    setJourney(null);
    setPreview(null);
    setSelectedId(null);
    setOpenWishId(wish?.id ?? null);
    setOpenDialog('wishes');
  }, []);

  const closePreview = useCallback(() => setPreview(null), []);
  const showPreview = useCallback((location, anchor) => {
    setPreview(location && location.id !== selectedId ? { location, anchor, isTouch: false } : null);
  }, [selectedId]);

  // Touch screens have no hover: the first tap shows the preview, tapping it or the place again opens it
  const isTouch = useRef(false);
  useEffect(() => {
    const handlePointerDown = event => {
      isTouch.current = event.pointerType === 'touch';
      if (isTouch.current && !event.target.closest?.('.place-preview, .marker-button, .timeline-point')) setPreview(null);
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    return () => window.removeEventListener('pointerdown', handlePointerDown, true);
  }, []);
  const pick = useCallback((location, anchor) => {
    if (location.wish) {
      showWish(location);
    } else if (isTouch.current && selectedId === null && preview?.location.id !== location.id) {
      setPreview({ location, anchor, isTouch: true });
    } else {
      select(location);
    }
  }, [select, showWish, selectedId, preview]);

  useEffect(() => {
    const handleKeyDown = event => {
      if (event.target.closest?.('input, textarea, select')) return;
      if (openDialog) return; // dialogs handle their own keys

      if (event.key.toLowerCase() === 'h' && !event.altKey) {
        event.preventDefault();
        setIsImmersive(previous => !previous);
      } else if (event.key === 'Escape') {
        deselect();
      } else if (event.code === 'Space' && !event.target.closest?.('button')) {
        event.preventDefault();
        setIsRotating(previous => !previous);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openDialog, deselect]);

  // Show a change only once it is stored, so nothing on screen can vanish on reload
  const updateLocations = async newLocations => {
    const { success } = await storage.saveLocations(newLocations);
    if (success) setLocations(newLocations);
    return success;
  };

  const handleAddLocation = async location => {
    if (!await updateLocations([...locations, location])) throw new Error(t('locationForm.saveFailed'));
    setActiveTag(null); // the new place may not carry the current tag
    select(location);
  };

  const handleEditLocation = async location => {
    const updated = locations.map(existing => (existing.id === location.id ? location : existing));
    if (!await updateLocations(updated)) throw new Error(t('locationForm.saveFailed'));
    if (currentTag && !location.tags?.includes(currentTag)) setActiveTag(null); // keep it on screen
  };

  const handleDeleteLocation = async id => {
    if (await updateLocations(locations.filter(location => location.id !== id))) deselect();
    else window.alert(t('locationDetails.deleteFailed'));
  };

  const handleAddWish = async place => {
    const wish = { id: `loc-${Date.now()}`, ...place, wish: true };
    if (!await updateLocations([...locations, wish])) throw new Error(t('wishes.saveFailed'));
    setOpenWishId(wish.id);
  };

  const handleEditWishNote = async (id, description) => {
    const success = await updateLocations(locations.map(location => (location.id === id ? { ...location, description } : location)));
    if (!success) window.alert(t('wishes.saveFailed'));
    return success;
  };

  const handleDeleteWish = async id => {
    if (!await updateLocations(locations.filter(location => location.id !== id))) window.alert(t('wishes.saveFailed'));
  };

  // The wish turns into a memory in place, so its light on the globe is the one that lights up
  const handleWishVisited = async memory => {
    if (!await updateLocations(locations.map(location => (location.id === memory.id ? memory : location)))) {
      throw new Error(t('locationForm.saveFailed'));
    }
    setActiveTag(null);
    select(memory);
  };

  const playJourney = () => {
    setOpenDialog(null);
    setPreview(null);
    setJourney({ stops: visibleLocations, index: 0 });
    setSelectedId(visibleLocations[0].id);
  };

  // Each stop schedules the next one; clearing `journey` cancels it at once
  useEffect(() => {
    if (!journey) return;
    const timer = setTimeout(() => {
      const next = journey.stops[journey.index + 1];
      setJourney(next ? { ...journey, index: journey.index + 1 } : null);
      setSelectedId(next?.id ?? null);
    }, PLAY_STEP);
    return () => clearTimeout(timer);
  }, [journey]);

  const years = visibleLocations.map(location => parseDate(location.date)?.year).filter(Boolean);
  const from = years[0];
  const to = years[years.length - 1];
  const count = visibleLocations.length;
  const cityCount = new Set(visibleLocations.map(location => splitName(location.name).city.toLowerCase())).size;
  // Countries are only known once the border data has loaded
  const places = countryCount
    ? t(countryCount === 1 ? 'app.oneCountry' : 'app.countries', { count: countryCount })
      + t(cityCount === 1 ? 'app.oneCity' : 'app.cities', { count: cityCount })
    : t(count === 1 ? 'app.onePlace' : 'app.places', { count });
  const summary = !from ? places : `${places}${t(from === to ? 'app.inYear' : 'app.yearRange', { from, to })}`;

  const isEditing = openDialog === 'form' || openDialog === 'edit' || openDialog === 'visited';
  const showDetails = selected !== null && !isImmersive && !openDialog;
  const hasPanel = showDetails || openDialog !== null;
  const className = ['app-container', hasPanel && 'has-details', isImmersive && 'is-immersive'].filter(Boolean).join(' ');

  return (
    <div className={className}>
      <Earth
        markers={markers}
        wishes={wishMarkers}
        route={visibleLocations}
        journeyStop={journey?.index ?? null}
        onMarkerClick={(location, anchor) => { if (!isEditing) pick(location, anchor); }}
        onMarkerHover={(location, anchor) => showPreview(isEditing ? null : location, anchor)}
        onCountriesChange={setCountryCount}
        autoRotate={isRotating && !selected && !openWish && !preview}
        focusedLocation={openWish || selected}
        layout={isImmersive ? 'full' : hasPanel ? 'details' : 'home'}
      />

      {!isImmersive && (
        <header className="app-header">
          <h1>{t('app.title')}</h1>
          {count > 0 && <p>{summary}</p>}
          {isLoaded && !loadFailed && (
            <button type="button" className="app-wishes" onClick={() => showWish(null)}>
              {wishes.length ? t(wishes.length === 1 ? 'wishes.one' : 'wishes.count', { count: wishes.length }) : t('wishes.start')}
            </button>
          )}
          {loadFailed && <p role="alert">{t('app.loadFailed')}</p>}
        </header>
      )}

      <div className="app-actions">
        <button
          type="button"
          className="icon-button"
          onClick={() => setIsImmersive(!isImmersive)}
          title={t(isImmersive ? 'app.showInterface' : 'app.hideInterface')}
          aria-label={t(isImmersive ? 'app.showInterface' : 'app.hideInterface')}
        >
          {isImmersive ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
        {!isImmersive && (
          <button
            type="button"
            className="icon-button"
            onClick={() => setOpenDialog('settings')}
            title={t('app.settings')}
            aria-label={t('app.settings')}
          >
            <SlidersHorizontal size={20} />
          </button>
        )}
      </div>

      {!isImmersive && isLoaded && (
        <div className={isEditing ? 'is-paused' : undefined} inert={isEditing}>
          <Timeline
            locations={visibleLocations}
            tags={usedTags}
            activeTag={currentTag}
            onTagChange={tag => { setActiveTag(tag); deselect(); }}
            selectedId={selected?.id}
            onSelect={pick}
            onPreview={showPreview}
            isPlaying={journey !== null}
            onPlay={playJourney}
            onStop={() => setJourney(null)}
            onAdd={() => setOpenDialog('form')}
          />
        </div>
      )}

      <LocationDetails
        location={showDetails ? selected : null}
        previous={visibleLocations[selectedIndex - 1]}
        next={selected && visibleLocations[selectedIndex + 1]}
        onSelect={select}
        onClose={deselect}
        onEdit={() => {
          setJourney(null); // stay on this stop while editing
          setOpenDialog('edit');
        }}
        onDelete={handleDeleteLocation}
      />

      {preview && !isEditing && openDialog !== 'shortcuts' && preview.location.id !== openWish?.id && (
        <PlacePreview
          key={preview.location.id}
          location={preview.location}
          anchor={preview.anchor}
          isTouch={preview.isTouch}
          onOpen={() => select(preview.location)}
          onClose={closePreview}
        />
      )}

      {openDialog === 'form' && (
        <LocationForm onClose={() => setOpenDialog(null)} onSave={handleAddLocation} />
      )}
      {openDialog === 'edit' && selected && (
        <LocationForm location={locations.find(location => location.id === selected.id)} onClose={() => setOpenDialog(null)} onSave={handleEditLocation} />
      )}
      {openDialog === 'wishes' && (
        <WishPanel
          wishes={wishes}
          openId={openWish?.id}
          onOpen={showWish}
          onAdd={handleAddWish}
          onVisited={() => setOpenDialog('visited')}
          onEditNote={handleEditWishNote}
          onDelete={handleDeleteWish}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {openDialog === 'visited' && openWish && (
        <LocationForm
          location={asMemory(locations.find(location => location.id === openWish.id))}
          heading={t('wishes.visitedTitle', { city: splitName(openWish.name).city })}
          onClose={() => setOpenDialog(current => (current === 'visited' ? 'wishes' : current))}
          onSave={handleWishVisited}
        />
      )}
      {openDialog === 'settings' && (
        <SettingsPanel onClose={() => setOpenDialog(null)} onShowShortcuts={() => setOpenDialog('shortcuts')} />
      )}
      {openDialog === 'shortcuts' && <ShortcutsPanel onClose={() => setOpenDialog('settings')} />}
    </div>
  );
}

function App() {
  return (
    <LanguageProvider>
      <FontSizeProvider>
        <GlobeSettingsProvider>
          <TagProvider>
            <MainApp />
          </TagProvider>
        </GlobeSettingsProvider>
      </FontSizeProvider>
    </LanguageProvider>
  );
}

export default App;
