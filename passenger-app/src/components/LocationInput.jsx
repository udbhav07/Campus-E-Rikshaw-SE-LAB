import React, { useEffect, useId, useRef, useState } from 'react';
import { removeRepeatedNames, searchPlaces } from '../placeSearch';

const MAX_SUGGESTIONS = 6;
const MIN_SEARCH_LETTERS = 3;
const TYPING_PAUSE_MS = 2000; // search only after the passenger stops typing

/**
 * A search box for a place. Suggests nearby places at first, then places that match the typed text.
 */
export default function LocationInput({
  dotClass, placeholder, isActive, onActivate,
  text, onTextChange, onPlaceChosen,
  nearbyPlaces, searchCenter,
}) {
  const listId = useId();
  const inputRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [search, setSearch] = useState({ query: '', places: [], failed: false }); // the last finished search

  // Text that was filled in for the passenger, such as "Pickup selected on map", is not a search.
  const query = isTyping ? text.trim() : '';
  const shouldSearch = query.length >= MIN_SEARCH_LETTERS;

  useEffect(() => {
    if (!shouldSearch) return;

    const request = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(query, searchCenter, request.signal)
        .then((places) => setSearch({ query, places, failed: false }))
        .catch((err) => {
          if (request.signal.aborted) return; // the passenger typed something else
          console.error(err);
          setSearch({ query, places: [], failed: true });
        });
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [query, shouldSearch, searchCenter]);

  const isSearchDone = search.query === query;
  const matchingNearby = nearbyPlaces.filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()));
  const foundPlaces = shouldSearch && isSearchDone ? search.places : [];
  const suggestions = removeRepeatedNames([...matchingNearby, ...foundPlaces]).slice(0, MAX_SUGGESTIONS);

  let message = '';
  if (suggestions.length === 0 && query) {
    if (!shouldSearch) message = 'Keep typing to search';
    else if (!isSearchDone) message = 'Searching...';
    else if (search.failed) message = 'Search is not working. Tap the map instead.';
    else message = 'No places found nearby. Tap the map instead.';
  }

  const open = (event) => {
    event.target.select(); // typing replaces the old text
    onActivate();
    setIsTyping(false);
    setHighlightedIndex(0);
    setIsOpen(true);
  };

  const handleChange = (event) => {
    onTextChange(event.target.value);
    setIsTyping(true);
    setHighlightedIndex(0);
    setIsOpen(true);
  };

  const choose = (place) => {
    inputRef.current.blur(); // closes the list; clicking the box again then reopens it
    setIsTyping(false);
    onPlaceChosen({ lat: place.lat, lng: place.lng }, place.name);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') return setIsOpen(false);
    if (!isOpen || suggestions.length === 0) return;

    if (event.key === 'Enter') {
      choose(suggestions[highlightedIndex] ?? suggestions[0]);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault(); // keep the text cursor where it is
      setHighlightedIndex(Math.min(highlightedIndex + 1, suggestions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex(Math.max(highlightedIndex - 1, 0));
    }
  };

  const showSuggestions = isOpen && suggestions.length > 0;

  return (
    <div className="place-field">
      <div className={isActive ? 'place-input place-input-active' : 'place-input'}>
        <span className={`dot ${dotClass}`} />
        <input
          ref={inputRef} type="text" autoComplete="off" placeholder={placeholder} aria-label={placeholder}
          role="combobox" aria-expanded={showSuggestions} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={showSuggestions ? `${listId}-${highlightedIndex}` : undefined}
          value={text} onChange={handleChange} onKeyDown={handleKeyDown}
          onFocus={open} onBlur={() => setIsOpen(false)}
        />
      </div>

      {isOpen && message && <p className="place-message muted" role="status">{message}</p>}
      {showSuggestions && (
        <ul className="place-list" id={listId} role="listbox" aria-label="Suggested places">
          {suggestions.map((place, index) => (
            <li
              key={place.name} id={`${listId}-${index}`} role="option" aria-selected={index === highlightedIndex}
              onMouseDown={(event) => event.preventDefault()} // keep the focus, or the list closes before the click
              onClick={() => choose(place)}
            >
              {place.name}
              <div className="place-area muted">{place.area}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
