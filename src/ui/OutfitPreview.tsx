import { useEffect, useRef } from "react";
import { outfitSprite } from "../pixel/renderer";
import { Outfit } from "../outfit";

/** The player's sprite, big, with the current outfit. Turns around every few seconds. */
export default function OutfitPreview({ avatarId, outfit }: { avatarId: string; outfit: Outfit }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = ref.current;
      if (!c) return;
      const g = c.getContext("2d");
      if (g) {
        g.imageSmoothingEnabled = false;
        g.clearRect(0, 0, c.width, c.height);
        const t = Date.now();
        const poses = ["down", "down", "right", "up", "left", "down"] as const;
        const pose = poses[Math.floor(t / 1200) % poses.length];
        g.drawImage(outfitSprite(avatarId, outfit, pose, 0), 0, 0, c.width, c.height);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [avatarId, outfit]);
  return <canvas ref={ref} width={128} height={128} style={{ width: 128, height: 128, imageRendering: "pixelated", background: "#15101a", border: "2px solid #ff40d0" }} />;
}
