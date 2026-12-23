// from https://usehooks.com/useLocalStorage/
import React, { useState } from 'react'

export function useSessionStorage(key, initialValue) {
  // State to store our value
  // Pass initial state function to useState so logic is only executed once
  const [storedValue, setStoredValue] = useState(() => {
    try {
      // Get from session storage by key
      const item = window.sessionStorage.getItem(key);
      // Parse stored json or if none return initialValue
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      // If error also return initialValue
      console.log(error);
      return initialValue;
    }
  });

  // Return a wrapped version of useState's setter function that ...
  // ... persists the new value to sessionStorage.
  const setValue = value => {
    try {
      // Allow value to be a function so we have same API as useState
      const valueToStore =
        value instanceof Function ? value(storedValue) : value;
      // Save state
      setStoredValue(valueToStore);
      // Save to session storage
      window.sessionStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      // A more advanced implementation would handle the error case
      console.log(error);
    }
  };

  return [storedValue, setValue];
}

// load a component only when it's needed, so it doesn't slow down startup.
// it's also fetched once the browser is idle, so opening it later is immediate
export function lazyWithPreload(load) {
  const preload = () => load().catch(() => {})
  if (window.requestIdleCallback) {
    window.requestIdleCallback(preload)
  } else {
    setTimeout(preload, 2000)
  }
  return React.lazy(load)
}
