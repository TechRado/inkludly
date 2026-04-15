import { useState, useEffect } from "react";
import { Clock } from "lucide-react";

interface LiveTimerProps {
  startTime: string; // ISO timestamp
  className?: string;
}

const LiveTimer = ({ startTime, className = "" }: LiveTimerProps) => {
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    const start = new Date(startTime).getTime();

    const tick = () => {
      const diff = Math.max(0, Date.now() - start);
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setElapsed(
        `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
      );
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startTime]);

  return (
    <div className={`flex items-center gap-2 font-mono ${className}`}>
      <Clock className="w-4 h-4 animate-pulse" />
      <span className="text-2xl font-black tracking-wider tabular-nums">{elapsed}</span>
    </div>
  );
};

export default LiveTimer;
