ObjC.import("AppKit");

const appName = "桌面图标对齐";
const undoKey = "LastAlignment";

function samePoint(first, second) {
    return first.x === second.x && first.y === second.y;
}

function readDesktop(desktop) {
    return desktop.items().map(item => {
        const id = item.url();
        const point = item.desktopPosition();
        if (typeof id !== "string" || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
            throw new Error("访达暂时无法读取某个图标的位置。请稍后重试。");
        }
        return { id, point, item, name: item.name() };
    });
}

function clusterAxis(items, axis, tolerance) {
    const sorted = items.slice().sort((a, b) => a.point[axis] - b.point[axis]);
    const groups = [];
    for (let start = 0; start < sorted.length;) {
        let end = start + 1;
        // Limit the whole group's span so a chain of small offsets cannot swallow a row.
        while (end < sorted.length &&
               sorted[end].point[axis] - sorted[start].point[axis] <= tolerance) {
            end++;
        }
        const low = sorted[Math.floor((start + end - 1) / 2)].point[axis];
        const high = sorted[Math.floor((start + end) / 2)].point[axis];
        groups.push({center: Math.round((low + high) / 2), members: sorted.slice(start, end)});
        start = end;
    }
    return groups;
}

function alignAxis(items, axis, iconSize, targets) {
    const tolerance = Math.max(10, Math.round(iconSize * 0.72));
    const groups = clusterAxis(items, axis, tolerance);
    const step = iconSize + (axis === "y" ? 32 : 28);
    for (let first = 0; first < groups.length;) {
        let last = first;
        while (last + 1 < groups.length) {
            const gap = groups[last + 1].center - groups[last].center;
            if (gap < Math.max(iconSize, step * 0.75) || gap > step * 1.3) break;
            last++;
        }
        // Keep the endpoints and blank space between separate runs of icons.
        const span = groups[last].center - groups[first].center;
        for (let index = first; index <= last; index++) {
            const center = first === last ? groups[first].center :
                Math.round(groups[first].center + span * (index - first) / (last - first));
            for (const item of groups[index].members) targets.get(item.id)[axis] = center;
        }
        first = last + 1;
    }
}

function overlaps(first, second, size) {
    return Math.abs(first.x - second.x) < size && Math.abs(first.y - second.y) < size;
}

function collisions(items, targets, iconSize) {
    const conflicts = new Set();
    for (let index = 0; index < items.length; index++) {
        const first = items[index];
        const firstTarget = targets.get(first.id);
        for (let other = index + 1; other < items.length; other++) {
            const second = items[other];
            const secondTarget = targets.get(second.id);
            const moved = !samePoint(first.point, firstTarget) || !samePoint(second.point, secondTarget);
            if (moved && (samePoint(firstTarget, secondTarget) ||
                (overlaps(firstTarget, secondTarget, iconSize) &&
                 !overlaps(first.point, second.point, iconSize)))) {
                conflicts.add(first.id);
                conflicts.add(second.id);
            }
        }
    }
    return conflicts;
}

function planAlignment(items, iconSize) {
    const targets = new Map(items.map(({id, point}) => [id, {x: point.x, y: point.y}]));
    alignAxis(items, "x", iconSize, targets);
    alignAxis(items, "y", iconSize, targets);

    const skipped = new Set();
    for (;;) {
        const conflicts = collisions(items, targets, iconSize);
        if (conflicts.size === 0) break;
        for (const item of items) {
            if (!conflicts.has(item.id)) continue;
            targets.set(item.id, item.point);
            skipped.add(item.id);
        }
    }

    const moves = items
        .filter(item => !samePoint(item.point, targets.get(item.id)))
        .map(item => ({id: item.id, before: item.point, after: targets.get(item.id)}));
    return { moves, skipped: skipped.size };
}

function planUndo(items, saved, iconSize) {
    const byId = new Map(items.map(item => [item.id, item]));
    const moves = [];
    const skipped = new Set();
    for (const move of saved.moves) {
        const item = byId.get(move.id);
        if (!item || !samePoint(item.point, move.after)) {
            skipped.add(move.id);
            continue;
        }
        moves.push({id: move.id, before: move.after, after: move.before});
    }
    let restorable = moves;
    for (;;) {
        const targets = new Map(items.map(item => [item.id, item.point]));
        for (const move of restorable) targets.set(move.id, move.after);
        const conflicts = collisions(items, targets, iconSize);
        if (conflicts.size === 0) break;
        restorable = restorable.filter(move => {
            if (!conflicts.has(move.id)) return true;
            skipped.add(move.id);
            return false;
        });
    }
    return {moves: restorable, skipped: skipped.size};
}

