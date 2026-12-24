const readEntries = reader => new Promise((resolve, reject) => reader.readEntries(resolve, reject));
const readFile = entry => new Promise((resolve, reject) => entry.file(resolve, reject));

async function filesIn(entry) {
    if (entry.isFile) return entry.name.startsWith('.') ? [] : [await readFile(entry)];
    const reader = entry.createReader();
    const files = [];
    // A folder is handed over in portions, the last one empty
    for (let portion = await readEntries(reader); portion.length; portion = await readEntries(reader)) {
        for (const child of portion) files.push(...await filesIn(child));
    }
    return files;
}

/** Everything that was dropped, including what is inside folders. Call it right in the drop event. */
export async function droppedFiles(dataTransfer) {
    const files = [...dataTransfer.files]; // empty once the event is over
    const entries = [...dataTransfer.items].map(item => item.webkitGetAsEntry?.()).filter(Boolean);
    if (!entries.some(entry => entry.isDirectory)) return files;
    const found = [];
    for (const entry of entries) found.push(...await filesIn(entry));
    return found;
}
