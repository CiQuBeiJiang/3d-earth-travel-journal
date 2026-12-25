import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Eye, EyeOff, Search, Share2, SlidersHorizontal } from 'lucide-react';
import BackupReminder, { SyncReminder } from './components/BackupReminder';
import Earth from './components/Earth';
import LocationDetails from './components/LocationDetails';
import MusicButton from './components/MusicButton';
import OnThisDay from './components/OnThisDay';
import PhotoDrop from './components/PhotoDrop';
import PlacePreview from './components/PlacePreview';
import SearchPanel from './components/SearchPanel';
import SettingsPanel from './components/SettingsPanel';
import ShortcutsPanel from './components/ShortcutsPanel';
import SharePanel from './components/share/SharePanel';
import Timeline from './components/Timeline';
import TripFilm from './components/TripFilm';
import TripForm from './components/TripForm';
import TripPanel from './components/TripPanel';
import WishPanel from './components/WishPanel';
import { FontSizeProvider } from './contexts/FontSizeContext';
import { GlobeSettingsProvider, useGlobeSettings } from './contexts/GlobeSettingsContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { TagProvider, useTags } from './contexts/TagContext';
import { isUntouchedSample, localizeSample } from './data/travelData';
import { storage } from './storage';
import { getStatus, subscribe, syncNow } from './storage/account';
import { getBackupStatus, needsBackup } from './storage/backupStatus';
import { dateValue, parseDate, sortByDate, splitName, withName } from './utils/locations';
import { FLIGHT_TIME } from './utils/film';
import { loadCities, localizeName } from './utils/placeNames';
import { assignTrip, groupTrips, tripOf } from './utils/trips';
import './App.css';

// The editor is a quarter of the code, so the globe does not wait for it
const loadLocationForm = () => import('./components/LocationForm');
const LocationForm = lazy(loadLocationForm);
const loadPhotoImport = () => import('./components/PhotoImport');
const PhotoImport = lazy(loadPhotoImport);

const RESYNC_AFTER = 5 * 60 * 1000; // ms; how old the last look at the online copy may get