function dialog(message, buttons, defaultButton) {
    const host = Application.currentApplication();
    host.includeStandardAdditions = true;
    host.activate();
    return host.displayDialog(message, {
        withTitle: appName,
        buttons,
        defaultButton,
        cancelButton: buttons[0],
    }).buttonReturned;
}

function notice(message) {
    const host = Application.currentApplication();
    host.includeStandardAdditions = true;
    host.activate();
    host.displayDialog(message, {withTitle: appName, buttons: ["好"], defaultButton: "好"});
}

function undoDefaults() {
    const identifier = "local.codex.desktop-align";
    // The app already owns this domain. Only the external script runner needs a suite.
    if (ObjC.unwrap($.NSBundle.mainBundle.bundleIdentifier) === identifier) {
        return $.NSUserDefaults.standardUserDefaults;
    }
    return $.NSUserDefaults.alloc.initWithSuiteName(identifier);
}

function readStored() {
    const raw = ObjC.unwrap(undoDefaults().objectForKey(undoKey));
    if (typeof raw !== "string" || !raw.length) return null;
    try {
        const saved = JSON.parse(raw);
        return saved && Array.isArray(saved.moves) ? saved : null;
    } catch {
        return null;
    }
}

function store(value) {
    const defaults = undoDefaults();
    if (value) {
        defaults.setObjectForKey(JSON.stringify(value), undoKey);
    } else {
        defaults.removeObjectForKey(undoKey);
    }
    if (!defaults.synchronize) {
        throw new Error("无法保存撤销记录，请检查用户偏好设置的写入权限。");
    }
}

function currentSettings() {
    const finder = $.NSUserDefaults.alloc.initWithSuiteName("com.apple.finder");
    const settings = ObjC.deepUnwrap(finder.objectForKey("DesktopViewSettings")) || {};
    const view = settings.IconViewSettings || {};
    if ((settings.GroupBy && settings.GroupBy !== "None" && settings.GroupBy !== "none") ||
        (view.arrangeBy && view.arrangeBy !== "none" && view.arrangeBy !== "grid")) {
        throw new Error("请先关闭桌面叠放，并把桌面「排序方式」设为「无」或「贴紧网格」。");
    }
    return Number(view.iconSize) || 64;
}

function screenLayout() {
    const screens = $.NSScreen.screens;
    if (Number(screens.count) !== 1) {
        throw new Error("当前版本支持单屏幕桌面。请断开外接显示器后再试。");
    }
    const screen = screens.objectAtIndex(0);
    return JSON.stringify([screen.frame, screen.visibleFrame]);
}

function checkPositions(desktop, moves) {
    for (let attempt = 0; attempt < 5; attempt++) {
        if (attempt) delay(0.12);
        const current = new Map(readDesktop(desktop).map(item => [item.id, item.point]));
        if (moves.every(move => current.has(move.id) && samePoint(current.get(move.id), move.after))) {
            return true;
        }
    }
    return false;
}

function applyChanges(desktop, initialItems, moves) {
    const liveItems = readDesktop(desktop);
    const live = new Map(liveItems.map(item => [item.id, item]));
    if (liveItems.length !== initialItems.length ||
        initialItems.some(item => !live.has(item.id) || !samePoint(item.point, live.get(item.id).point))) {
        throw new Error("图标位置刚刚有变化。请重新打开工具，再确认整理。");
    }

    const attempted = [];
    try {
        for (const move of moves) {
            const item = live.get(move.id).item;
            attempted.push({item, before: move.before, after: move.after});
            item.desktopPosition = move.after;
        }
        if (!checkPositions(desktop, moves)) {
            throw new Error("访达未保留全部目标位置。");
        }
    } catch (error) {
        let restored = true;
        for (const {item, before, after} of attempted.reverse()) {
            try {
                const current = item.desktopPosition();
                if (samePoint(current, before)) continue;
                if (!samePoint(current, after)) {
                    restored = false;
                    continue;
                }
                item.desktopPosition = before;
                restored = samePoint(item.desktopPosition(), before) && restored;
            } catch {
                restored = false;
            }
        }
        const failure = new Error(error.message + (restored ? " 已保留操作前的位置。" :
            " 部分图标的位置有变化，请检查桌面。"));
        failure.errorNumber = error.errorNumber;
        failure.requiresUndo = !restored;
        throw failure;
    }
}

