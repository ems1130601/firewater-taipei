import { useEffect, useRef, useState } from "react";
export function useGps(
  track: boolean,
  ok: PositionCallback,
  fail: PositionErrorCallback,
) {
  const id = useRef<number>(),
    generation = useRef(0);
  const [running, run] = useState(false),
    [pending, setPending] = useState(false);
  const callbacks = useRef({ ok, fail });
  callbacks.current = { ok, fail };
  function stop() {
    generation.current++;
    if (id.current != null) navigator.geolocation.clearWatch(id.current);
    id.current = undefined;
    run(false);
    setPending(false);
  }
  function locate() {
    stop();
    const request = generation.current;
    const options = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };
    const success: PositionCallback = (p) => {
      if (request !== generation.current) return;
      setPending(false);
      callbacks.current.ok(p);
    };
    const error: PositionErrorCallback = (e) => {
      if (request !== generation.current) return;
      stop();
      callbacks.current.fail(e);
    };
    setPending(true);
    try {
      if (track) {
        run(true);
        id.current = navigator.geolocation.watchPosition(
          success,
          error,
          options,
        );
      } else navigator.geolocation.getCurrentPosition(success, error, options);
    } catch {
      error({ code: 2 } as GeolocationPositionError);
    }
  }
  useEffect(() => stop, [track]);
  return { locate, stop, running, pending };
}
