type GoogleMapsApi = {
  maps: {
    importLibrary: (name: string) => Promise<unknown>;
    Map: new (element: HTMLElement, options: Record<string, unknown>) => any;
    LatLng: new (lat: number, lng: number) => any;
    OverlayView: new () => any;
    event: { addListener: (target: any, name: string, callback: (event: any) => void) => any };
  };
};

declare global {
  interface Window { google?: GoogleMapsApi }
}

let mapsPromise: Promise<GoogleMapsApi> | null = null;

export function loadGoogleMaps(apiKey: string): Promise<GoogleMapsApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("Google Maps is only available in a browser."));
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google);
  if (mapsPromise) return mapsPromise;

  mapsPromise = new Promise<GoogleMapsApi>((resolve, reject) => {
    const callback = `__lyfeGoogleMapsReady_${Date.now()}`;
    const timeout = window.setTimeout(() => {
      delete (window as any)[callback];
      mapsPromise = null;
      reject(new Error("Google Maps did not load. Check the API key, billing, and Maps JavaScript API access."));
    }, 20000);
    (window as any)[callback] = () => {
      window.clearTimeout(timeout);
      resolve(window.google!);
    };
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&loading=async&callback=${callback}`;
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timeout);
      delete (window as any)[callback];
      mapsPromise = null;
      reject(new Error("Google Maps could not be loaded."));
    };
    document.head.appendChild(script);
  });
  return mapsPromise;
}