function skippedMessage(count) {
    return count ? `\n跳过 ${count} 个可能重叠的图标。` : "";
}

function describePlan(items, plan) {
    if (!plan.moves.length) {
        return plan.skipped ? "有图标挨得太近。请稍微拉开，再打开工具。" :
            "当前没有需要微调的行或列。请先把图标拖到大致的行列位置。";
    }
    const distances = plan.moves.map(move => ({
        id: move.id,
        distance: Math.round(Math.hypot(move.after.x - move.before.x, move.after.y - move.before.y))
    }));
    distances.sort((a, b) => b.distance - a.distance);
    const largest = distances[0];
    const name = items.find(item => item.id === largest.id).name;
    return `将对齐 ${plan.moves.length} 个图标。\n移动最多的是「${name}」，约 ${largest.distance} 点。` +
        skippedMessage(plan.skipped);
}

function interactive(desktop, items, screen, iconSize, plan) {
    const saved = readStored();
    const canUndo = saved && saved.screen === screen && saved.moves.length;
    if (!plan.moves.length && !canUndo) {
        notice(describePlan(items, plan));
        return;
    }

    const buttons = ["取消"];
    if (canUndo) buttons.push("撤销上次");
    if (plan.moves.length) buttons.push("对齐");
    const message = describePlan(items, plan);
    const choice = dialog(message, buttons, plan.moves.length ? "对齐" : "取消");

    if (screenLayout() !== screen || currentSettings() !== iconSize) {
        throw new Error("显示器或桌面设置刚刚有变化。请重新打开工具。");
    }

    if (choice === "撤销上次") {
        const undo = planUndo(items, saved, iconSize);
        if (undo.moves.length) applyChanges(desktop, items, undo.moves);
        const restored = new Set(undo.moves.map(move => move.id));
        const remaining = saved.moves.filter(move => !restored.has(move.id));
        store(remaining.length ? {screen, moves: remaining} : null);
        notice(`已恢复 ${undo.moves.length} 个图标。` +
            (undo.skipped ? `\n${undo.skipped} 个图标已被移动、移除或会与其他图标重叠。` : ""));
        return;
    }

    store({screen, moves: plan.moves});
    try {
        applyChanges(desktop, items, plan.moves);
    } catch (error) {
        if (!error.requiresUndo) store(saved);
        throw error;
    }
    notice(`已对齐 ${plan.moves.length} 个图标。${skippedMessage(plan.skipped)}`);
}

function run(args) {
    args = args || [];
    if (args[0] === "--plan") {
        const sample = JSON.parse(args[1]);
        return JSON.stringify(planAlignment(sample.items, sample.iconSize));
    }
    try {
        const screen = screenLayout();
        const iconSize = currentSettings();
        const desktop = Application("Finder").desktop;
        const items = readDesktop(desktop);
        const plan = planAlignment(items, iconSize);
        if (args[0] === "--preview") {
            const saved = readStored();
            return JSON.stringify({items: items.length, moves: plan.moves.length, skipped: plan.skipped,
                preview: describePlan(items, plan), undoAvailable: !!(saved && saved.screen === screen && saved.moves.length)});
        }
        interactive(desktop, items, screen, iconSize, plan);
    } catch (error) {
        if (args[0] === "--preview") throw error;
        if (error.errorNumber === -128 || /Error -128|User canceled|用户已取消/.test(error.message)) return;
        const permission = error.errorNumber === -1743 || /-1743|Not authorized to send Apple events/.test(error.message);
        notice(permission ?
            "请在「系统设置」→「隐私与安全性」→「自动化」中允许「桌面图标对齐」控制「访达」，然后重新打开工具。" :
            error.message);
    }
}
