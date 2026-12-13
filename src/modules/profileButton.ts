import { hookFunction, HookPriority } from "zois-core/mod-sdk";
import { getCurrentSubscreen, setSubscreen } from "zois-core/ui";
import { createElement, ShieldCheck } from "lucide";
import { PROFILE_BUTTON_POSITION, MOD_NAME } from "src/constants";
import { InspectorSubscreen } from "subscreens/inspectorSubscreen";
import { modStorage } from "./storage";

let shieldIconDataUrl: string | null = null;

function getIconDataUrl(): string {
    if (!shieldIconDataUrl) {
        const svg = createElement(ShieldCheck);
        svg.setAttribute("stroke", "#1976d2");
        svg.setAttribute("fill", "#e3f2fd");
        svg.setAttribute("width", "64");
        svg.setAttribute("height", "64");
        const serializer = new XMLSerializer();
        shieldIconDataUrl = "data:image/svg+xml," + encodeURIComponent(serializer.serializeToString(svg));
    }
    return shieldIconDataUrl;
}

const PROFILE_BUTTON_ID = "qoc-information-sheet-inspector";

/**
 * Checks whether the QoC Addon Inspector button should be offered on InformationSheet.
 */
function canShowProfileButton(C: Character | null = InformationSheetSelection): boolean {
    if (!modStorage.inspector.showProfileButton) {
        return false;
    }
    if (!C) {
        return false;
    }
    // NPCs and offline characters cannot answer an inspection request
    if (typeof C.IsPlayer === "function" && typeof C.IsOnline === "function" && !C.IsPlayer() && !C.IsOnline()) {
        return false;
    }

    const win = window as any;

    // Don't offer it if another mod's full subscreen/remote window is open
    if (win.bcx?.inBcxSubscreen && win.bcx.inBcxSubscreen()) return false;
    if (win.LSCG_REMOTE_WINDOW_OPEN) return false;
    if (win.LITTLISH_CLUB?.inModSubscreen && win.LITTLISH_CLUB.inModSubscreen()) return false;
    if (win.MPA?.menuLoaded) return false;

    // Don't offer it if a zois-core subscreen is currently active
    if (getCurrentSubscreen() !== null) return false;

    return true;
}

function openInspector(target: Character | null): void {
    if (typeof InformationSheetUnload === "function") {
        InformationSheetUnload();
    }
    setSubscreen(new InspectorSubscreen(target));
}

/**
 * Initializes hooks for InformationSheet to offer the QoC Addon Inspector button.
 *
 * From R134 the InformationSheet is a DOM screen laid over the canvas, and its
 * InformationSheetClick handler is empty, so a button drawn on the canvas is hidden
 * and can never be clicked. The button is added to the sheet's own DOM menu bar instead.
 */
export function initProfileButton(): void {
    if (typeof InformationSheetMenuButtons === "function" && typeof InformationSheetMenuButton === "function") {
        hookFunction("InformationSheetMenuButtons", HookPriority.ADD_BEHAVIOR, (args, next) => {
            const buttons = next(args);
            try {
                const C = args[0] as Character;
                if (Array.isArray(buttons) && canShowProfileButton(C) && !buttons.some(b => b?.id === PROFILE_BUTTON_ID)) {
                    buttons.push(InformationSheetMenuButton(
                        PROFILE_BUTTON_ID,
                        () => openInspector(C),
                        getIconDataUrl(),
                        `${MOD_NAME} - Addon Inspector`
                    ));
                }
            } catch (e) {
                console.warn(`[${MOD_NAME}] Failed to add InformationSheet button:`, e);
            }
            return buttons;
        });
    } else {
        // Pre-R134 canvas InformationSheet
        hookFunction("InformationSheetRun", HookPriority.ADD_BEHAVIOR, (args, next) => {
            const ret = next(args);
            if (canShowProfileButton()) {
                DrawButton(...PROFILE_BUTTON_POSITION, "", "White", getIconDataUrl(), `${MOD_NAME} - Addon Inspector`);
            }
            return ret;
        });
        hookFunction("InformationSheetClick", HookPriority.OBSERVE, (args, next) => {
            if (canShowProfileButton() && MouseIn(...PROFILE_BUTTON_POSITION)) {
                openInspector(InformationSheetSelection);
                return;
            }
            return next(args);
        });
    }

    hookFunction("InformationSheetRun", HookPriority.TOP, (args, next) => {
        const subscreen = getCurrentSubscreen();
        if (subscreen instanceof InspectorSubscreen) {
            return subscreen.run();
        }
        return next(args);
    });

    hookFunction("InformationSheetClick", HookPriority.OBSERVE, (args, next) => {
        const subscreen = getCurrentSubscreen();
        if (subscreen instanceof InspectorSubscreen) {
            return subscreen.click();
        }
        return next(args);
    });

    hookFunction("InformationSheetResize", HookPriority.OBSERVE, (args, next) => {
        const subscreen = getCurrentSubscreen();
        if (subscreen instanceof InspectorSubscreen) {
            return subscreen.resize();
        }
        return next(args);
    });

    hookFunction("InformationSheetExit", HookPriority.OBSERVE, (args, next) => {
        const subscreen = getCurrentSubscreen();
        if (subscreen instanceof InspectorSubscreen) {
            return subscreen.exit();
        }

        return next(args);
    });
}
