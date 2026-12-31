import { useEffect, useRef, useState } from "react";
export function useGps(
  track: boolean,
  ok: PositionCallback,
  fail: PositionErrorCallback,
) {
  const id = useRef<number>(),
    [running, run] = useState(false);
  const cb = useRef(ok);
  cb.current = ok;
  function stop() {
    if (id.current != null) navigator.geolocation.clearWatch(id.current);
    id.current = undefined;
    run(false);
  }
  function locate() {
    stop();
    const options = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };
    if (!navigator.geolocation) {
      fail({ code: 2 } as GeolocationPositionError);
      return;
    }
    if (track) {
      run(true);
      id.current = navigator.geolocation.watchPosition(
        (p) => cb.current(p),
        (e) => {
          stop();
          fail(e);
        },
        options,
      );
    } else navigator.geolocation.getCurrentPosition(ok, fail, options);
  }
  useEffect(() => {
    if (!track) stop();
    return stop;
  }, [track]);
  return { locate, stop, running };
}
