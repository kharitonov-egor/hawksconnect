import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const fakes = new URL("./fakes.ts", import.meta.url).href;
const outsideServices = new Set(["apify-client", "@openrouter/sdk", "@supabase/supabase-js"]);

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (outsideServices.has(specifier)) {
            return { url: fakes, shortCircuit: true };
        }

        if (specifier === "next/server") {
            return nextResolve("next/server.js", context);
        }

        if (specifier.startsWith("@/") || specifier.startsWith("./")) {
            const url = specifier.startsWith("@/")
                ? new URL(`${specifier.slice(2)}.ts`, root)
                : new URL(`${specifier}.ts`, context.parentURL);

            if (existsSync(fileURLToPath(url))) {
                return { url: url.href, shortCircuit: true };
            }
        }

        return nextResolve(specifier, context);
    },
});
