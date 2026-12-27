import {createHash} from "node:crypto";
import {copyFileSync,mkdirSync,readFileSync,writeFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {dirname,join} from "node:path";

const dir=dirname(createRequire(import.meta.url).resolve("@mediapipe/tasks-vision"));
const output="public/pose";
mkdirSync(output,{recursive:true});
const path=join(output,"pose.task");
const hash="59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a";
const valid=bytes=>createHash("sha256").update(bytes).digest("hex")===hash;
if(!existsSync(path)||!valid(readFileSync(path))){
 const file=execFileSync("curl",["--fail","--location","--max-time","90","https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"],{maxBuffer:12000000});
 if(!valid(file))throw Error("Unexpected pose model checksum");
 writeFileSync(path,file);
}
const wasm = "vision_wasm_internal.wasm";
copyFileSync(join(dir, "wasm", wasm), join(output, wasm));

// MediaPipe writes this one startup notice to stderr. Next dev treats stderr
// as a console error. Route it locally without changing the browser console.
const loader = "vision_wasm_internal.js";
const source = readFileSync(join(dir, "wasm", loader), "utf8");
const stderr = "err(UTF8ArrayToString(tty.output));";
if (!source.includes(stderr)) {
  console.warn("MediaPipe loader changed. Keeping its original logging.");
}
const fixed = source.replaceAll(stderr, `// Modified by SaathSet to classify the XNNPACK startup notice.
        const message = UTF8ArrayToString(tty.output);
        if (message.trim() === "INFO: Created TensorFlow Lite XNNPACK delegate for CPU.") {
          console.info(message);
        } else {
          err(message);
        }`);
writeFileSync(join(output, loader), fixed);
for(const file of ["LICENSE","NOTICE"])copyFileSync(join(dir,file),join(output,file));
console.log("Pose model verified and runtime copied.");
