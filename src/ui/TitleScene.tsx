import { useEffect, useRef } from "react";
import { drawFrame, createAnim, RenderData, MOBILE_CANVAS_W, MOBILE_CANVAS_H } from "../pixel/renderer";

// A live, dimmed concert scene behind the title screen, drawn with the game's own renderer.

interface Props { map: number[][]; venueKey: string; avatarId: string; }

export default function TitleScene({ map, venueKey, avatarId }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    const anim = createAnim();
    anim.lastDir = "up";
    const data: RenderData = {
      venueKey, map, playerPos: { x: 10, y: 5 }, guards: [], wooks: [], dealers: [],
      avatarId, coneSet: new Set(), phase: { name: "Headliner", headyMult: 1.5, isHeadliner: true }, phaseProgress: 0.5,
      messages: [], messageSeq: 0, paused: false, targets: [], mentor: null, bubbles: [], attract: true,
    };
    let raf = 0;
    const loop = () => { drawFrame(ctx, data, anim); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [map, venueKey, avatarId]);

  return (
    <canvas ref={canvasRef} width={MOBILE_CANVAS_W} height={MOBILE_CANVAS_H} aria-hidden="true"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", imageRendering: "pixelated", opacity: 0.5, pointerEvents: "none" }} />
  );
}
