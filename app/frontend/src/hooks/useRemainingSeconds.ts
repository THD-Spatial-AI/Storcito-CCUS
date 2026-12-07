import { useEffect, useState } from "react";

/** live seconds left */
export function useRemainingSeconds(getRemainingSeconds: () => number, enabled: boolean): number {
	const [seconds, setSeconds] = useState(0);

	useEffect(() => {
		if (!enabled) return;
		let frame = 0;
		let lastTick = 0;
		// once per second
		const tick = (timestamp: number) => {
			if (timestamp - lastTick > 1000) {
				setSeconds(getRemainingSeconds());
				lastTick = timestamp;
			}
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [enabled, getRemainingSeconds]);

	return seconds;
}
