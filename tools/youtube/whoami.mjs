import { myChannel } from "./lib.mjs";
const c = await myChannel({ requireExpected: false });
console.log(`channel: ${c.snippet.title} ${c.snippet.customUrl ?? ""} (${c.id})`);
console.log(`subscribers: ${c.statistics.subscriberCount}, videos: ${c.statistics.videoCount}, madeForKids default: ${c.status.madeForKids ?? "unset"}`);
