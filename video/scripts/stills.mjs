// One still per scene at its midpoint, plus three extra frames, into out/stills/.
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { SCENES } from "../src/timeline.ts";

mkdirSync("out/stills", { recursive: true });
const shots = SCENES.map((s) => [`${s.id}`, s.start + Math.floor(s.duration / 2)]);
shots.push(["extra_factory_busy", 1650], ["extra_chart", 2750], ["extra_close", 3560]);
for (const [name, frame] of shots) {
  execFileSync("npx", ["remotion", "still", "ETLighthouse", `out/stills/${name}.png`, `--frame=${frame}`], { stdio: "ignore" });
  console.log(`${name} @ ${frame}`);
}