const HINT_KEY = 'app-hint-seen';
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
  const [openDialog, setOpenDialog] = useState(null); // 'form' | 'edit' | 'newTrip' | 'editTrip' | 'import' | 'settings' | 'shortcuts' | 'share' | 'search' | 'wishes' | 'visited'
  const [preview, setPreview] = useState(null); // { location, anchor, isTouch }
  const [backupStatus, setBackupStatus] = useState(getBackupStatus);
  const [draftPlace, setDraftPlace] = useState(null); // where the memory being written is, for the globe to fly to
  const [importFiles, setImportFiles] = useState([]); // photos dropped on the globe
  const [importStops, setImportStops] = useState(null); // the places found in them, for the globe to show
  const [journey, setJourney] = useState(null); // { stops, index } while playing
  const [route, setRoute] = useState([]); // stops of the latest journey; its arcs fade out after the end
  const [film, setFilm] = useState(null); // { title, stops, stop, isPaused } while a trip fills the screen
  const [openTripName, setOpenTripName] = useState(null);
  const [lastStopId, setLastStopId] = useState(null); // the stop just closed, to return to in the trip

  const [arrival, setArrival] = useState(null); // the latest place, while the globe turns to it on opening
  const [showHint, setShowHint] = useState(() => !localStorage.getItem(HINT_KEY));
  const [searchQuery, setSearchQuery] = useState('');
  const [isFromSearch, setIsFromSearch] = useState(false); // closing what is open leads back to the results

  const [cities, setCities] = useState([]); // place names in both languages

  const earthRef = useRef(null);

  const { t, language } = useLanguage();
  const { tags, loadTags } = useTags();
  const { globeSettings } = useGlobeSettings();

  const { mode, sync } = useSyncExternalStore(subscribe, getStatus);
  const [loadedMode, setLoadedMode] = useState(null); // whose memories are on screen
  const canEdit = isLoaded && mode === loadedMode && mode !== 'visitor';

  const saveCount = useRef(0);
  const isOpening = useRef(true);
  const loadLocations = useCallback(async () => {
    const forMode = getStatus().mode;
    try {
      let data;
      let savesBefore;
      do { // again if something was saved meanwhile, or that would be missing on screen
        savesBefore = saveCount.current;
        data = await storage.getLocations();
      } while (savesBefore !== saveCount.current);
      const loaded = data.map(withName);
      setLocations(loaded);
      if (isOpening.current) setArrival(sortByDate(loaded.filter(location => !location.wish && dateValue(location) !== null)).at(-1) ?? null);
      isOpening.current = false;
      setBackupStatus(getBackupStatus());
      setLoadFailed(false);
    } catch (error) {
      console.error('Failed to load locations:', error);
      setLoadFailed(true);
    }
    setLoadedMode(forMode);
    setIsLoaded(true);
  }, []);

  // The first touch takes over: no more turning by itself, and the hint has done its job
  useEffect(() => {
    if (!arrival && !showHint) return;
    const events = ['pointerdown', 'wheel', 'keydown', 'dragenter'];
    const takeOver = () => {
      setArrival(null);
      setShowHint(false);
      localStorage.setItem(HINT_KEY, 'true');
    };
    events.forEach(name => window.addEventListener(name, takeOver, { capture: true, passive: true }));
    return () => events.forEach(name => window.removeEventListener(name, takeOver, { capture: true }));
  }, [arrival, showHint]);
  const endArrival = useCallback(() => setArrival(null), []);

  useEffect(() => {
    if (!mode) return;
    let isCurrent = true;
    const load = async () => {
      await Promise.all([loadLocations(), loadTags()]);
      if (!isCurrent || mode !== 'owner') return;
      const { downloaded } = await syncNow();
      if (isCurrent && downloaded) await Promise.all([loadLocations(), loadTags()]);
    };
    load();
    return () => { isCurrent = false; };
  }, [mode, loadLocations, loadTags]);

  // Picks up changes from other devices, and retries what could not be sent
  useEffect(() => {
    if (mode !== 'owner') return;
    const resync = async () => {
      const last = getStatus().sync;
      if (document.hidden || last?.state === 'busy') return;
      if (last?.state === 'done' && Date.now() - last.at < RESYNC_AFTER) return;
      const { downloaded } = await syncNow();
      if (downloaded) await Promise.all([loadLocations(), loadTags()]);
    };
    window.addEventListener('online', resync);
    document.addEventListener('visibilitychange', resync);
    return () => {
      window.removeEventListener('online', resync);
      document.removeEventListener('visibilitychange', resync);
    };
  }, [mode, loadLocations, loadTags]);

  useEffect(() => {
    // Fetched ahead: once a newer version is online, this page could no longer get it
    Promise.all([loadLocationForm(), loadPhotoImport()]).catch(error => console.error('Failed to load the editor:', error));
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
  const memories = useMemo(
    () => locations.filter(location => !location.wish).map(location => localizeSample(location, language)),
    [locations, language]
  );
  // For display only: names follow the interface language, the stored ones stay as typed
  const allLocations = useMemo(
    () => sortByDate(memories).map(location => ({
      ...location,
      name: localizeName(location, language, cities),
      title: location.title === location.name ? '' : location.title // only repeats the name
    })),
    [memories, language, cities]
  );
  const wishes = useMemo(
    () => locations.filter(location => location.wish)
      .map(wish => ({ ...wish, name: localizeName(wish, language, cities) })),
    [locations, language, cities]
  );
  const taggedLocations = useMemo(
    () => (currentTag ? allLocations.filter(location => location.tags?.includes(currentTag)) : allLocations),
    [allLocations, currentTag]
  );
  const ownMemories = useMemo(() => allLocations.filter(location => !isUntouchedSample(location)), [allLocations]);
  const trips = useMemo(() => groupTrips(allLocations), [allLocations]);
  const tripNames = trips.map(({ name }) => name);
  // An open trip has the globe to itself; the timeline keeps showing everything
  const openTrip = trips.find(({ name }) => name === openTripName) || null;
  const visibleLocations = openTrip?.stops ?? taggedLocations;

  // The globe attaches its 3D objects to whatever it is given, and those cannot be saved
  const markers = useMemo(() => visibleLocations.map(location => ({ ...location })), [visibleLocations]);
  const isWishing = openDialog === 'wishes' || openDialog === 'visited';
  // A journey or a tag is about places already visited
  const showWishes = globeSettings.wishes === 'show' && (isWishing || (!journey && !currentTag && !openTrip));
  const openWish = (isWishing && wishes.find(wish => wish.id === openWishId)) || null;
  const visitedMemory = useMemo(() => {
    const wish = locations.find(location => location.id === openWish?.id);
    return wish && asMemory(wish);
  }, [locations, openWish?.id]);
  // Turned off, only the one opened from the list still shows
  const wishMarkers = useMemo(
    () => wishes.filter(wish => showWishes || wish === openWish).map(wish => ({ ...wish })),
    [showWishes, wishes, openWish]
  );

  const lights = useMemo(() => (importStops ? [...wishMarkers, ...importStops] : wishMarkers), [wishMarkers, importStops]);

  const selectedIndex = visibleLocations.findIndex(location => location.id === selectedId);
  const selected = visibleLocations[selectedIndex] || null;

  const select = useCallback(location => {
    setJourney(null);
    setPreview(null);
    setSelectedId(location?.id ?? null);
    setOpenTripName(name => (location && tripOf(location) === name ? name : null)); // stay in the trip among its stops
    setOpenDialog(null); // the details take the place of the settings
    setIsFromSearch(false);
  }, []);
  const showTrip = useCallback(name => {
    setJourney(null);
    setPreview(null);
    setActiveTag(null); // show every stop
    setLastStopId(selectedId);
    setSelectedId(null);
    setOpenTripName(name);
    setOpenDialog(null);
  }, [selectedId]);
  // Closes one level: a stop leads back to its open trip, a search result to the search
  const goBack = useCallback(() => {
    if (openTripName !== null && selectedId !== null) {
      showTrip(openTripName);
    } else {
      select(null);
      if (isFromSearch && (openTripName !== null || selectedId !== null)) setOpenDialog('search');
    }
  }, [select, showTrip, openTripName, selectedId, isFromSearch]);
  // Moves on from a search result without losing the way back
  const selectNext = location => {
    select(location);
    setIsFromSearch(isFromSearch);
  };

  const showWish = useCallback(wish => {
    setJourney(null);
    setPreview(null);
    setSelectedId(null);
    setOpenTripName(null);
    setOpenWishId(wish?.id ?? null);
    setOpenDialog('wishes');
    setIsFromSearch(false);
  }, []);

  const openSearch = useCallback(() => {
    select(null);
    setSearchQuery('');
    setOpenDialog('search');
  }, [select]);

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

  const canSearch = locations.length > 0;
  useEffect(() => {
    const handleKeyDown = event => {
      if (event.target.closest?.('input, textarea, select')) return;
      if (openDialog || film) return; // dialogs and the film handle their own keys

      if (event.key.toLowerCase() === 'h' && !event.altKey) {
        event.preventDefault();
        setIsImmersive(previous => !previous);
      } else if (event.key === 'Escape') {
        goBack();
      } else if (event.code === 'Space' && !event.target.closest?.('button')) {
        event.preventDefault();
        setIsRotating(previous => !previous);
      } else if (event.key === '/' && canSearch && !isImmersive) {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openDialog, film, goBack, openSearch, canSearch, isImmersive]);

  // Show a change only once it is stored, so nothing on screen can vanish on reload
  const updateLocations = async newLocations => {
    const { success } = await storage.saveLocations(newLocations);
    if (success) {
      saveCount.current++;
      setLocations(newLocations);
      setBackupStatus(getBackupStatus());
      if (mode === 'owner') {
        syncNow().then(({ downloaded }) => downloaded && Promise.all([loadLocations(), loadTags()]));
      }
    }
    return success;
  };

  const handleAddLocation = async location => {
    if (!await updateLocations([...locations, location])) throw new Error(t('locationForm.saveFailed'));
    setActiveTag(null); // the new place may not carry the current tag
    select(location);
  };

  const openImport = files => {
    select(null);
    setImportFiles(files);
    setOpenDialog('import');
  };

  const handleImport = async newMemories => {
    if (!await updateLocations([...locations, ...newMemories])) throw new Error(t('photoImport.saveFailed'));
    setActiveTag(null); // the new places carry no tags
    const names = new Set(newMemories.map(tripOf));
    const [name] = names;
    if (name && names.size === 1) showTrip(name);
    else select(newMemories.length === 1 ? newMemories[0] : null);
  };

  const handleEditLocation = async location => {
    const updated = locations.map(existing => (existing.id === location.id ? location : existing));
    if (!await updateLocations(updated)) throw new Error(t('locationForm.saveFailed'));
    if (currentTag && !location.tags?.includes(currentTag)) setActiveTag(null); // keep it on screen
    if (tripOf(location) !== openTripName) setOpenTripName(null);
  };

  const handleDeleteLocation = async id => {
    if (await updateLocations(locations.filter(location => location.id !== id))) goBack();
    else window.alert(t('locationDetails.deleteFailed'));
  };

  const handleSaveTrip = async ({ name, ids }) => {
    const previousName = openDialog === 'editTrip' ? openTripName : null;
    if (!await updateLocations(assignTrip(locations, { name, ids, previousName }))) throw new Error(t('trips.saveFailed'));
    showTrip(name);
  };

  const handleDisbandTrip = async () => {
    const updated = assignTrip(locations, { ids: [], previousName: openTripName });
    if (!await updateLocations(updated)) throw new Error(t('trips.saveFailed'));
    select(null);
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
    setLastStopId(null);
    setRoute(visibleLocations);
    setJourney({ stops: visibleLocations, index: 0 });
    setSelectedId(visibleLocations[0].id);
  };

  const watchFilm = () => {
    setJourney(null);
    setPreview(null);
    setRoute(visibleLocations);
    setFilm({ title: openTrip?.name ?? t('film.allPlaces'), stops: visibleLocations, stop: -1, isPaused: false });
    // Not possible on iPhones, where the film fills the page instead
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const setFilmStop = useCallback(stop => setFilm(current => current && { ...current, stop }), []);
  const setFilmPaused = useCallback(isPaused => setFilm(current => current && { ...current, isPaused }), []);
  const endFilm = useCallback(() => {
    setFilm(null);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);
  // Escape leaves the full screen without telling the page about the key
  const isFilming = film !== null;
  useEffect(() => {
    if (!isFilming) return;
    const handleFullscreen = () => { if (!document.fullscreenElement) endFilm(); };
    document.addEventListener('fullscreenchange', handleFullscreen);
    return () => document.removeEventListener('fullscreenchange', handleFullscreen);
  }, [isFilming, endFilm]);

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

  const isEditing = ['form', 'edit', 'visited', 'newTrip', 'editTrip', 'import'].includes(openDialog);
  const isBare = isImmersive || isFilming; // only the globe
  const showDetails = selected !== null && !isBare && !openDialog;
  const showTripPanel = openTrip !== null && selected === null && !isBare && !openDialog;
  const hasPanel = showDetails || showTripPanel || openDialog !== null;
  const className = ['app-container', hasPanel && 'has-details', ['form', 'edit', 'visited', 'import'].includes(openDialog) && 'is-writing', isImmersive && 'is-immersive', isFilming && 'is-filming', film?.stops[film.stop] && 'is-at-stop'].filter(Boolean).join(' ');

  return (
    <div className={className}>
      <Earth
        ref={earthRef}
        markers={markers}
        wishes={lights}
        route={route}
        journeyStop={film?.stop ?? journey?.index ?? null}
        flightTime={film ? FLIGHT_TIME : null}
        isPaused={film?.isPaused}
        onMarkerClick={(location, anchor) => { if (!isEditing) pick(location, anchor); }}
        onMarkerHover={(location, anchor) => showPreview(isEditing ? null : location, anchor)}
        onCountriesChange={setCountryCount}
        autoRotate={isRotating && !film && !selected && !openTrip && !openWish && !draftPlace && !importStops && !preview && !arrival}
        arrival={arrival}
        onArrived={endArrival}
        focusedLocation={film ? film.stops[film.stop] : draftPlace ?? openWish ?? selected}
        focusedTrip={film?.stops ?? importStops ?? openTrip?.stops}
        layout={film ? 'film' : isImmersive ? 'full' : hasPanel ? 'details' : 'home'}
      />

      {!isBare && (
        <header className="app-header">
          <h1>{t('app.title')}</h1>
          {count > 0 && <p>{summary}</p>}
          {canEdit && !loadFailed && (
            <button type="button" className="app-wishes" onClick={() => showWish(null)}>
              {wishes.length ? t(wishes.length === 1 ? 'wishes.one' : 'wishes.count', { count: wishes.length }) : t('wishes.start')}
            </button>
          )}
          {loadFailed && <p role="alert">{t('app.loadFailed')}</p>}
        </header>
      )}

      {!window.electronAPI && !isBare && !hasPanel && !journey && mode === 'local' && needsBackup(backupStatus) && (
        <BackupReminder status={backupStatus} onChange={() => setBackupStatus(getBackupStatus())} />
      )}
      {!isBare && !hasPanel && !journey && mode === 'owner' && sync?.state === 'failed' && <SyncReminder onRetry={syncNow} />}

      {showHint && count > 0 && !isBare && !hasPanel && !preview && <p className="app-hint">{t('app.hint')}</p>}

      {canEdit && globeSettings.onThisDay === 'show' && !showHint && !isBare && !hasPanel && !journey && (
        <OnThisDay
          locations={ownMemories}
          onOpen={location => {
            setActiveTag(null); // it may not carry the current tag
            select(location);
          }}
        />
      )}

      <div className="app-actions">
        {!isImmersive && canSearch && (
          <button
            type="button"
            className="icon-button"
            onClick={openSearch}
            title={t('search.title')}
            aria-label={t('search.title')}
          >
            <Search size={20} />
          </button>
        )}
        {!isImmersive && <MusicButton />}
        <button
          type="button"
          className="icon-button"
          onClick={() => setIsImmersive(!isImmersive)}
          title={t(isImmersive ? 'app.showInterface' : 'app.hideInterface')}
          aria-label={t(isImmersive ? 'app.showInterface' : 'app.hideInterface')}
        >
          {isImmersive ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
        {!isImmersive && count > 0 && (
          <button
            type="button"
            className="icon-button"
            onClick={() => { setPreview(null); setOpenDialog('share'); }}
            title={t('share.footprints')}
            aria-label={t('share.footprints')}
          >
            <Share2 size={20} />
          </button>
        )}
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

      {!isBare && isLoaded && (
        <div className={isEditing ? 'is-paused' : undefined} inert={isEditing}>
          <Timeline
            locations={taggedLocations}
            tags={usedTags}
            activeTag={currentTag}
            onTagChange={tag => { setActiveTag(tag); select(null); }}
            selectedId={selected?.id}
            onSelect={pick}
            onPreview={showPreview}
            openTrip={openTrip?.name}
            onOpenTrip={name => { showTrip(name); setIsFromSearch(false); }}
            onNewTrip={canEdit ? () => { select(null); setOpenDialog('newTrip'); } : null}
            onImport={canEdit ? () => openImport([]) : null}
            isPlaying={journey !== null}
            onPlay={playJourney}
            onWatch={watchFilm}
            onStop={() => setJourney(null)}
            onAdd={canEdit ? () => setOpenDialog('form') : null}
          />
        </div>
      )}

      <LocationDetails
        location={showDetails ? selected : null}
        previous={visibleLocations[selectedIndex - 1]}
        next={selected && visibleLocations[selectedIndex + 1]}
        onSelect={selectNext}
        onOpenTrip={showTrip}
        onClose={goBack}
        canEdit={canEdit}
        onEdit={() => {
          setJourney(null); // stay on this stop while editing
          setOpenDialog('edit');
        }}
        onShare={() => {
          setJourney(null);
          setOpenDialog('share');
        }}
        onDelete={handleDeleteLocation}
      />

      {showTripPanel && (
        <TripPanel
          key={openTrip.name}
          trip={openTrip}
          lastOpenedId={lastStopId}
          onOpenStop={selectNext}
          onPlay={playJourney}
          onWatch={watchFilm}
          onEdit={canEdit ? () => setOpenDialog('editTrip') : null}
          onClose={goBack}
        />
      )}

      {preview && !isEditing && !['shortcuts', 'share'].includes(openDialog) && preview.location.id !== openWish?.id && (
        <PlacePreview
          key={preview.location.id}
          location={preview.location}
          anchor={preview.anchor}
          isTouch={preview.isTouch}
          onOpen={() => select(preview.location)}
          onClose={closePreview}
        />
      )}

      <Suspense fallback={null}>
        {openDialog === 'form' && (
          <LocationForm trips={tripNames} onClose={() => setOpenDialog(null)} onSave={handleAddLocation} onPlaceChange={setDraftPlace} />
        )}
        {openDialog === 'edit' && selected && (
          <LocationForm
            trips={tripNames}
            location={memories.find(location => location.id === selected.id)}
            onClose={() => setOpenDialog(null)}
            onSave={handleEditLocation}
            onPlaceChange={setDraftPlace}
          />
        )}
        {openDialog === 'visited' && visitedMemory && (
          <LocationForm
            trips={tripNames}
            location={visitedMemory}
            suggestedDate={visitedMemory.date}
            heading={t('wishes.visitedTitle', { city: splitName(openWish.name).city })}
            onClose={() => setOpenDialog(current => (current === 'visited' ? 'wishes' : current))}
            onSave={handleWishVisited}
            onPlaceChange={setDraftPlace}
          />
        )}
        {openDialog === 'import' && (
          <PhotoImport
            files={importFiles}
            tripNames={tripNames}
            cities={cities}
            onSave={handleImport}
            onStopsChange={setImportStops}
            onClose={() => setOpenDialog(null)}
          />
        )}
      </Suspense>
      {canEdit && !loadFailed && !isEditing && !film && <PhotoDrop onDrop={openImport} />}
      {(openDialog === 'newTrip' || (openDialog === 'editTrip' && openTrip)) && (
        <TripForm
          trip={openDialog === 'editTrip' ? openTrip : null}
          locations={allLocations}
          tripNames={tripNames}
          onSave={handleSaveTrip}
          onDisband={handleDisbandTrip}
          onClose={() => setOpenDialog(null)}
        />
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
          onClose={() => setOpenDialog(isFromSearch ? 'search' : null)}
        />
      )}
      {openDialog === 'search' && (
        <SearchPanel
          locations={allLocations}
          wishes={wishes}
          trips={trips}
          cities={cities}
          query={searchQuery}
          onQueryChange={setSearchQuery}
          onOpenMemory={location => {
            select(location);
            if (currentTag && !location.tags?.includes(currentTag)) setActiveTag(null); // or it would stay hidden
            setIsFromSearch(true);
          }}
          onOpenTrip={name => { showTrip(name); setIsFromSearch(true); }}
          onOpenWish={wish => { showWish(wish); setIsFromSearch(true); }}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {openDialog === 'settings' && (
        <SettingsPanel onClose={() => { setBackupStatus(getBackupStatus()); setOpenDialog(null); }} onShowShortcuts={() => setOpenDialog('shortcuts')} />
      )}
      {openDialog === 'share' && (
        <SharePanel
          key={selected?.id ?? 'footprints'}
          memory={selected}
          locations={visibleLocations}
          takeSnapshot={options => earthRef.current.takeSnapshot(options)}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {film && (
        <TripFilm
          title={film.title}
          stops={film.stops}
          isPaused={film.isPaused}
          onPausedChange={setFilmPaused}
          onStopChange={setFilmStop}
          onExit={endFilm}
        />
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
